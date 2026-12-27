import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { ErrorBox, Loading, useLoad } from '../../shared/ui';
import { currentVoice, isWoman, setVoice } from '../../shared/voice';
import { hush, sampleVoice } from './speaker';

const GENDERS = { male: 'Men', female: 'Women' };
type Gender = keyof typeof GENDERS;

/** Choose the examiner's voice. Each one can be heard first. */
export function VoicePicker({ onChange }: { onChange?: (id: string) => void }) {
  const { data, error, loading, reload } = useLoad(() => api.voices(), []);
  const [voice, choose] = useState(currentVoice);
  const [gender, setGender] = useState<Gender>(() => (isWoman(currentVoice()) ? 'female' : 'male'));
  const [playing, setPlaying] = useState('');
  useEffect(() => hush, []);

  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox error={error} onRetry={reload} />;

  const play = async (id: string) => {
    if (playing === id) {
      hush();
      return;
    }
    setPlaying(id);
    await sampleVoice(id);
    // Another one may have been started meanwhile.
    setPlaying((now) => (now === id ? '' : now));
  };
  return (
    <div className="voices">
      <div className="genders" role="group" aria-label="Show">
        {(Object.keys(GENDERS) as Gender[]).map((g) => (
          <button key={g} type="button" className={g === gender ? '' : 'secondary'} aria-pressed={g === gender} onClick={() => setGender(g)}>
            {GENDERS[g]} <small>{data.filter((v) => v.gender === g).length}</small>
          </button>
        ))}
      </div>
      <ul>
        {data.filter((v) => v.gender === gender).map((v) => (
          <li key={v.id}>
            <label>
              <input type="radio" name="voice" checked={v.id === voice} onChange={() => {
                setVoice(v.id);
                choose(v.id);
                onChange?.(v.id);
              }} />
              <span><strong>{v.name}</strong><small>{v.accent}{v.limited && ' · daily limit'}</small></span>
            </label>
            <button type="button" className={playing === v.id ? 'play on' : 'play'} aria-label={`${playing === v.id ? 'Stop' : 'Hear'} ${v.name}`} onClick={() => void play(v.id)}>
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                {playing === v.id ? <rect x="6" y="6" width="12" height="12" rx="2" /> : <path d="M8 5v14l11-7z" />}
              </svg>
            </button>
          </li>
        ))}
      </ul>
      {data.some((v) => v.limited && v.gender === gender) && (
        <p className="muted small">Voices with a daily limit may hand over to another voice when it is used up.</p>
      )}
    </div>
  );
}
