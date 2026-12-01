import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const T = require('../public/transcript_export.js');
test('renders a two-party transcript', () => {
  const md = T.formatTranscriptMarkdown([
    { role: 'them', text: '  Hello double,  are you there? ' },
    { role: 'me', text: 'I am here.' },
  ], 'Test Session');
  assert.ok(md.startsWith('# Test Session\n\n'));
  assert.ok(md.includes('**You:** Hello double, are you there?'));
  assert.ok(md.includes('**Double:** I am here.'));
  assert.ok(md.endsWith('zero egress.\n'));
});
test('skips blanks, caps length, neutralizes pipes', () => {
  const rows = [{ role: 'x', text: 'mystery voice' }, { role: 'me', text: 'a|b\nc' }];
  for (let i = 0; i < 15; i++) rows.push({ role: 'me', text: 'filler ' + i });
  const md = T.formatTranscriptMarkdown(rows);
  assert.ok(!md.includes('a|b'));
  assert.ok(md.includes('**Unknown:**'));
  const limited = [];
  for (let i = 0; i < 300; i++) limited.push({ role: 'me', text: 'x' });
  const md2 = T.formatTranscriptMarkdown(limited);
  assert.ok((md2.match(/\*\*Double:\*\*/g) || []).length <= T.MAX_ENTRIES);
});
test('rejects invalid and empty input', () => {
  for (const bad of [null, {}, 'x', [], [{ role: 'me' }], [{ role: 'me', text: '  ' }]]) {
    assert.throws(() => T.formatTranscriptMarkdown(bad), Error);
  }
  assert.equal(T.speakerName('me'), 'Double');
  assert.equal(T.speakerName('them'), 'You');
});
