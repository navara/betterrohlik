const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const [ready, entry] = manifest.content_scripts;
const folders = ['config', 'src', 'popup', 'test', 'tools'];
const files = [
  'manifest.json',
  'README.md',
  'CHANGELOG.md',
  '.github/workflows/release.yml',
  ...folders.flatMap(dir => fs.readdirSync(path.join(root, dir)).map(name => `${dir}/${name}`)),
];

test('the manifest asks only for storage and only for rohlik.cz', () => {
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.equal(manifest.host_permissions, undefined);
  assert.deepEqual(manifest.content_scripts.map(script => script.matches), [['https://www.rohlik.cz/*'], ['https://www.rohlik.cz/*']]);
  assert.ok(manifest.description.length <= 132);
});

test('every script and style in src is loaded, and every loaded file exists', () => {
  const loaded = [...ready.js, ...entry.js, ...entry.css].filter(file => file.startsWith('src/')).sort();
  assert.deepEqual(loaded, files.filter(file => file.startsWith('src/')).sort());

  const popup = read(manifest.action.default_popup);
  const linked = [...popup.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => match[1]);
  assert.equal(linked.length, 4);
  for (const file of linked) read(path.join('popup', file));
});

test('every icon has the size the manifest claims', () => {
  for (const [size, file] of Object.entries(manifest.icons)) {
    const png = fs.readFileSync(path.join(root, file));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [Number(size), Number(size)], file);
  }
});

test('scripts are loaded in the order and the world they rely on', () => {
  assert.equal(entry.js[0], 'config/cz.js');
  assert.equal(entry.js.at(-1), 'src/main.js');
  assert.equal(entry.world, undefined);
  assert.equal(ready.world, 'MAIN');
});

test('content scripts share one global scope without clashing', () => {
  new vm.Script(entry.js.map(read).join('\n'));
});

test('text follows the project conventions', () => {
  for (const file of files) {
    const text = read(file);
    assert.doesNotMatch(text, /[\u2013\u2014]/, `${file} contains a dash`);
    for (const line of text.split('\n')) assert.ok(line.length <= 160, `${file} has a line over 160 characters: ${line}`);
  }
});
