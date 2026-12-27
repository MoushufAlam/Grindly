import { useCallback, useEffect, useState } from 'react';

/** The student's own picture. It is only shown back to them: never recorded, never sent. */
export function useCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState('');

  const toggle = useCallback(async () => {
    setError('');
    if (stream) {
      setStream(null);
      return;
    }
    try {
      setStream(await navigator.mediaDevices.getUserMedia({ video: { width: 640, facingMode: 'user' } }));
    } catch {
      setError('The camera could not be turned on. You can carry on without it.');
    }
  }, [stream]);

  // Turns the camera light off when switched off or when the page closes.
  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);

  return { stream, on: stream !== null, toggle, error };
}
