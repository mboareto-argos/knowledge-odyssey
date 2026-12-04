import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { Answer, StudyKit } from '../../content/studyKits';
import { sorterPrompt } from '../../domain/prompts';
import { AssistantPicker, assistantOf, PromptBox } from './shared';
import type { Update, Visit } from './visit';

type Sorter = NonNullable<StudyKit['sorter']>;

const CRATE: Record<Answer, string> = { supervised: 'Supervised', unsupervised: 'Unsupervised' };

/** The Sorting Crates: one scenario at a time, into the labelled crate or the unlabelled one, with the reason after each. */
export function LabelSorter({ sorter, s, update, journal }: { sorter: Sorter; s: Visit['sorter']; update: Update<'sorter'>; journal?: { label: string; go(): void } }) {
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => sorterPrompt(), []);
  const cards = sorter.cards;
  const score = s.answers.filter((a, i) => a === cards[i]!.answer).length;
  const feedback = s.answers.length > s.seen ? s.seen : null;
  const finished = s.seen >= cards.length;
  const box = useRef<HTMLDivElement>(null);
  // Keep the keyboard on the cards: focus moves with each new card or answer.
  useEffect(() => box.current?.focus({ preventScroll: true }), [s.answers.length, s.seen]);

  const answer = (a: Answer) => feedback === null && !finished && update((x) => ({ ...x, answers: [...x.answers, a] }));
  const next = () => feedback !== null && update((x) => ({ ...x, seen: x.seen + 1 }));
  const onKey = (e: KeyboardEvent) => {
    // The room walks on the arrow keys; here they sort instead.
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      answer(e.key === 'ArrowLeft' ? 'supervised' : 'unsupervised');
    } else if (e.key === 'Enter' && e.target === e.currentTarget) {
      e.preventDefault();
      e.stopPropagation();
      next();
    }
  };

  return (
    <>
      <h2 id="ipanel-title">Sort the problems</h2>
      <p className="small rule">{sorter.rule}</p>
      <p className="muted small" aria-live="polite">
        {finished ? `All ${cards.length} cards sorted` : `Card ${Math.min(s.seen + 1, cards.length)} of ${cards.length}`} · score {score}/{s.answers.length}
      </p>
      <div className="sorter" ref={box} tabIndex={-1} onKeyDown={onKey} aria-label="Sorting cards. Left arrow: supervised. Right arrow: unsupervised. Enter: next card.">
        {!finished && (
          <blockquote className="sorter-card">
            <span className="kicker">Card {s.seen + 1}</span>
            <p>{cards[s.seen]!.scenario}</p>
          </blockquote>
        )}
        {!finished && feedback === null && (
          <div className="crates">
            <button type="button" className="crate" onClick={() => answer('supervised')}>
              <span aria-hidden="true">←</span> Labelled → <b>Supervised</b>
            </button>
            <button type="button" className="crate" onClick={() => answer('unsupervised')}>
              No labels → <b>Unsupervised</b> <span aria-hidden="true">→</span>
            </button>
          </div>
        )}
        {feedback !== null && <Feedback card={cards[feedback]!} given={s.answers[feedback]!} onNext={next} last={feedback === cards.length - 1} />}
        {finished && (
          <div className="sorter-end">
            <p>
              <b>
                Score: {score} of {cards.length}
              </b>
            </p>
            <p className="note">{sorter.closing}</p>
            <p>{sorter.next}</p>
            <div className="form-row">
              {journal && (
                <button type="button" className="small-primary" onClick={journal.go}>
                  Go to the {journal.label}
                </button>
              )}
              <button type="button" className="ghost" onClick={() => update(() => ({ answers: [], seen: 0 }))}>
                Start over
              </button>
            </div>
          </div>
        )}
      </div>
      {finished && (
        <>
          <h3>More scenarios</h3>
          <p className="muted small">An AI tutor gives you ten new scenarios, one at a time, and corrects each answer.</p>
          <AssistantPicker value={ai} onChange={setAi} />
          <PromptBox prompt={prompt} assistant={assistantOf(ai)} rows={7} />
        </>
      )}
      {!finished && s.answers.length > 0 && (
        <button type="button" className="ghost small-btn" onClick={() => update(() => ({ answers: [], seen: 0 }))}>
          Start over
        </button>
      )}
      <p className="muted small">Nothing here is recorded. Keys: ← supervised · → unsupervised · Enter next.</p>
    </>
  );
}

function Feedback({ card, given, onNext, last }: { card: Sorter['cards'][number]; given: Answer; onNext(): void; last: boolean }) {
  const right = given === card.answer;
  return (
    <div className={`sorter-feedback ${right ? 'right' : 'wrong'}`} role="status">
      <p>
        <b>{right ? `✓ Right — ${CRATE[card.answer]}.` : `✗ Not quite — this one is ${CRATE[card.answer]}.`}</b>
      </p>
      <dl>
        <dt>Inputs</dt>
        <dd>{card.inputs}</dd>
        <dt>Labels</dt>
        <dd>{card.labels}</dd>
        <dt>Task</dt>
        <dd>{card.task}</dd>
        <dt>Why</dt>
        <dd>{card.why}</dd>
      </dl>
      <button type="button" className="small-primary" onClick={onNext}>
        {last ? 'See the result' : 'Next card'}
      </button>
    </div>
  );
}
