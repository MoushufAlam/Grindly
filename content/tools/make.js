// Turns compact rows into the question JSON format. Usage: node make.js <rows.js> <out.json> <SUBJECT> <prefix> <start>
// Row: [difficulty e|m|h, important 0|1, topic, question, modelAnswer, [keyPoints], [[pointNumber|0, question, answer]]]
const fs = require('fs');
const path = require('path');
const [rowsFile, out, subject, prefix, start] = process.argv.slice(2);
const level = { e: 'easy', m: 'medium', h: 'hard' };
const rows = require(path.resolve(rowsFile));
const list = rows.map(([d, imp, topic, question, modelAnswer, points, follow], i) => ({
  id: `${prefix}-${String(Number(start) + i).padStart(3, '0')}`,
  subject,
  topic,
  difficulty: level[d],
  important: imp === 1,
  question,
  modelAnswer,
  keyPoints: points.map((text, k) => ({ id: `k${k + 1}`, text })),
  followUps: follow.map(([n, q, a]) => ({ ...(n ? { keyPoint: `k${n}` } : {}), question: q, answer: a })),
  source: 'original',
  status: 'draft',
}));
fs.writeFileSync(out, JSON.stringify(list, null, 2) + '\n');
console.log(out, list.length);
