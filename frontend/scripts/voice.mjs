// Makes public/voice/*.wav from src/features/viva/lines.json. Run it after changing a line or the voice,
// with the voice service running (see voice/):
//   node scripts/voice.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const here = (path) => new URL(path, import.meta.url);
const lines = JSON.parse(readFileSync(here('../src/features/viva/lines.json'), 'utf8'));

for (const [name, text] of Object.entries(lines)) {
  const response = await fetch(`${process.env.VOICE_URL ?? 'http://127.0.0.1:8880'}/speech`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  writeFileSync(here(`../public/voice/${name}.wav`), Buffer.from(await response.arrayBuffer()));
  console.log(name);
}
