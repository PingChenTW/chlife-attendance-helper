import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';

// A new entry must load a consistent set of modules, including nested imports.
export async function versionPeriodReport(directory, entryName = 'index.html', assetPrefix = '') {
  const names = (await readdir(directory)).filter(name => /\.(js|css|json)$/.test(name)).sort();
  const hash = createHash('sha256');
  const assets = new Map();
  for (const name of names) {
    const source = (await readFile(new URL(name, directory), 'utf8')).replaceAll('\r\n', '\n');
    assets.set(name, source);
    hash.update(name).update('\0').update(source).update('\0');
  }
  const version = '?v=' + hash.digest('hex').slice(0, 16);
  for (const [name, source] of assets) {
    if (!name.endsWith('.js')) continue;
    const versioned = source.replace(/(\bfrom\s+['"]\.\/)([^'"/]+\.js)(['"])/g,
      (match, prefix, dependency, quote) =>
        assets.has(dependency) ? prefix + dependency + version + quote : match);
    if (source !== versioned) await writeFile(new URL(name, directory), versioned);
  }
  const entry = new URL(entryName, directory);
  const html = await readFile(entry, 'utf8');
  await writeFile(entry, html.replace(/\b(src|href)="([^"]+\.(?:js|css))"/g,
    (match, attr, path) => path.startsWith(assetPrefix) && assets.has(path.slice(assetPrefix.length))
      ? attr + '="' + path + version + '"' : match));
}
