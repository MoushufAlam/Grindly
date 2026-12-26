// Records one spoken answer and stops by itself once the speaker goes quiet.
const PAUSE_MS = 3000;
const GIVE_UP_MS = 15000;
const MAX_MS = 90000;
const LOUD = 0.015;

export interface Recording {
  /** Stops now and hands over whatever was recorded. */
  stop(): void;
  /** Stops and throws the recording away. */
  cancel(): void;
}

export function canRecord(): boolean {
  return typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

/** onEnd gets null if nothing was said; bySilence says the speaker finished on their own. */
export async function record(onEnd: (audio: Blob | null, bySilence: boolean) => void): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  context.createMediaStreamSource(stream).connect(analyser);
  void context.resume();

  const chunks: Blob[] = [];
  const samples = new Float32Array(analyser.fftSize);
  const started = Date.now();
  let lastSound = 0;
  let bySilence = false;
  let cancelled = false;

  const stop = () => {
    if (recorder.state !== 'inactive') recorder.stop();
  };
  const timer = window.setInterval(() => {
    analyser.getFloatTimeDomainData(samples);
    const volume = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
    const now = Date.now();
    if (volume > LOUD) lastSound = now;
    if (lastSound && now - lastSound > PAUSE_MS) {
      bySilence = true;
      stop();
    } else if ((!lastSound && now - started > GIVE_UP_MS) || now - started > MAX_MS) {
      stop();
    }
  }, 150);

  recorder.ondataavailable = (e) => chunks.push(e.data);
  recorder.onstop = () => {
    window.clearInterval(timer);
    stream.getTracks().forEach((t) => t.stop());
    void context.close();
    if (!cancelled) onEnd(lastSound ? new Blob(chunks, { type: recorder.mimeType }) : null, bySilence);
  };
  recorder.start();
  return {
    stop,
    cancel: () => {
      cancelled = true;
      stop();
    },
  };
}
