const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { CHANGELOG, section } = require('../tools/release-notes.cjs');
const { version } = require('../manifest.json');

test('this version has notes', () => {
  assert.ok(section(fs.readFileSync(CHANGELOG, 'utf8'), version));
});

test('a section ends at the next version and needs the exact version', () => {
  const text = '# C\n\n## 1.1.0 (x)\n\n### New\n\n- a\n\n## 1.0.0\n\n- b\n\n## 0.9';
  assert.equal(section(text, '1.1.0'), '### New\n\n- a');
  assert.equal(section(text, '1.0.0'), '- b');
  assert.equal(section(text, '1.1'), '');
  assert.equal(section(text, '0.9'), '');
  assert.equal(section(text, undefined), '');
});

test('wrapped lines are joined, lists and code keep their lines', () => {
  assert.equal(section('## 1.0\n\none\ntwo\n\n- three\n  `four`\n- five\n  - six\n\n1. a\n2. b\n', '1.0'),
    'one two\n\n- three `four`\n- five\n  - six\n\n1. a\n2. b');
  assert.equal(section('## 1.0\n\nrun\nthis:\n\n```\na\nb\n```\n\nc\nd\n', '1.0'), 'run this:\n\n```\na\nb\n```\n\nc d');
});
