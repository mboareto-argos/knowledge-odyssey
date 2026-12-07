import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { ActivityKind } from '../../content/balance';
import { JOURNEY } from '../../content/journey';
import { OPERATING_SYSTEMS, OS_LABEL, studyKit, type Os, type StudyKit } from '../../content/studyKits';
import { setupHelpPrompt } from '../../domain/prompts';
import { ADVICE_LABEL, route, signOf } from '../../domain/readiness';
import { useApp } from '../store';
import { AssistantPicker, assistantOf, PromptBox } from './shared';
import { guessOs, type Update, type Visit } from './visit';

/** Whether this visit's warm-up was answered all right (it is never saved). */
export function warmupPassed(kit: StudyKit | undefined, s: Visit['warmup']): boolean {
  const qs = kit?.warmup?.questions ?? [];
  return qs.length > 0 && qs.every((_, i) => s.right[i] === true);
}

/**
 * The mentor's suggested route through a place's units, adapted to what
 * earlier places say (checks, evidence, skills). Suggestions only: nothing
 * is locked, and every unit stays open (ADR 0016).
 */
export function LearningRoute({ place, warmup = false }: { place: string; warmup?: boolean }) {
  const ledger = useApp((s) => s.ledger);
  const kit = studyKit(place);
  if (!kit?.units?.length) return null;
  const steps = route(JOURNEY, ledger, kit, { warmup });
  const stepTitle = (a: string) => JOURNEY.nodes.find((n) => n.id === place)?.steps.find((s) => s.activity === a)?.title ?? a;
  return (
    <>
      {kit.prerequisites?.length ? (
        <>
          <h3>What earlier places tell me</h3>
          <ul className="signs small">
            {kit.prerequisites.map((p) => {
              const s = signOf(JOURNEY, ledger, p);
              return (
                <li key={p.id}>
                  <b>{p.label}:</b> <span className="muted">{s.because}</span>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
      <h3>Your route through this place</h3>
      <p className="muted small">Suggestions from what you have shown so far. Every unit stays open, and the exercises and their criteria are the same for everyone.</p>
      <ol className="units">
        {steps.map(({ unit, advice, because, extra }) => (
          <li key={unit.id} className={`unit ${advice}`}>
            <div className="unit-head">
              <b>{unit.title}</b> <span className={`advice ${advice}`}>{ADVICE_LABEL[advice]}</span>
            </div>
            <p className="small">{unit.text}</p>
            {extra && (
              <p className="small unit-extra">
                <b>{advice === 'reinforce' ? 'Reinforce:' : 'Go further:'}</b> {extra}
              </p>
            )}
            {because.map((b, i) => (
              <p key={i} className="small muted">
                {b}
              </p>
            ))}
            <p className="small muted">Studied in: {stepTitle(unit.step)}</p>
          </li>
        ))}
      </ol>
    </>
  );
}

/** The mentor's warm-up: questions on paper, answers revealed and self-checked, for this visit only. */
export function Warmup({ place, s, update }: { place: string; s: Visit['warmup']; update: Update<'warmup'> }) {
  const w = studyKit(place)?.warmup;
  if (!w) return null;
  const done = w.questions.filter((_, i) => s.right[i] !== undefined).length;
  const right = w.questions.filter((_, i) => s.right[i]).length;
  return (
    <details className="warmup">
      <summary>
        Warm-up: {w.questions.length} quick questions{done ? ` · ${right}/${w.questions.length} right` : ''}
      </summary>
      <p className="small muted">{w.intro}</p>
      <ol>
        {w.questions.map((q, i) => (
          <li key={q.q}>
            <p className="small">{q.q}</p>
            {s.revealed[i] ? (
              <>
                <p className="small answer">{q.a}</p>
                <div className="segmented" role="group" aria-label={`Did you get question ${i + 1} right?`}>
                  {([true, false] as const).map((v) => (
                    <button key={String(v)} type="button" className={s.right[i] === v ? 'on' : ''} aria-pressed={s.right[i] === v} onClick={() => update((x) => ({ ...x, right: { ...x.right, [i]: v } }))}>
                      {v ? 'I got it' : 'I missed it'}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <button type="button" className="ghost" onClick={() => update((x) => ({ ...x, revealed: { ...x.revealed, [i]: true } }))}>
                Show the answer
              </button>
            )}
          </li>
        ))}
      </ol>
      <p className="small muted">Only for this visit: it is not saved, and the route below uses it until you leave.</p>
    </details>
  );
}

/** Reinforce and go-further lines for one step, from the route (the step's criteria never change). */
export function StepAdvice({ place, activity }: { place: string; activity: ActivityKind }) {
  const ledger = useApp((s) => s.ledger);
  const kit = studyKit(place);
  if (!kit?.units?.length) return null;
  const lines = route(JOURNEY, ledger, kit).filter((s) => s.unit.step === activity && s.extra && (s.advice === 'reinforce' || s.advice === 'stretch'));
  if (!lines.length) return null;
  return (
    <ul className="step-advice">
      {lines.map((s) => (
        <li key={s.unit.id} className={s.advice}>
          <p className="small">
            <b>{s.advice === 'reinforce' ? 'Reinforce' : 'Go further'} · {s.unit.title}:</b> {s.extra}
          </p>
          {s.because.map((b, i) => (
            <p key={i} className="small muted">
              {b}
            </p>
          ))}
          {s.advice === 'reinforce' && s.unit.setupHelp && <SetupHelp place={s.unit.setupHelp} />}
        </li>
      ))}
    </ul>
  );
}

/** The setup-help prompt of another place's kit, reused for an existing setup. */
function SetupHelp({ place }: { place: string }) {
  const setup = studyKit(place)?.setup;
  const cell = setup?.check.code;
  const [os, setOs] = useState<Os>(guessOs);
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => (cell ? setupHelpPrompt(os, 'existing', cell, setup?.goal) : ''), [cell, os, setup?.goal]);
  if (!cell) return null;
  return (
    <details className="setup-help">
      <summary className="small">Stuck with the setup? Ask a tutor to diagnose it</summary>
      <span className="small muted">Your system</span>
      <div className="segmented" role="group" aria-label="Your system">
        {OPERATING_SYSTEMS.map((o) => (
          <button key={o} type="button" className={os === o ? 'on' : ''} aria-pressed={os === o} onClick={() => setOs(o)}>
            {OS_LABEL[o]}
          </button>
        ))}
      </div>
      <span className="small muted">Assistant</span>
      <AssistantPicker value={ai} onChange={setAi} />
      <PromptBox prompt={prompt} assistant={assistantOf(ai)} rows={6} />
    </details>
  );
}
