import { useEffect, useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { Tablets } from '../../content/studyKits';
import { tabletsPrompt } from '../../domain/prompts';
import { evidenceLine, markList, parseAnswer } from '../../domain/reckoning';
import { AssistantPicker, assistantOf, CopyButton, PromptBox } from './shared';
import type { Update, Visit } from './visit';

/** m:ss for a duration in milliseconds. */
const clock = (ms: number): string => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** A number as the tablets print it, with a true minus sign and no float noise. */
const show = (v: number, decimals: number): string => {
  const t = decimals === 0 ? String(Math.round(v)) : String(Number(v.toFixed(decimals === 4 ? 5 : decimals + 1)));
  return t.replace('-', '−');
};

/**
 * The Reckoning Tablets (ADR 0022, proposal §8.1): a fixed list of ten
 * problems against a visible clock that stops nothing. Answers are checked
 * only at the end, within each problem's tolerance; then every miss names
 * where it was taught, and a line is ready to copy as evidence. Nothing is
 * kept past the visit.
 */
export function ReckoningTablets({ tablets, s, update, journal }: { tablets: Tablets; s: Visit['tablets']; update: Update<'tablets'>; journal?: { label: string; go(): void } }) {
  const list = tablets.lists.find((l) => l.id === s.list) ?? tablets.lists[0]!;
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const [now, setNow] = useState(() => Date.now());
  const running = s.started !== null && s.checkedAfter === null;
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  const label = (k: string) => tablets.kinds.find((x) => x.kind === k)!.label;
  const taught = (k: string) => tablets.kinds.find((x) => x.kind === k)!.taught;
  const marked = useMemo(() => (s.checkedAfter === null ? null : markList(list, s.answers)), [list, s.answers, s.checkedAfter]);
  const missedKinds = marked ? marked.missed.map((m) => label(m.problem.kind)) : [];
  const missedKey = missedKinds.join('|');
  const prompt = useMemo(() => tabletsPrompt(missedKey ? missedKey.split('|') : [], tablets.subject ? { subject: tablets.subject, kinds: tablets.kinds.map((k) => k.label) } : undefined), [missedKey, tablets]);
  const elapsed = s.checkedAfter ?? (s.started === null ? 0 : now - s.started);
  const limit = tablets.minutes * 60000;
  const answered = list.problems.filter((p) => (s.answers[p.id] ?? '').trim()).length;

  const pickList = (id: string) => update(() => ({ list: id, started: null, answers: {}, checkedAfter: null }));

  return (
    <>
      <h2 id="ipanel-title">{tablets.title ?? 'Reckoning Tablets'}</h2>
      <ol className="loop-stations" aria-label="The lists">
        {tablets.lists.map((l) => (
          <li key={l.id}>
            <button type="button" className={l.id === list.id ? 'on' : ''} aria-pressed={l.id === list.id} onClick={() => pickList(l.id)}>
              {l.label}
            </button>
          </li>
        ))}
      </ol>
      <p className="station-text">{tablets.text.intro}</p>

      {s.started === null ? (
        <>
          <p className="small muted">
            {list.label}: {list.problems.length} problems{list.hard ? ', each a step harder' : ''}. Suggested time: {tablets.minutes} minutes — the clock never stops you.
          </p>
          <div className="form-row">
            <button type="button" className="small-primary" onClick={() => update((v) => ({ ...v, list: list.id, started: Date.now(), answers: {}, checkedAfter: null }))}>
              Start the clock
            </button>
          </div>
        </>
      ) : (
        <>
          <p className={`tablet-clock${elapsed > limit ? ' over' : ''}`} role="timer" aria-live="off">
            <b>{clock(elapsed)}</b> / {tablets.minutes}:00{elapsed > limit && s.checkedAfter === null ? ' — past the suggested time: keep going.' : ''}
            {s.checkedAfter !== null && ' — stopped.'}
          </p>
          {marked === null && <p className="small muted">{tablets.text.paper}</p>}
          <ol className="tablet-list">
            {list.problems.map((p, i) => {
              const raw = s.answers[p.id] ?? '';
              const miss = marked?.missed.find((m) => m.problem.id === p.id);
              const bad = raw.trim() !== '' && parseAnswer(raw) === null;
              return (
                <li key={p.id} className={marked ? (miss ? 'miss' : 'hit') : ''}>
                  <label htmlFor={`tab-${p.id}`}>{p.text}</label>
                  <div className="form-row">
                    <input
                      id={`tab-${p.id}`}
                      type="text"
                      inputMode="text"
                      autoComplete="off"
                      spellCheck={false}
                      value={raw}
                      readOnly={marked !== null}
                      aria-invalid={bad || undefined}
                      onChange={(e) => update((v) => ({ ...v, answers: { ...v.answers, [p.id]: e.target.value } }))}
                    />
                    {marked && <span className={miss ? 'error' : 'ok'}>{miss ? `✗ ${show(p.answer, p.decimals)}` : '✓'}</span>}
                  </div>
                  {bad && !marked && <span className="small error">Not a number yet: try 0.25, −3 or 3/4.</span>}
                  {miss && (
                    <p className="small">
                      {miss.given === null ? 'Not answered. ' : ''}
                      {miss.slip && <>Your answer is what you get with {miss.slip.note}. </>}
                      <span className="muted">
                        Problem {i + 1}, {label(p.kind)}: taught at {taught(p.kind)}.
                      </span>
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
          {marked === null ? (
            <div className="form-row">
              <button type="button" className="small-primary" onClick={() => update((v) => ({ ...v, checkedAfter: Date.now() - (v.started ?? Date.now()) }))}>
                Check the list
              </button>
              <span className="small muted">
                {answered}/{list.problems.length} answered
              </span>
            </div>
          ) : (
            <Result list={list} marked={marked} ms={elapsed} label={label} tablets={tablets} again={() => pickList(list.id)} />
          )}
        </>
      )}

      <p className="small">
        More problems:{' '}
        <a href={tablets.reference.url} target="_blank" rel="noreferrer noopener">
          {tablets.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>{missedKinds.length ? 'Redo what you missed with an AI tutor' : 'Fresh problems with an AI tutor'}</summary>
        <p className="muted small">Suggested: ChatGPT, for problems one at a time. The prompt works in any of the three.</p>
        <AssistantPicker value={ai} onChange={setAi} />
        <PromptBox prompt={prompt} assistant={assistantOf(ai)} rows={7} />
      </details>
      {journal && (
        <button type="button" className="ghost" onClick={journal.go}>
          Go to the {journal.label}
        </button>
      )}
      <p className="muted small">Nothing here is recorded: the evidence is what you paste into the fight.</p>
    </>
  );
}

function Result({ list, marked, ms, label, tablets, again }: { list: Tablets['lists'][number]; marked: ReturnType<typeof markList>; ms: number; label(k: string): string; tablets: Tablets; again(): void }) {
  const line = evidenceLine(list, marked, ms, label, tablets.title);
  return (
    <div className="tablet-result" aria-live="polite">
      <p>
        <b>
          {marked.right}/{marked.total}
        </b>{' '}
        in {clock(ms)}.{' '}
        {marked.missed.length ? tablets.text.done : 'Nothing missed: try the next list, or the hard one.'}
      </p>
      <p className="small muted">{tablets.text.evidence}</p>
      <div className="code">
        <pre aria-label="Evidence line">
          <code>{line}</code>
        </pre>
        <div className="form-row">
          <CopyButton text={line} label="Copy the line" />
        </div>
      </div>
      <div className="form-row">
        <button type="button" className="ghost" onClick={again}>
          Clear and start {list.label} again
        </button>
      </div>
    </div>
  );
}
