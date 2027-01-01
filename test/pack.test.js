const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');

// Reads the zip back through its directory, as an unzip program does.
function unzip(data) {
  const files = new Map();
  const end = data.length - 22;
  assert.equal(data.readUInt32LE(end), 0x06054b50);
  let at = data.readUInt32LE(end + 16);
  for (let count = data.readUInt16LE(end + 10); count > 0; count -= 1) {
    assert.equal(data.readUInt32LE(at), 0x02014b50);
    const length = data.readUInt16LE(at + 28);
    const local = data.readUInt32LE(at + 42);
    const from = local + 30 + data.readUInt16LE(local + 26) + data.readUInt16LE(local + 28);
    const name = data.toString('utf8', at + 46, at + 46 + length);
    const content = zlib.inflateRawSync(data.subarray(from, from + data.readUInt32LE(at + 20)));
    assert.equal(zlib.crc32(content), data.readUInt32LE(at + 16), name);
    files.set(name, content);
    at += 46 + length;
  }
  return files;
}

test('the zip holds the extension as it is, in a folder without the version', () => {
  const out = execFileSync(process.execPath, [path.join(root, 'tools', 'pack.cjs')], { encoding: 'utf8' }).trim();
  const files = unzip(fs.readFileSync(out));
  const expected = ['config', 'icons', 'popup', 'src'].flatMap(dir => fs.readdirSync(path.join(root, dir)).map(name => `${dir}/${name}`));
  assert.deepEqual([...files.keys()].sort(), ['INSTALL.txt', 'LICENSE', 'manifest.json', ...expected].map(name => `betterrohlik/${name}`).sort());
  for (const name of ['LICENSE', 'manifest.json', ...expected]) {
    assert.deepEqual(files.get(`betterrohlik/${name}`), fs.readFileSync(path.join(root, name)), name);
  }
});
