// Makes public/voice/*.mp3 from src/features/viva/lines.json. Run it after changing a line or the voice:
//   node scripts/voice.mjs
// It reads the Cloudflare settings from the .env file in the project folder.
import { readFileSync, writeFileSync } from 'node:fs';

const here = (path) => new URL(path, import.meta.url);
const env = Object.fromEntries(
  readFileSync(here('../../.env'), 'utf8').split(/\r?\n/).filter((l) => /^\w+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
);
const model = env.VOICE_MODEL || '@cf/deepgram/aura-1';
const speaker = env.VOICE_SPEAKER || 'orion';
const lines = JSON.parse(readFileSync(here('../src/features/viva/lines.json'), 'utf8'));

for (const [name, text] of Object.entries(lines)) {
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${model}`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, speaker }),
    },
  );
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  writeFileSync(here(`../public/voice/${name}.mp3`), Buffer.from(await response.arrayBuffer()));
  console.log(name);
}
