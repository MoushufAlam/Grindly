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
    // Symbols, which voices otherwise name ("arrow") or drop.
    .replace(/\s*(?:↠|→→|->>)\s*/g, ' multi-determines ')
    .replace(/\s*(?:↔|<->)\s*/g, ' to and from ')
    .replace(/\s*(?:→|⟶|⇒|->|=>)\s*/g, ' to ')
    .replace(/\s*×\s*/g, ' times ')
    .replace(/\s*≠\s*/g, ' is not equal to ')
    .replace(/\s*≤\s*/g, ' at most ')
    .replace(/\s*≥\s*/g, ' at least ')
    .replace(/\s+=\s+/g, ' equals ')
    .replace(/[{}]/g, '')
    // Sets of columns, such as ABC, are said letter by letter.
    .replace(/\b(?:ABC|ABCD|ABCDE|BCD|CDE)\b/g, (set) => set.split('').join(' '))
    .replace(/\b([1NM]):([1NM])\b/g, (_, a, b) => `${SIDES[a]} to ${SIDES[b]}`)
    .replace(/\b([1-5])NF\b/g, (_, n) => `${NORMAL_FORMS[n]} normal form`)
    .replace(/\bNoSQL\b/g, 'no S Q L')
    // R(A,B,C) is a table with its columns.
    .replace(/\b(\w+)\(\s*([A-Z](?:\s*,\s*[A-Z])+)\s*\)/g, (_, name, inside) => {
      const columns = inside.split(/\s*,\s*/);
      return `${name} with ${columns.slice(0, -1).join(', ')} and ${columns.at(-1)}`;
    })
    // COUNT(column)
    .replace(/\b(\w+)\(([^)]*)\)/g, (_, name, inside) => `${name} of ${inside.replace(/\*/g, 'star').replace(/\s*,\s*/g, ', ')}`)
    .replace(/\(([^)]*)\)/g, ', $1,')
    .replace(/_/g, ' ')
    // As people say it.
    .replace(/\b(what|how|where) is (?=\w)/gi, "$1's ")
    .replace(/\b[A-Z]{2,}\b/g, (word) => (LETTERS.has(word) || word.length === 2 ? wordOrLetters(word) : word.toLowerCase()))
    .replace(/\s*,\s*(?=[,.?!])/g, '')
    .replace(/\s+,/g, ',')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[a-z]/, (c) => c.toUpperCase());
}

const SHORT_WORDS = new Set(['IN', 'ON', 'BY', 'OR', 'AS', 'IS', 'TO', 'NO', 'OF', 'IF', 'AT']);

function wordOrLetters(word) {
  if (SHORT_WORDS.has(word)) return word.toLowerCase();
  // Columns such as AB: without the comma the A is said like the word "a", and is lost.
  return word.split('').join(/^(A[B-H]|[B-H]A)$/.test(word) ? ', ' : ' ');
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
