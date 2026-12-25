import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { versionPeriodReport } from '../scripts/version-period-report.mjs';

test('a roster update gives every module in the report a fresh browser URL', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'period-assets-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const source = new URL('../public/sep-dec-2025-2026/', import.meta.url);
  async function build(rosterChange = '', data = '{}') {
    for (const name of ['index.html', 'app.js', 'profiles.js', 'roster-tree.js', 'style.css', 'model.js', 'core.js', 'trend.js']) {
      await cp(new URL(name, source), join(directory, name));
    }
    await writeFile(join(directory, 'change-rosters.json'), data);
    if (rosterChange) await writeFile(join(directory, 'roster-tree.js'), rosterChange, { flag:'a' });
    await versionPeriodReport(pathToFileURL(directory + '/'));
    const html = await readFile(join(directory, 'index.html'), 'utf8');
    const version = html.match(/src="app\.js\?v=([a-f0-9]+)"/)[1];
    assert.ok(html.includes('href="style.css?v=' + version + '"'));
    for (const file of ['app.js', 'profiles.js', 'core.js']) {
      const original = await readFile(new URL(file, source), 'utf8');
      const built = await readFile(join(directory, file), 'utf8');
      for (const [, dependency] of original.matchAll(/from '(\.\/[^']+\.js)'/g)) {
        assert.ok(built.includes("from '" + dependency + '?v=' + version + "'"), file + ' → ' + dependency);
      }
    }
    return version;
  }
  const previous = await build();
  assert.notEqual(await build('\n// roster renderer updated\n'), previous);
  assert.notEqual(await build('', '{"smallGroup":[]}'), previous);
});
