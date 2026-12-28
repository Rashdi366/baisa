// Before every push:   node tools/release.mjs --next
// Raises the build number and writes the list of files with their fingerprints into sw.js. Without --next only the list is written.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const names = dir => fs.readdirSync(path.join(ROOT, dir)).sort().map(f => `${dir}/${f}`);

/** Everything the app needs to open without a connection. The start-up pictures are left out: the phone keeps those itself. */
export function wanted() { return ['./', 'index.html', 'manifest.webmanifest', ...names('css'), ...names('js'), 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png']; }
export const fingerprint = f => 'sha256-' + crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f === './' ? 'index.html' : f))).digest('base64');

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const swap = (f, re, to) => { const p = path.join(ROOT, f), s = fs.readFileSync(p, 'utf8'); if (!re.test(s)) throw new Error(`${f}: nothing to replace`); fs.writeFileSync(p, s.replace(re, () => to)); };
  const now = +/BUILD = (\d+)/.exec(fs.readFileSync(path.join(ROOT, 'js/build.js'), 'utf8'))[1], build = process.argv.includes('--next') ? now + 1 : now;
  swap('js/build.js', /BUILD = \d+/, `BUILD = ${build}`); swap('sw.js', /BUILD = \d+/, `BUILD = ${build}`);
  swap('sw.js', /const FILES = \{[\s\S]*?\n?\};/, `const FILES = {\n${wanted().map(f => `  '${f}': '${fingerprint(f)}'`).join(',\n')}\n};`);
  console.log(`Build ${build}, ${wanted().length} files.`);
}
