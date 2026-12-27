// One open microphone for the whole call: shows the level, notices when the student has
// finished, and turns the answer into text. Audio is never stored.
import { api } from '../../api/client';
import { Interruption, LONG_ANSWER, NUDGES, pauseNeeded, shouldCutIn } from './pacing';
import { browserRecognition } from './recognition';

const TICK_MS = 100;
/** Shorter noises are coughs and clicks, not speech. */
const MIN_VOICE_MS = 300;
/** While the examiner talks, at least this much sound is kept, so the student's first word is not lost. */
const LEAD_MS = 800;
/** Speech this close to the end of the question belongs to the answer. */
const EARLY_VOICE_MS = 200;
const FINISHED_MS = 900;

interface Recording { recorder: MediaRecorder; chunks: Blob[]; stopped: Promise<void> }

/** The start of an answer, caught while the examiner was still talking. */
export interface Head {
  recording: Recording;
  voiceMs: number;
  /** True if the examiner had to stop; false if the student just began a moment early. */
  interrupted: boolean;
}

function discard({ recorder }: Recording): void {
  if (recorder.state !== 'inactive') recorder.stop();
}

export interface Listening {
  /** The answer has ended and is being turned into text. cutIn: it was going on too long. long: more than a few words. */
  onHeard?: (cutIn: boolean, long: boolean) => void;
  /** The student has not started talking. Listening goes on once this resolves. */
  onSilence?: (nudge: number) => Promise<void>;
  /** What was already caught of this answer. */
  head?: Head | null;
  signal: AbortSignal;
}

export class Microphone {
  static supported(): boolean {
    return typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  }

  static async open(): Promise<Microphone> {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    return new Microphone(stream);
  }

  private readonly context = new AudioContext();
  private readonly analyser = this.context.createAnalyser();
  private readonly samples = new Float32Array(this.analyser.fftSize);
  private readonly timer: number;
  private readonly watchers = new Set<(level: number) => void>();
  /** Background noise, such as a fan. Learned whenever the student is not talking. */
  private noise = 0.005;
  private talking = false;
  private onTick: ((loud: boolean, strong: boolean) => void) | null = null;
  private finishNow: (() => void) | null = null;
  muted = false;

  private constructor(private readonly stream: MediaStream) {
    this.context.createMediaStreamSource(stream).connect(this.analyser);
    void this.context.resume();
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
  }

  /** Calls back with a 0 to 1 level about ten times a second. */
  watch(callback: (level: number) => void): () => void {
    this.watchers.add(callback);
    return () => this.watchers.delete(callback);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.stream.getAudioTracks().forEach((t) => (t.enabled = !muted));
  }

  /** The student pressed "done" instead of waiting for the pause. */
  finish(): void {
    this.finishNow?.();
  }

  close(): void {
    window.clearInterval(this.timer);
    this.watchers.clear();
    this.stream.getTracks().forEach((t) => t.stop());
    void this.context.close();
  }

  private record(): Recording {
    const recorder = new MediaRecorder(this.stream, { audioBitsPerSecond: 32_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    const stopped = new Promise<void>((resolve) => (recorder.onstop = () => resolve()));
    recorder.start();
    return { recorder, chunks, stopped };
  }

  /** Listens for the student talking over the examiner. Call stop() when the examiner has finished. */
  overhear(): { interrupted: Promise<Head>; stop: () => Head | null } {
    const talk = new Interruption();
    // Two overlapping recordings, renewed in turn, so nothing older than needed is kept.
    let older = this.record();
    let newer = this.record();
    let renewed = Date.now();
    let lastTick = renewed;
    let over = false;
    const handOver = (interrupted: boolean): Head => {
      discard(newer);
      return { recording: older, voiceMs: talk.voiceMs, interrupted };
    };
    const interrupted = new Promise<Head>((resolve) => {
      this.onTick = (_, strong) => {
        const now = Date.now();
        const cut = talk.heard(strong, now - lastTick);
        lastTick = now;
        if (cut) {
          over = true;
          this.onTick = null;
          resolve(handOver(true));
        } else if (talk.voiceMs === 0 && now - renewed > LEAD_MS) {
          discard(older);
          older = newer;
          newer = this.record();
          renewed = now;
        }
      };
    });
    const stop = () => {
      if (over) return null;
      over = true;
      this.onTick = null;
      if (talk.voiceMs >= EARLY_VOICE_MS) return handOver(false);
      discard(older);
      discard(newer);
      return null;
    };
    return { interrupted, stop };
  }

  /** Lets the student finish something that is not an answer. */
  async letFinish(head: Head, signal: AbortSignal): Promise<void> {
    discard(head.recording);
    try {
      await new Promise<void>((resolve, reject) => {
        if (signal.aborted) return reject(signal.reason as Error);
        signal.addEventListener('abort', () => reject(signal.reason as Error), { once: true });
        let lastVoice = Date.now();
        this.onTick = (loud) => {
          if (loud) lastVoice = Date.now();
          else if (Date.now() - lastVoice > FINISHED_MS) resolve();
        };
      });
    } finally {
      this.onTick = null;
    }
  }

  /** Listens to one answer and returns its text; empty if nothing was understood. */
  async listen({ onHeard, onSilence, head, signal }: Listening): Promise<string> {
    signal.throwIfAborted();
    const { recorder, chunks, stopped } = head?.recording ?? this.record();
    // Runs alongside the recording. If it hears nothing, the recording is transcribed instead.
    // It would miss words said before now, so an answer that has already begun does without it.
    let recognition = head ? null : browserRecognition();

    let voiceMs = head?.voiceMs ?? 0;
    let cutIn = false;
    try {
      await new Promise<void>((resolve, reject) => {
        let lastTick = Date.now();
        let lastVoice = lastTick;
        /** When the student began to talk. */
        let began = 0;
        let nudges = 0;
        let nudging = false;
        signal.addEventListener('abort', () => reject(signal.reason as Error), { once: true });
        this.finishNow = resolve;

        // The recording waits meanwhile, so the examiner does not hear their own voice.
        const nudge = async () => {
          nudging = true;
          recognition?.abort();
          recorder.pause();
          await onSilence?.(nudges++);
          if (signal.aborted) return;
          recorder.resume();
          recognition = browserRecognition();
          voiceMs = 0;
          lastTick = lastVoice = Date.now();
          nudging = false;
        };

        this.onTick = (loud) => {
          if (nudging) return;
          const now = Date.now();
          const passed = now - lastTick;
          lastTick = now;
          if (this.muted) {
            lastVoice += passed;
            if (began) began += passed;
            return;
          }
          if (loud) {
            voiceMs += passed;
            lastVoice = now;
          }
          this.talking = voiceMs >= MIN_VOICE_MS;
          const quiet = now - lastVoice;
          if (!this.talking) {
            const patience = NUDGES[nudges];
            if (onSilence && patience !== undefined && quiet > patience) void nudge();
            return;
          }
          began ||= now;
          const needed = pauseNeeded(voiceMs, recognition?.soFar() ?? '');
          cutIn = shouldCutIn(now - began, quiet);
          if (cutIn || quiet > needed) resolve();
        };
      });
    } catch (e) {
      recognition?.abort();
      if (recorder.state !== 'inactive') recorder.stop();
      throw e;
    } finally {
      this.onTick = null;
      this.finishNow = null;
      this.talking = false;
    }
    recorder.stop();
    if (voiceMs >= MIN_VOICE_MS) onHeard?.(cutIn, voiceMs >= LONG_ANSWER);
    const [heard] = await Promise.all([recognition?.finish() ?? '', stopped]);
    signal.throwIfAborted();
    if (heard) return heard;
    if (voiceMs < MIN_VOICE_MS) return '';
    return (await api.transcribe(new Blob(chunks, { type: recorder.mimeType }))).text;
  }

  private tick(): void {
    this.analyser.getFloatTimeDomainData(this.samples);
    const volume = Math.sqrt(this.samples.reduce((sum, v) => sum + v * v, 0) / this.samples.length);
    // Do not learn a voice as noise: while the student talks, the estimate can only fall.
    if (volume < this.noise) this.noise += (volume - this.noise) * 0.2;
    else if (!this.talking) this.noise = Math.min(0.04, this.noise + (volume - this.noise) * 0.02);
    const threshold = Math.max(0.01, this.noise * 2.2);
    // Stricter while the examiner talks: an echo of them is usually quieter than the student.
    this.onTick?.(volume > threshold, volume > Math.max(0.02, this.noise * 3.5));
    const level = this.muted ? 0 : Math.min(1, Math.max(0, (volume - threshold * 0.6) * 9));
    this.watchers.forEach((w) => w(level));
  }
}
