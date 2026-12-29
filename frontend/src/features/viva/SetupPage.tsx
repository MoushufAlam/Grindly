import { type CSSProperties, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, type NewSession, type Subject } from '../../api/client';
import { ErrorBox, Loading, Page, useLoad } from '../../shared/ui';
import { useStartSession } from '../practice/start';
import { keepChoice, lastChoice, LEVELS, levelName, TIMES } from './levels';

interface About { name: string; from: Pick<NewSession, 'subjectId' | 'topicId' | 'pile'> }

/** What the viva is about, from the address: ?subject=1, ?topic=5 or ?pile=1. */
function aboutWhat(params: URLSearchParams, subjects: Subject[]): About | null {
  if (params.has('pile')) return { name: 'Revision', from: { pile: true } };
  const topicId = Number(params.get('topic'));
  const topic = subjects.flatMap((s) => s.topics).find((t) => t.id === topicId);
  if (topic) return { name: topic.name, from: { topicId } };
  const subject = subjects.find((s) => s.id === Number(params.get('subject')));
  return subject ? { name: subject.name, from: { subjectId: subject.id } } : null;
}

/** Pick a level and a time, then go to the lobby. */
export function SetupPage() {
  const [params] = useSearchParams();
  const { data, error, loading, reload } = useLoad(api.subjects, []);
  const [choice, setChoice] = useState(lastChoice);
  const starter = useStartSession();
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox error={error} onRetry={reload} />;
  const about = aboutWhat(params, data);
  if (!about) return <Page title="Viva"><p>That was not found. <Link to="/home">Back to home</Link></p></Page>;
  const time = TIMES.find((t) => t.minutes === choice.minutes);
  return (
    <Page title={`${about.name} viva`} lead="How hard, and how long?">
      <form className="setup" onSubmit={(e) => {
        e.preventDefault();
        keepChoice(choice);
        starter.start({ mode: 'VIVA', ...about.from, ...choice });
      }}>
        <fieldset className="ways levels">
          <legend>Level</legend>
          {LEVELS.map((l) => (
            <label key={l.level} style={{ '--n': l.level } as CSSProperties}>
              <input type="radio" name="level" checked={choice.level === l.level} onChange={() => setChoice({ ...choice, level: l.level })} />
              <span className="rung" aria-hidden="true">{LEVELS.map((r) => <i key={r.level} className={r.level <= l.level ? 'on' : ''} />)}</span>
              <span><strong>{l.name}</strong><small>{l.about}</small></span>
            </label>
          ))}
        </fieldset>
        <p className="muted">This is only the start. Do well and it goes deeper. Get stuck and it helps you out.</p>
        <fieldset className="ways three times">
          <legend>Time</legend>
          {TIMES.map((t) => (
            <label key={t.minutes}>
              <input type="radio" name="time" checked={choice.minutes === t.minutes} onChange={() => setChoice({ ...choice, minutes: t.minutes })} />
              <span><strong>{t.name}</strong><small>{t.minutes} min</small></span>
            </label>
          ))}
        </fieldset>
        <ErrorBox error={starter.error} />
        <button type="submit" className="wide" disabled={starter.busy}>{levelName(choice.level)} · {time?.name}: let's go</button>
        <p className="aside"><Link to="/home">Not now</Link></p>
      </form>
    </Page>
  );
}
