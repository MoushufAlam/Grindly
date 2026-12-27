// Turns written database text into words a voice can read well.

/** Said letter by letter. Every other word in capitals is an ordinary word, such as WHERE. */
const LETTERS = new Set(['DBMS', 'RDBMS', 'DDL', 'DML', 'DCL', 'TCL', 'ER', 'SQL', 'OLTP', 'MVCC', 'ID', 'API', 'CPU', 'IO', 'AI', 'WAL', 'PK', 'FK', 'LRU', 'LSN', 'DBA', 'XML', 'NF', 'BCNF']);
const NORMAL_FORMS = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth' };
const SIDES = { 1: 'one', N: 'many', M: 'many' };

export function spoken(text) {
  return text
    // Voices read "Hmm" as "ham".
    .replace(/\b(?:m+-)?h+m+\b[\s,.!…-]*/gi, '')
    .replace(/[‐‑]/g, '-')
    .replace(/[“”"`*]/g, '')
    .replace(/\b([1NM]):([1NM])\b/g, (_, a, b) => `${SIDES[a]} to ${SIDES[b]}`)
    .replace(/\b([1-5])NF\b/g, (_, n) => `${NORMAL_FORMS[n]} normal form`)
    .replace(/\bNoSQL\b/g, 'no S Q L')
    // R(A,B,C) and COUNT(column)
    .replace(/\b(\w+)\(([^)]*)\)/g, (_, name, inside) => `${name} of ${inside.replace(/\*/g, 'star').replace(/\s*,\s*/g, ', ')}`)
    .replace(/\(([^)]*)\)/g, ', $1,')
    .replace(/_/g, ' ')
    // As people say it.
    .replace(/\b(what|how|where) is (?=\w)/gi, "$1's ")
    .replace(/\s*->\s*/g, ' to ')
    .replace(/\b[A-Z]{2,}\b/g, (word) => (LETTERS.has(word) || word.length === 2 ? wordOrLetters(word) : word.toLowerCase()))
    .replace(/\s*,\s*(?=[,.?!])/g, '')
    .replace(/\s+,/g, ',')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[a-z]/, (c) => c.toUpperCase());
}

const SHORT_WORDS = new Set(['IN', 'ON', 'BY', 'OR', 'AS', 'IS', 'TO', 'NO', 'OF', 'IF', 'AT']);

function wordOrLetters(word) {
  return SHORT_WORDS.has(word) ? word.toLowerCase() : word.split('').join(' ');
}

/** Cuts the dead air the model leaves around speech, which makes a conversation drag. */
export function trimmed(audio, rate) {
  const QUIET = 0.01;
  let start = 0;
  let end = audio.length;
  while (start < end && Math.abs(audio[start]) < QUIET) start++;
  while (end > start && Math.abs(audio[end - 1]) < QUIET) end--;
  if (start === end) return audio;
  // A little is kept, or the first and last sounds are clipped.
  return audio.slice(Math.max(0, start - Math.round(rate * 0.05)), Math.min(audio.length, end + Math.round(rate * 0.12)));
}

/** Long text goes sentence by sentence, because the model cuts off long input. */
export function parts(text, limit = 250) {
  if (text.length <= limit) return [text];
  const out = [''];
  for (const sentence of text.split(/(?<=[.?!])\s+/)) {
    const last = out[out.length - 1];
    if (last && last.length + sentence.length + 1 > limit) out.push(sentence);
    else out[out.length - 1] = last ? `${last} ${sentence}` : sentence;
  }
  return out;
}
