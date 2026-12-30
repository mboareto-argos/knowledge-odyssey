import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import { interiorOf } from '../../content/interiors';
import { JOURNEY } from '../../content/journey';
import type { StudyKit } from '../../content/studyKits';
import { emberReviewPrompt } from '../../domain/prompts';
import { GUARDIAN_LABEL } from '../../domain/readiness';
import { reviewOrder, type ReviewCard } from '../../domain/review';
import { useApp } from '../store';
import { AssistantPicker, assistantOf, PromptBox } from './shared';
import type { Update, Visit } from './visit';

type Embers = NonNullable<StudyKit['embers']>;

/** Where to go back to for a card: the room and its point, by name. */
function whereTaught(c: ReviewCard): string {
  const room = interiorOf(c.card.node);
  const point = room?.points.find((p) => p.id === c.card.point);
  return room && point ? `${point.label} in ${room.name} (${c.place})` : c.place;
}

/**
 * The Embers (ADR 0027, proposal §8.3): the world before, from memory, one card at a
 * time, starting from the checks the learner marked weakest. Answer on
 * paper, turn the card over, say honestly whether you had it; a miss shows
 * where it was taught. The order is read from the journal; the answers are
 * never saved.
 */
export function EmberReview({ embers, s, update, journal }: { embers: Embers; s: Visit['embers']; update: Update<'embers'>; journal?: { label: string; go(): void } }) {
  const ledger = useApp((x) => x.ledger);
  const order = useMemo(() => reviewOrder(JOURNEY, ledger, embers), [ledger, embers]);
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const at = Math.min(s.at, order.length);
  const card = order[at];
  const missed = order.filter((c) => s.got[c.card.id] === false);
  const got = order.filter((c) => s.got[c.card.id] === true).length;
  const prompt = useMemo(() => emberReviewPrompt(missed.map((c) => c.card.q), embers.subject), [missed, embers.subject]);
  const answer = (had: boolean) => update((v) => ({ at: at + 1, turned: false, got: { ...v.got, [card!.card.id]: had } }));
  return (
    <>
      <h2 id="ipanel-title">The Embers</h2>
      <p>{embers.intro}</p>
      {card ? (
        <div className="ember-card" aria-live="polite">
          <p className="small muted">
            Card {at + 1} of {order.length} · your mark: {GUARDIAN_LABEL[card.state]} · from {card.place}
          </p>
          <p className="q">{card.card.q}</p>
          {s.turned ? (
            <>
              <p>{card.card.a}</p>
              <div className="form-row">
                <button type="button" className="small-primary" onClick={() => answer(true)}>
                  Got it
                </button>
                <button type="button" className="small-primary" onClick={() => answer(false)}>
                  Missed it
                </button>
              </div>
            </>
          ) : (
            <div className="form-row">
              <button type="button" className="small-primary" onClick={() => update((v) => ({ ...v, turned: true }))}>
                Turn it over
              </button>
              <span className="small muted">Answer on paper first.</span>
            </div>
          )}
        </div>
      ) : (
        <p className="ember-card" aria-live="polite">
          {embers.done}
        </p>
      )}
      {at > 0 && (
        <p className="small">
          So far: {got} got · {missed.length} missed
          {' · '}
          <button type="button" className="ghost small-btn" onClick={() => update(() => ({ at: 0, turned: false, got: {} }))}>
            Start again
          </button>
        </p>
      )}
      {missed.length > 0 && (
        <>
          <p className="small">Missed, and where it was taught:</p>
          <ul className="small">
            {missed.map((c) => (
              <li key={c.card.id}>
                {c.card.q} — <b>{whereTaught(c)}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      <details>
        <summary>{missed.length ? 'Ask the missed questions again with an AI tutor' : 'Harder questions with an AI tutor'}</summary>
        <p className="muted small">Suggested: ChatGPT or Claude. The prompt works in any of the three.</p>
        <AssistantPicker value={ai} onChange={setAi} />
        <PromptBox prompt={prompt} assistant={assistantOf(ai)} rows={7} />
      </details>
      {journal && (
        <button type="button" className="ghost" onClick={journal.go}>
          Go to the {journal.label}
        </button>
      )}
      <p className="muted small">Nothing here is recorded: your answers last only this visit. The evidence is the page you write for Part 1.</p>
    </>
  );
}
