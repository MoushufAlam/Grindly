// The examiner's voices: POST /speech {"text": "...", "voice": "bm_fable"} returns an MP3 file.
// Only the backend may reach this. It has no login, so never publish its port.
import { readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { Mp3Encoder } from '@breezystack/lamejs';
import { env } from '@huggingface/transformers';
import { KokoroTTS } from 'kokoro-js';
import { parts, spoken, trimmed } from './spoken.mjs';

const PORT = Number(process.env.PORT ?? 8880);
const HOST = process.env.HOST ?? '127.0.0.1';
const DEFAULT_VOICE = 'bm_fable';
const SPEED = Number(process.env.SPEED ?? 1.12);
const MAX_BODY = 8_000;
const MAX_WAITING = 20;
const KBPS = 64;

// American (a), British (b) and Hindi (h) voices. The Hindi ones speak English with an Indian accent.
const VOICES = new Set(readdirSync(new URL('./node_modules/kokoro-js/voices/', import.meta.url))
  .map((file) => file.replace('.bin', '')).filter((name) => /^[abh][fm]_/.test(name)));

env.cacheDir = process.env.MODEL_DIR ?? new URL('./.cache/', import.meta.url).pathname.replace(/^\/(?=[A-Z]:)/i, '').replaceAll('%20', ' ');

const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });
// kokoro-js only allows its English voices. The answer says which English to pronounce: "a" or "b".
tts._validate_voice = (voice) => (voice.startsWith('a') ? 'a' : 'b');

// One at a time: two at once would each take twice as long.
let queue = Promise.resolve();
let waiting = 0;

async function speech(text, voice) {
  const clips = [];
  for (const part of parts(spoken(text))) {
    const { audio, sampling_rate: rate } = await tts.generate(part, { voice, speed: SPEED });
    clips.push({ audio: trimmed(audio, rate), rate });
  }
  return mp3(clips.map((c) => c.audio), clips[0].rate);
}

function mp3(clips, rate) {
  const encoder = new Mp3Encoder(1, rate, KBPS);
  const out = [];
  for (const clip of clips) {
    out.push(encoder.encodeBuffer(Int16Array.from(clip, (s) => Math.round(Math.max(-1, Math.min(1, s)) * 32767))));
  }
  out.push(encoder.flush());
  return Buffer.concat(out.map((part) => Buffer.from(part)));
}

async function readBody(request) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > MAX_BODY) return null;
  }
  try {
    const { text, voice = DEFAULT_VOICE } = JSON.parse(body);
    return typeof text === 'string' && VOICES.has(voice) ? { text: text.trim(), voice } : null;
  } catch {
    return null;
  }
}

createServer(async (request, response) => {
  const reply = (status, body = '', type = 'text/plain') => response.writeHead(status, { 'Content-Type': type }).end(body);
  if (request.url === '/health') return reply(200, 'ok');
  if (request.method !== 'POST' || request.url !== '/speech') return reply(404);
  const asked = await readBody(request);
  if (!asked || !spoken(asked.text)) return reply(400, 'Send {"text": "...", "voice": "bm_fable"}');
  if (waiting >= MAX_WAITING) return reply(503, 'Busy');
  waiting++;
  const mine = queue.then(() => speech(asked.text, asked.voice));
  queue = mine.catch(() => {}).finally(() => waiting--);
  try {
    reply(200, await mine, 'audio/mpeg');
  } catch (e) {
    console.error('Speech failed:', e.message); // never log the text
    reply(500);
  }
}).listen(PORT, HOST, () => console.log(`Voice ready on ${HOST}:${PORT}`));
