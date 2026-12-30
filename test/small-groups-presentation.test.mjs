import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { renderReport } from '../public/church-2025-2026/small-groups/report.js';

const root = new URL('../public/church-2025-2026/small-groups/', import.meta.url);
const snapshot = JSON.parse(await readFile(new URL('snapshot.json', root), 'utf8'));
const pages = [
  'index.html', 'with-visits.html',
  ...Array.from({ length: 8 }, (_, i) => [`group-${i + 1}.html`, `group-${i + 1}-with-visits.html`]).flat()
];

test('all small-group pages load the updated snapshot and do not offer stale Excel downloads', async () => {
  for (const page of pages) {
    const html = await readFile(new URL(page, root), 'utf8');
    assert.match(html, /id="report"/, page);
    assert.match(html, /type="module" src="report\.js\?v=20261230-2"/, page);
    assert.match(html, /Excel 尚未更新/, page);
    assert.doesNotMatch(html, /href="mobile-report[^"]*\.xlsx"/, page);
  }
});

test('three periods reconcile by week, group, attendance scope and role', () => {
  assert.deepEqual(snapshot.periods.map(p => p.last - p.first + 1), [52, 26, 26]);
  for (const period of snapshot.periods) {
    for (let week = 0; week <= period.last - period.first; week++) {
      for (const key of Object.keys(period.groups[0].weekly)) {
        assert.equal(period.groups[0].weekly[key][week],
          period.groups.slice(1).reduce((sum, group) => sum + group.weekly[key][week], 0));
      }
      for (const group of period.groups) {
        const w = group.weekly;
        assert.equal(w.合併[week], w.小排[week] + w.只有家聚會[week]);
        assert.equal(w.三項人次[week], w.小排[week] + w.出訪[week] + w.受訪[week]);
        for (const mode of ['小排', '合併']) {
          assert.equal(w[mode][week], Object.values(group.roles[mode]).reduce((sum, values) => sum + values[week], 0));
        }
      }
    }
  }
  const averages = snapshot.periods.map(p => p.groups[0].weekly.合併.reduce((a, b) => a + b, 0) / p.groups[0].weekly.合併.length);
  assert.deepEqual(averages.map(n => n.toFixed(1)), ['1246.0', '1259.5', '1269.5']);
});

test('each scope renders the chosen mode, collapsed child details and correct group links', () => {
  for (let group = 0; group <= 8; group++) {
    for (const combined of [false, true]) {
      const html = renderReport(snapshot, group, combined);
      assert.match(html, /同姓名視為同一人/);
      assert.match(html, /<details class="report-details"><summary>查看身分與兒童細項<\/summary>/);
      assert.match(html, /身分未確認者不列入/);
      assert.match(html, /id="students"/);
      assert.match(html, /第 53 週/);
      const roles = html.slice(html.indexOf('<div id="students">'), html.indexOf('<div class="child-summary">'));
      assert.doesNotMatch(roles, /<th scope="row">兒童<\/th>/);
      if (!group) {
        assert.match(html, /id="all-groups"/);
        assert.match(html, /下比上<br>人數／%/);
        for (let i = 1; i <= 8; i++) {
          assert.ok(html.includes(`href="group-${i}${combined ? '-with-visits' : ''}.html"`));
        }
      } else {
        assert.doesNotMatch(html, /id="all-groups"/);
        assert.ok(html.includes(`action="group-${group}${combined ? '' : '-with-visits'}.html#home-visits"`));
      }
    }
  }
});
