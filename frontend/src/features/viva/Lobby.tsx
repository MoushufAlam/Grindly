import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { Next } from '../../api/client';
import { ErrorBox, Page } from '../../shared/ui';
import { currentVoice, isWoman } from '../../shared/voice';
import { levelName } from './levels';
import { VoicePicker } from './VoicePicker';
import { Examiner } from './Examiner';
import { Microphone } from './microphone';
import { Level, SelfTile } from './SelfTile';
import { hush, speakLine } from './speaker';
import type { useCamera } from './useCamera';

export type Way = 'speak' | 'type';

const HEARD = 0.2;

function plan(turn: Next): string {
  if (turn.level !== null && turn.secondsLeft !== null) {
    const minutes = Math.max(1, Math.round(turn.secondsLeft / 60));
    return turn.answered > 0
      ? `About ${minutes} min left, at ${levelName(turn.level)} level.`
      : `${levelName(turn.level)} level, ${minutes} minutes. The clock starts when you join. Marks come at the end.`;
  }
  return turn.answered > 0 ? `You are on question ${turn.answered + 1} of ${turn.total}.` : `${turn.total} questions, one at a time. Marks come at the end.`;
}

/** Choose how to answer, check the microphone, then join. */
export function Lobby({ turn, camera, onJoin }: {
  turn: Next; camera: ReturnType<typeof useCamera>; onJoin: (mic: Microphone | null) => void;
}) {
  const [way, setWay] = useState<Way>(Microphone.supported() ? 'speak' : 'type');
  const [mic, setMic] = useState<Microphone | null>(null);
  const [heard, setHeard] = useState(false);
  const [error, setError] = useState('');
  const [opening, setOpening] = useState(false);
  // Once handed to the call, the microphone must stay open.
  const [voiceId, setVoiceId] = useState(currentVoice);
  const kept = useRef(false);

  useEffect(() => mic?.watch((level) => level > HEARD && setHeard(true)), [mic]);
  useEffect(() => () => {
    if (!kept.current) mic?.close();
  }, [mic]);
  useEffect(() => hush, []);

  const choose = (next: Way) => {
    setWay(next);
    setError('');
    if (next === 'type') {
      setMic(null);
      setHeard(false);
    }
  };
  const openMic = async () => {
    setOpening(true);
    setError('');
    try {
      setMic(await Microphone.open());
    } catch {
      setError('The microphone is blocked. Allow it from the icon beside the web address, then try again. Or choose Type.');
    } finally {
      setOpening(false);
    }
  };
  const join = () => {
    hush();
    kept.current = true;
    onJoin(way === 'speak' ? mic : null);
  };

  return (
    <Page title={turn.title}>
      <div className="lobby">
        <div className="lobby-preview">
          {camera.on || way === 'speak'
            ? <SelfTile mic={mic} stream={camera.stream} />
            : <div className="tile"><Examiner woman={isWoman(voiceId)} /><span className="tile-name">Examiner</span></div>}
          {way === 'speak' && (
            <button type="button" className="secondary" onClick={() => void camera.toggle()}>
              {camera.on ? 'Turn camera off' : 'Turn camera on'}
            </button>
          )}
          {way === 'speak' && <p className="muted">Camera is optional. Only you can see it, and it is never recorded.</p>}
        </div>
        <div>
          <p>{plan(turn)}</p>
          <fieldset className="ways">
            <legend>How will you answer?</legend>
            <label>
              <input type="radio" name="way" checked={way === 'speak'} disabled={!Microphone.supported()} onChange={() => choose('speak')} />
              <span><strong>Speak</strong><small>Like the real thing</small></span>
            </label>
            <label>
              <input type="radio" name="way" checked={way === 'type'} onChange={() => choose('type')} />
              <span><strong>Type</strong><small>For quiet places</small></span>
            </label>
          </fieldset>
          {way === 'speak' && mic && (
            <p className={heard ? 'mic-check ok' : 'mic-check'} role="status">
              <Level mic={mic} /> {heard ? 'We can hear you.' : 'Say something to test your microphone.'}
            </p>
          )}
          <ErrorBox error={error || camera.error} />
          {way === 'speak' && !mic
            ? <button type="button" className="wide" disabled={opening} onClick={() => void openMic()}>{opening ? 'Waiting for permission…' : 'Check microphone'}</button>
            : <button type="button" className="wide" onClick={join}>{turn.answered > 0 ? 'Rejoin' : 'Join'}</button>}
          {way === 'speak' && (
            <details className="voice-choice">
              <summary>Change the examiner's voice</summary>
              <VoicePicker onChange={setVoiceId} />
            </details>
          )}
          {way === 'speak' && (
            <p className="aside">
              <button type="button" className="link" onClick={() => void speakLine('check')}>Test your speaker</button>
            </p>
          )}
          <p className="aside"><Link to="/home">Not now</Link></p>
        </div>
      </div>
    </Page>
  );
}
