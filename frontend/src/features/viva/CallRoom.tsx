import { type ReactNode, useEffect, useState } from 'react';
import type { Next } from '../../api/client';
import { Code } from '../../shared/Code';
import { drafts } from '../../shared/drafts';
import { ErrorBox } from '../../shared/ui';
import { currentVoice, isWoman } from '../../shared/voice';
import { FeedbackView } from '../practice/FeedbackView';
import { Examiner } from './Examiner';
import type { Microphone } from './microphone';
import { SelfTile } from './SelfTile';
import { canSpeak } from './speaker';
import { clockText, levelName } from './levels';
import { useCall } from './useCall';
import type { useCamera } from './useCamera';

const STATUS = { speaking: 'Speaking', listening: 'Listening to you', thinking: 'Thinking' };

function useClock(): string {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Time left in a timed viva. The server keeps the real time; this counts down between answers. */
function useCountdown(turn: Next): number | null {
  const [left, setLeft] = useState(turn.secondsLeft);
  useEffect(() => {
    if (turn.secondsLeft === null) return;
    const total = turn.secondsLeft;
    const started = Date.now();
    const tick = () => setLeft(Math.max(0, total - Math.floor((Date.now() - started) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [turn]);
  return left;
}

export function CallRoom({ first, mic, camera, onOver, onLobby }: {
  first: Next; mic: Microphone | null; camera: ReturnType<typeof useCamera>; onOver: () => void; onLobby: () => void;
}) {
  const [muted, setMuted] = useState(false);
  const [sound, setSound] = useState(mic !== null);
  const [captions, setCaptions] = useState(!canSpeak());
  const { turn, phase, line, error, selfMark, answer, resume } = useCall({ first, mic, sound, onOver });
  const clock = useClock();
  const left = useCountdown(turn);
  const listening = phase === 'listening' && !error;

  const toggleMute = () => {
    mic?.setMuted(!muted);
    setMuted(!muted);
  };

  return (
    <section className="call" aria-label="Viva call">
      <header>
        <h1>{turn.title}</h1>
        {turn.level !== null && left !== null ? (
          <>
            <span className="call-level" role="status" key={turn.level}>{levelName(turn.level)}</span>
            <time className={left <= 30 ? 'low' : undefined} aria-label="Time left">{left > 0 ? clockText(left) : 'Last answer'}</time>
          </>
        ) : (
          <>
            <span>{Math.min(turn.answered + 1, turn.total)} / {turn.total}</span>
            <time>{clock}</time>
          </>
        )}
      </header>

      {selfMark && turn.item ? (
        <div className="call-mark">
          <p className="notice">AI marking is not available right now, so please mark this one yourself.</p>
          <FeedbackView key={selfMark.attemptId} item={turn.item} feedback={selfMark} onRated={resume} />
        </div>
      ) : (
        <div className={mic ? 'stage' : 'stage typing'}>
          <div className={phase === 'speaking' && !error ? 'tile main talking' : 'tile main'}>
            <Examiner talking={phase === 'speaking' && !error} woman={isWoman(currentVoice())} />
            <span className="tile-name">Examiner</span>
            <span className="tile-state" role="status">{error ? 'On hold' : mic || phase === 'thinking' ? STATUS[phase] : 'Waiting for your answer'}</span>
          </div>
          {mic && <SelfTile mic={mic} stream={camera.stream} muted={muted} />}
          {!mic && (
            <div className="caption" aria-live="polite">
              {line.reply && <p className="muted">{line.reply}</p>}
              <p className="asked">{line.question}</p>
            </div>
          )}
        </div>
      )}

      {!selfMark && <Code code={turn.item?.code ?? null} />}
      {mic && captions && !selfMark && <p className="captions" aria-live="polite">{line.question || line.reply}</p>}
      {error && (
        <div role="alert" className="error call-error">
          <p>{error}</p>
          <div className="row">
            <button type="button" onClick={resume}>Try again</button>
            {mic && <button type="button" className="secondary" onClick={onLobby}>Switch to typing</button>}
          </div>
        </div>
      )}
      {!mic && !selfMark && turn.item && (
        <TypeBox key={turn.item.itemId} itemId={turn.item.itemId} ready={listening} onAnswer={answer} />
      )}
      {mic && !selfMark && (
        <p className="hint" aria-live="polite">{listening && muted ? 'You are muted.' : ' '}</p>
      )}
      <ErrorBox error={camera.error} />

      <div className="controls" role="toolbar" aria-label="Call controls">
        {mic ? (
          <>
            <Control label={muted ? 'Unmute' : 'Mute'} icon={muted ? ICONS.micOff : ICONS.mic} pressed={muted} onClick={toggleMute} />
            <Control label="Camera" icon={ICONS.camera} pressed={camera.on} onClick={() => void camera.toggle()} />
            <Control label="Repeat" icon={ICONS.repeat} disabled={!listening} onClick={() => answer('repeat')} />
            <Control label="Skip" icon={ICONS.skip} disabled={!listening} onClick={() => answer('skip')} />
            <Control label="Captions" icon={ICONS.captions} pressed={captions} onClick={() => setCaptions(!captions)} />
          </>
        ) : (
          <Control label="Sound" icon={ICONS.sound} pressed={sound} onClick={() => setSound(!sound)} />
        )}
        <Control label="End" name="End call" icon={ICONS.end} className="end" onClick={onOver} />
      </div>
    </section>
  );
}

function TypeBox({ itemId, ready, onAnswer }: { itemId: number; ready: boolean; onAnswer: (said: string) => void }) {
  const [text, setText] = useState(() => drafts.load(itemId));
  const send = () => {
    if (ready && text.trim()) onAnswer(text);
  };
  return (
    <form className="typebox" onSubmit={(e) => {
      e.preventDefault();
      send();
    }}>
      <textarea aria-label="Your answer" rows={3} maxLength={2000} placeholder="Type your answer" autoFocus value={text}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }}
        onChange={(e) => {
          setText(e.target.value);
          drafts.save(itemId, e.target.value);
        }} />
      <div className="row">
        <button type="button" className="secondary" disabled={!ready} onClick={() => onAnswer('skip')}>I don't know</button>
        <button type="submit" disabled={!ready || !text.trim()}>{ready ? 'Send' : 'Please wait…'}</button>
      </div>
    </form>
  );
}

function Control({ label, name, icon, pressed, disabled, className = '', onClick }: {
  label: string; name?: string; icon: ReactNode; pressed?: boolean; disabled?: boolean; className?: string; onClick: () => void;
}) {
  return (
    <button type="button" className={`control ${className} ${pressed ? 'active' : ''}`} disabled={disabled} aria-label={name}
      aria-pressed={label === 'Unmute' || label === 'Mute' ? undefined : pressed} onClick={onClick}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icon}</svg>
      <span>{label}</span>
    </button>
  );
}

const MIC = <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></>;
const ICONS = {
  mic: MIC,
  micOff: <>{MIC}<path d="M4 4l16 16" /></>,
  camera: <><rect x="3" y="7" width="12" height="10" rx="2" /><path d="M15 11l6-3v8l-6-3" /></>,
  repeat: <><path d="M4 12a8 8 0 1 0 2.5-5.8" /><path d="M4 4v4.5h4.5" /></>,
  skip: <path d="M6 5l9 7-9 7zM18.5 5v14" />,
  captions: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 11h5M7 15h9M15 11h2" /></>,
  sound: <><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /></>,
  end: <path d="M6 6l12 12M18 6L6 18" />,
};
