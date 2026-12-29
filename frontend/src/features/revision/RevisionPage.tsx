import { Link } from 'react-router';
import { api, type PileItem } from '../../api/client';
import { ErrorBox, Loading, Page, useAction, useLoad } from '../../shared/ui';
import { useStartSession } from '../practice/start';

const MOST = 10;

/** Everything saved or missed, in one pile. */
export function RevisionPage() {
  const { data, error, loading, reload } = useLoad(api.pile, []);
  const starter = useStartSession();
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return loading ? <Loading /> : null;
  const { items } = data;
  if (items.length === 0) {
    return (
      <Page title="Your revision pile">
        <p>It is empty. Questions you miss land here by themselves, and you can press "Save for later" on any question.</p>
        <Link className="button" to="/home">Go and practise</Link>
      </Page>
    );
  }
  const due = items.filter((i) => i.due).length;
  return (
    <Page title="Your revision pile" lead={`${items.length} ${items.length === 1 ? 'question' : 'questions'}${due ? `, ${due} due today` : ''}`}>
      <ErrorBox error={starter.error} />
      <div className="row pile-actions">
        <Link className="button" to="/viva?pile=1">Viva on my pile</Link>
        <button type="button" className="secondary" disabled={starter.busy} onClick={() => starter.start({ mode: 'REVISION', size: MOST })}>
          Practise {items.length > MOST ? `the first ${MOST}` : 'them'}
        </button>
      </div>
      <ul className="list">
        {items.map((i) => <PileRow key={i.questionId} item={i} onRemoved={reload} />)}
      </ul>
    </Page>
  );
}

function PileRow({ item, onRemoved }: { item: PileItem; onRemoved: () => void }) {
  const { busy, error, run } = useAction();
  return (
    <li className="pile-item">
      <div>
        <strong>{item.question}</strong>
        <span className="chips">
          {item.due && <span className="tag didnt">Due today</span>}
          {item.missed && !item.due && <span className="tag partly">Missed</span>}
          {item.saved && <span className="tag kept">Saved</span>}
          <small className="muted">{item.subject} · {item.topic}</small>
        </span>
        <ErrorBox error={error} />
      </div>
      <button type="button" className="link" disabled={busy} aria-label={`Remove: ${item.question}`}
        onClick={() => void run(async () => {
          await api.removeFromPile(item.questionId);
          onRemoved();
        })}>Remove</button>
    </li>
  );
}
