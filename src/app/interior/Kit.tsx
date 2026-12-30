import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import { commandFor, OPERATING_SYSTEMS, OS_LABEL, SETUP_PATH_LABEL, SETUP_PATHS, type StudyKit } from '../../content/studyKits';
import { setupHelpPrompt } from '../../domain/prompts';
import { AssistantPicker, assistantOf, Code, PromptBox, ResourceCard, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Setup = NonNullable<StudyKit['setup']>;

/** The Outfitter's Table: set up a study environment, or check the one you have, and prove it with one cell. */
export function Kit({ setup, s, update, journal }: { setup: Setup; s: Visit['kit']; update: Update<'kit'>; journal?: { label: string; go(): void } }) {
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const steps = setup[s.path];
  const labels = setup.paths ?? SETUP_PATH_LABEL;
  const done = steps.filter((_, i) => s.checked[`${s.path}:${i}`]).length;
  const prompt = useMemo(() => setupHelpPrompt(s.os, s.path, setup.check.code, setup.goal), [s.os, s.path, setup.check.code, setup.goal]);
  return (
    <>
      <h2 id="ipanel-title">Your study kit</h2>
      <p>{setup.intro}</p>
      <div className="kit-tabs" role="tablist" aria-label="Your situation">
        {SETUP_PATHS.map((p) => (
          <button key={p} type="button" role="tab" aria-selected={s.path === p} className={s.path === p ? 'on' : ''} onClick={() => update((k) => ({ ...k, path: p }))}>
            {labels[p]}
          </button>
        ))}
      </div>
      <h3>Your system</h3>
      <Segmented label="Your system" value={s.os} options={OPERATING_SYSTEMS.map((o) => [o, OS_LABEL[o]] as const)} onChange={(os) => update((k) => ({ ...k, os }))} />
      <h3>
        Steps · {done}/{steps.length}
      </h3>
      <ol className="kit-steps" role="tabpanel" aria-label={labels[s.path]}>
        {steps.map((st, i) => {
          const key = `${s.path}:${i}`;
          const cmd = commandFor(st, s.os);
          const note = st.note && (!st.note.os || st.note.os === s.os) ? st.note.text : null;
          return (
            <li key={key} className={s.checked[key] ? 'done' : ''}>
              <label className="check">
                <input type="checkbox" checked={!!s.checked[key]} onChange={(e) => update((k) => ({ ...k, checked: { ...k.checked, [key]: e.target.checked } }))} />
                <b>{st.title}</b>
              </label>
              {st.detail && <p className="small">{st.detail}</p>}
              {cmd && <Code text={cmd} label={`${st.title}, ${OS_LABEL[s.os]}`} />}
              {note && <p className="small note">{note}</p>}
              {st.link && (
                <a className="small" href={st.link.url} target="_blank" rel="noreferrer noopener">
                  {st.link.title} ↗
                </a>
              )}
            </li>
          );
        })}
      </ol>
      <h3>The validation cell</h3>
      <Code text={setup.check.code} label="Validation cell, Python" />
      <p className="small">
        <b>Expected:</b> {setup.check.expected}
      </p>
      <p className="small muted">{setup.check.why}</p>
      <p className="small">
        <b>{setup.check.then}</b>
      </p>
      {journal && (
        <button type="button" className="small-primary" onClick={journal.go}>
          Go to the {journal.label}
        </button>
      )}
      <details className="stuck">
        <summary>Stuck? Ask a tutor</summary>
        <p className="small muted">A diagnosis prompt for {OS_LABEL[s.os]}, {s.path === 'fresh' ? 'setting up from scratch' : 'checking the setup you have'}.</p>
        <AssistantPicker value={ai} onChange={setAi} />
        <PromptBox prompt={prompt} assistant={assistantOf(ai)} rows={7} />
      </details>
      <h3>Official guides</h3>
      <ul className="resource-cards">
        {setup.links.map((r) => (
          <ResourceCard key={r.url} r={r} />
        ))}
      </ul>
      <p className="muted small">Nothing here is required or recorded: the kit only helps you produce the output your evidence asks for.</p>
    </>
  );
}
