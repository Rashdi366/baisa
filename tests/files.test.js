// The things that are easy to forget: the offline list, the build number, files that do not exist, and anything private in a public folder.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { fingerprint, wanted } from '../tools/release.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const list = dir => fs.readdirSync(path.join(ROOT, dir)).map(f => `${dir}/${f}`);
const sw = read('sw.js'), kept = new Map([...sw.match(/const FILES = \{([\s\S]*?)\n\};/)[1].matchAll(/'([^']+)': '([^']+)'/g)].map(m => [m[1], m[2]]));

test('the build number is the same in the app and in the worker', () => {
  assert.equal(/BUILD = (\d+)/.exec(read('js/build.js'))[1], /BUILD = (\d+)/.exec(sw)[1]);
});

test('every script and style is stored for offline use, with the fingerprint of the file as it is now', () => {
  for (const f of [...list('js'), ...list('css')]) assert.ok(kept.has(f), `${f} is missing in sw.js`);
  assert.deepEqual([...kept.keys()], wanted());
  for (const [f, sri] of kept) assert.equal(sri, fingerprint(f), `${f} has changed. Run: node tools/release.mjs --next`);
});

test('line ends are the same here and on the host, or the fingerprints would not fit', () => {
  for (const f of [...kept.keys()].filter(x => x !== './' && !x.endsWith('.png')).concat('sw.js')) assert.ok(!read(f).includes('\r'), f);
  assert.match(read('.gitattributes'), /^\* text=auto eol=lf$/m);
});

test('the updater needs nothing of the app, so a broken app can still be replaced', () => {
  const seen = new Set(), walk = f => { if (seen.has(f)) return; seen.add(f); for (const m of read(f).matchAll(/from '\.\/([^']+)'/g)) walk('js/' + m[1]); };
  walk('js/update.js'); assert.deepEqual([...seen], ['js/update.js', 'js/worker.js']);
  const html = read('index.html'); assert.ok(html.indexOf('src="js/update.js"') > 0 && html.indexOf('src="js/update.js"') < html.indexOf('src="js/main.js"'));
  assert.ok(!/<meta name="apple-mobile-web-app-status-bar-style"/.test(html), 'fixed for good when the icon is added, and broken on current versions of iOS');
});

test('text fields never get below 16 points: under that, an iPhone zooms in when one is tapped and stays there', () => {
  const css = read('css/app.css'), fields = [...css.matchAll(/^(\.field|\.search input)\{([^}]*)\}/gm)];
  assert.equal(fields.length, 2);
  for (const [, name, rule] of fields) assert.match(rule, /font-size:max\(16px,/, name);
  for (const f of list('js')) for (const [tag] of read(f).matchAll(/<(?:input|textarea)[^>]*>/g)) assert.match(tag, /class="field|type="search"/, `${f}: ${tag.slice(0, 80)}`);
});

test('everything the page and the manifest point to exists', () => {
  const html = read('index.html'), man = JSON.parse(read('manifest.webmanifest'));
  const refs = [...html.matchAll(/(?:href|src)="([^"#]+)"/g)].map(m => m[1]).concat(man.icons.map(i => i.src));
  for (const f of refs) { assert.ok(!/^(https?:)?\/\//.test(f), `${f} is an outside part`); assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} does not exist`); }
  for (const f of list('js')) for (const m of read(f).matchAll(/from '(\.[^']+)'/g)) assert.ok(fs.existsSync(path.join(ROOT, 'js', m[1])), `${f} imports ${m[1]}`);
});

test('the page allows its own scripts only, and the only outside address is Google\'s', () => {
  const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(read('index.html'))[1];
  assert.match(csp, /default-src 'none'/); assert.match(csp, /script-src 'self';/);
  assert.deepEqual([...csp.matchAll(/https:\/\/[^\s;]+/g)].map(m => m[0]), ['https://script.google.com', 'https://script.googleusercontent.com']);
  assert.ok(!/ on\w+="/.test(read('index.html')), 'no handlers in the markup');
});

test('nothing private is in the folder that goes public', () => {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(f => f && !/\.(png|ico)$/.test(f));
  assert.ok(files.length > 10);
  const never = [[/\b1[A-Za-z0-9_-]{43}\b/, 'a Google file id'], [/AKfyc(?!bTEST)[\w-]{10,}/, 'a web app address'], [/[\w.+-]+@(?!users\.noreply\.github\.com|example\.|anthropic\.com)[\w-]+\.[a-z]{2,}/i, 'an email address'], [/baisa1\.[\w-]{20,}\.[0-9a-f]{64}/, 'a pairing code']];
  for (const f of files) for (const [re, what] of never) assert.ok(!re.test(read(f)), `${f} holds ${what}: ${(re.exec(read(f)) || [''])[0].slice(0, 12)}…`);
});
