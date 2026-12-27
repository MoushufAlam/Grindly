import { useEffect, useState } from 'react';
import { api, type Next } from '../../api/client';
import { ErrorBox, Loading, useLoad } from '../../shared/ui';
import { SummaryView } from '../practice/SummaryView';
import { CallRoom } from './CallRoom';
import { Lobby } from './Lobby';
import type { Microphone } from './microphone';
import { useCamera } from './useCamera';

type Stage = { at: 'lobby' } | { at: 'call'; mic: Microphone | null } | { at: 'over' };

/** A viva from start to finish: lobby, call, then the marks. */
export function VivaPage({ sessionId, first }: { sessionId: number; first: Next }) {
  const [stage, setStage] = useState<Stage>({ at: first.done ? 'over' : 'lobby' });
  const [version, setVersion] = useState(0);
  // Fetched again on returning to the lobby, because questions may have been answered by then.
  const { data, error, reload } = useLoad(() => (version ? api.next(sessionId) : Promise.resolve(first)), [version]);
  const camera = useCamera();
  const mic = stage.at === 'call' ? stage.mic : null;
  useCloseWhenDone(mic);

  if (stage.at === 'over') return <SummaryView sessionId={sessionId} />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const finish = () => {
    if (camera.on) void camera.toggle();
    setStage({ at: 'over' });
  };
  if (stage.at === 'call') {
    return (
      <CallRoom first={data} mic={stage.mic} camera={camera} onOver={finish} onLobby={() => {
        setVersion((v) => v + 1);
        setStage({ at: 'lobby' });
      }} />
    );
  }
  return <Lobby key={version} turn={data} camera={camera} onJoin={(opened) => setStage({ at: 'call', mic: opened })} />;
}

/** Closes the microphone when the call ends or the page is left. */
function useCloseWhenDone(mic: Microphone | null) {
  useEffect(() => () => mic?.close(), [mic]);
}
