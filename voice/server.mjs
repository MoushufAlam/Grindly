// The examiner's voice: POST /speech {"text": "..."} returns a WAV file.
// Only the backend may reach this. It has no login, so never publish its port.
import { createServer } from 'node:http';
import { env } from '@huggingface/transformers';
import { KokoroTTS } from 'kokoro-js';
import { parts, spoken, trimmed } from './spoken.mjs';

const PORT = Number(process.env.PORT ?? 8880);
const HOST = process.env.HOST ?? '127.0.0.1';
const VOICE = process.env.VOICE ?? 'bm_fable';
const SPEED = Number(process.env.SPEED ?? 1.12);
const MAX_BODY = 8_000;
const MAX_WAITING = 20;

env.cacheDir = process.env.MODEL_DIR ?? new URL('./.cache/', import.meta.url).pathname.replace(/^\/(?=[A-Z]:)/i, '').replaceAll('%20', ' ');

const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });

// One at a time: two at once would each take twice as long.
let queue = Promise.resolve();
let waiting = 0;

async function speech(text) {
  const clips = [];
  for (const part of parts(spoken(text))) {
    const { audio, sampling_rate: rate } = await tts.generate(part, { voice: VOICE, speed: SPEED });
    clips.push({ audio: trimmed(audio, rate), rate });
  }
  return wav(clips.map((c) => c.audio), clips[0].rate);
}

function wav(clips, rate) {
  const count = clips.reduce((n, c) => n + c.length, 0);
  const out = Buffer.alloc(44 + count * 2);
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + count * 2, 4);
  out.write('WAVEfmt ', 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36);
  out.writeUInt32LE(count * 2, 40);
  let at = 44;
  for (const clip of clips) {
    for (const sample of clip) {
      out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, sample)) * 32767), at);
      at += 2;
    }
  }
  return out;
}

async function readText(request) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > MAX_BODY) return '';
  }
  try {
    const { text } = JSON.parse(body);
    return typeof text === 'string' ? text.trim() : '';
  } catch {
    return '';
  }
}

createServer(async (request, response) => {
  const reply = (status, body = '', type = 'text/plain') => response.writeHead(status, { 'Content-Type': type }).end(body);
  if (request.url === '/health') return reply(200, 'ok');
  if (request.method !== 'POST' || request.url !== '/speech') return reply(404);
  const text = await readText(request);
  if (!text || !spoken(text)) return reply(400, 'Send {"text": "..."}');
  if (waiting >= MAX_WAITING) return reply(503, 'Busy');
  waiting++;
  const mine = queue.then(() => speech(text));
  queue = mine.catch(() => {}).finally(() => waiting--);
  try {
    reply(200, await mine, 'audio/wav');
  } catch (e) {
    console.error('Speech failed:', e.message); // never log the text
    reply(500);
  }
}).listen(PORT, HOST, () => console.log(`Voice ready on ${HOST}:${PORT}`));
