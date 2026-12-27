import { useEffect, useRef, useState } from 'react';
import type { Microphone } from './microphone';

/** The "You" tile. The ring grows with the student's voice, so they can see they are heard. */
export function SelfTile({ mic, stream, muted = false }: { mic: Microphone | null; stream: MediaStream | null; muted?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (video.current) video.current.srcObject = stream;
  }, [stream]);
  return (
    <div className="tile self">
      {stream ? <video ref={video} autoPlay muted playsInline aria-label="Your camera" /> : <span className="initial" aria-hidden="true">You</span>}
      <span className="tile-name">{muted ? 'You (muted)' : 'You'}{mic && <Level mic={mic} />}</span>
    </div>
  );
}

export function Level({ mic }: { mic: Microphone }) {
  const [level, setLevel] = useState(0);
  useEffect(() => mic.watch(setLevel), [mic]);
  return (
    <span className="level" aria-hidden="true">
      {[0.05, 0.2, 0.4, 0.65].map((step) => <i key={step} className={level > step ? 'on' : ''} />)}
    </span>
  );
}
