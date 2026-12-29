import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parts, spoken, trimmed } from './spoken.mjs';

const cases = {
  "Hmm, I'm not so sure.": "I'm not so sure.",
  'Is every BCNF table also in 3NF?': 'Is every B C N F table also in third normal form?',
  'How do you convert a 1:N relationship?': 'How do you convert a one to many relationship?',
  'What does ON DELETE CASCADE do?': 'What does on delete cascade do?',
  'Is TRUNCATE DDL or DML?': 'Is truncate D D L or D M L?',
  'Relation R(A,B,C) has key AB.': 'Relation R with A, B and C has key A, B.',
  'Why does B→C stop relation(A,B,C) from reaching 3NF?': 'Why does B to C stop relation with A, B and C from reaching third normal form?',
  'If AB -> C, is ABC a superkey?': 'If A, B to C, is A B C a superkey?',
  'A hit costs 10 + 100 = 110 ns, so 0.9 × 110.': 'A hit costs 10 + 100 equals 110 ns, so 0.9 times 110.',
  'What does COUNT(column) do?': 'What does count of column do?',
  'What is multiversion concurrency control (MVCC)?': "What's multiversion concurrency control, M V C C?",
  'RANK and DENSE_RANK': 'Rank and dense rank',
  'Can a key be non‑null?': 'Can a key be non-null?',
};
for (const [written, said] of Object.entries(cases)) test(written, () => assert.equal(spoken(written), said));

test('splits long text at sentences and loses nothing', () => {
  const text = 'This is a sentence. '.repeat(30).trim();
  const split = parts(text);
  assert.ok(split.length > 1 && split.every((p) => p.length <= 250));
  assert.equal(split.join(' '), text);
});

test('cuts dead air but keeps the speech', () => {
  const audio = new Float32Array(3000);
  audio.fill(0.5, 1000, 2000);
  assert.equal(trimmed(audio, 1000).length, 1000 + 50 + 120);
  assert.equal(trimmed(new Float32Array(10), 1000).length, 10);
});
