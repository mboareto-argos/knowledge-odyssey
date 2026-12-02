import { useEffect } from 'react';

import { JOURNEY } from '../content/journey';
import { useApp, type Feedback as Item } from './store';
import { feedbackLines } from './viewModel';

const SHOW_MS = 4200;

/** Short-lived toasts for what an action earned: XP, level up, completions and unlocks. */
export function Feedback() {
  const items = useApp((s) => s.feedback);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.slice(-3).map((f) => (
        <Toast key={f.id} item={f} />
      ))}
    </div>
  );
}

function Toast({ item }: { item: Item }) {
  const dismiss = useApp((s) => s.dismissFeedback);
  useEffect(() => {
    const t = setTimeout(() => dismiss(item.id), SHOW_MS);
    return () => clearTimeout(t);
  }, [item.id, dismiss]);
  const lines = feedbackLines(JOURNEY, item.outcome);
  if (!lines.length) return null;
  return (
    <button type="button" className="toast" onClick={() => dismiss(item.id)} aria-label={lines.map((l) => l.text).join('. ')}>
      {lines.map((l, i) => (
        <span key={i} className={`line ${l.kind}`}>
          {l.text}
        </span>
      ))}
    </button>
  );
}
