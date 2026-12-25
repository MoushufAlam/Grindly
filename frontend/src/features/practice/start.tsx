import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api, type Difficulty, type NewSession } from '../../api/client';
import { ErrorBox, Loading, Page, useAction, useLoad } from '../../shared/ui';

export function useStartSession() {
  const navigate = useNavigate();
  const { busy, error, run } = useAction();
  const start = (session: NewSession) =>
    void run(async () => {
      const { id } = await api.createSession(session);
      void navigate(`/session/${id}`);
    });
  return { start, busy, error };
}

export function TopicsPage() {
  const { subjectId } = useParams();
  const { data, error, loading, reload } = useLoad(api.subjects, []);
  const [difficulty, setDifficulty] = useState<Difficulty | ''>('');
  const starter = useStartSession();
  if (loading) return <Loading />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  const subject = data?.find((s) => String(s.id) === subjectId);
  if (!subject) return <Page title="Topics"><p>That subject was not found.</p></Page>;
  const level = difficulty || undefined;
  return (
    <Page title={subject.name}>
      <div className="field">
        <label htmlFor="difficulty">Difficulty</label>
        <select id="difficulty" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty | '')}>
          <option value="">Any</option>
          <option value="EASY">Easy</option>
          <option value="MEDIUM">Medium</option>
          <option value="HARD">Hard</option>
        </select>
      </div>
      <ErrorBox error={starter.error} />
      <ul className="cards">
        {subject.topics.map((t) => (
          <li key={t.id}>
            <span className="card-title">{t.name}</span>
            <small className="muted">{t.questions} questions</small>
            <span className="row">
              <button type="button" disabled={starter.busy} aria-label={`Practise ${t.name}`}
                onClick={() => starter.start({ mode: 'PRACTICE', topicId: t.id, difficulty: level })}>Practise</button>
              <button type="button" className="secondary" disabled={starter.busy} aria-label={`Viva on ${t.name}`}
                onClick={() => starter.start({ mode: 'VIVA', topicId: t.id, difficulty: level })}>Viva</button>
            </span>
          </li>
        ))}
      </ul>
      <button type="button" className="secondary" disabled={starter.busy}
        onClick={() => starter.start({ mode: 'VIVA', subjectId: subject.id, difficulty: level })}>Viva on the whole subject</button>
    </Page>
  );
}
