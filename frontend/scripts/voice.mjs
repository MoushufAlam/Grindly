// Makes public/voice/<voice>/*.mp3 from src/features/viva/lines.json, in every voice of voices.json.
// Run it after changing a line, a voice or the speed, with the voice service running (see voice/):
//   node --env-file=../.env scripts/voice.mjs [--new] [voice ...]
// --new makes only the lines that have no recording yet.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const here = (path) => new URL(path, import.meta.url);
const read = (path) => JSON.parse(readFileSync(here(path), 'utf8'));
const lines = Object.entries(read('../src/features/viva/lines.json'));
const onlyNew = process.argv.includes('--new');
const only = process.argv.slice(2).filter((a) => a !== '--new');
const voices = read('../../backend/src/main/resources/voices.json').filter((v) => !only.length || only.includes(v.id));

function speech({ id, limited }, text) {
  if (!limited) {
    return fetch(`${process.env.VOICE_URL ?? 'http://127.0.0.1:8880'}/speech`, {
      method: 'POST',
      body: JSON.stringify({ text, voice: id }),
    });
  }
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
  return fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/@cf/deepgram/aura-2-en`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ text, speaker: id.slice(3) }),
  });
}

for (const voice of voices) {
  mkdirSync(here(`../public/voice/${voice.id}/`), { recursive: true });
  for (const [name, text] of lines) {
    if (onlyNew && existsSync(here(`../public/voice/${voice.id}/${name}.mp3`))) continue;
    const response = await speech(voice, text);
    if (!response.ok) throw new Error(`${voice.id} ${name}: ${response.status}`);
    writeFileSync(here(`../public/voice/${voice.id}/${name}.mp3`), Buffer.from(await response.arrayBuffer()));
  }
  console.log(voice.id);
}
