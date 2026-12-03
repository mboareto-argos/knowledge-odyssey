import { useEffect, useMemo, useRef, useState } from 'react';

import { heroWearing } from '../art/v2/gear';
import { ASSISTANTS, type Assistant, type AssistantId } from '../content/assistants';
import { interiorOf, type Interior as InteriorDef, type InteriorPoint } from '../content/interiors';
import { JOURNEY } from '../content/journey';
import { MASTERY } from '../content/skills';
import { wornGear } from '../domain/items';
import { nodeById } from '../domain/progress';
import { currentStep, englishPrompt, lessonPrompt } from '../domain/prompts';
import { createInteriorView, type InteriorView } from '../engine/interiorView';
import { Activity } from './Panel';
import { Medal } from './SkillTree';
import { useApp } from './store';
import { formatDay, nodePanel, placeSkills, type NodePanel } from './viewModel';

/**
 * Inside a place: the room is the interface. The explorer walks to the
 * furniture and people, and each opens a panel over the side of the room
 * that shows part of the place's own data, or records evidence through the
 * journal like the map's panel does. The map stays mounted underneath, so
 * leaving shows it exactly as it was.
 */
export function Interior() {
  const place = useApp((s) => s.interior);
  if (!place) return null;
  const def = interiorOf(place);
  return def ? <Room key={place} def={def} /> : null;
}

const KIND_ICON: Record<InteriorPoint['kind'], string> = { mentor: '✦', resources: '📚', lesson: '✎', practice: '▦', archive: '🗄', english: '💬' };

function Room({ def }: { def: InteriorDef }) {
  const ledger = useApp((s) => s.ledger);
  const leave = useApp((s) => s.leaveInterior);
  const looks = useApp((s) =>
    Object.values(wornGear(JOURNEY, s.progress, s.equipped))
      .map((i) => i.look)
      .join('+'),
  );
  const stage = useRef<HTMLDivElement>(null);
  const view = useRef<InteriorView | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [near, setNear] = useState<string | null>(null);
  const [greeted, setGreeted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const p = nodePanel(JOURNEY, ledger, def.place);

  // Kept in refs so the canvas, created once, reads the latest state.
  const state = useRef({ open, greeted });
  state.current = { open, greeted };

  const exit = () => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(leave, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260);
  };
  const exitRef = useRef(exit);
  exitRef.current = exit;

  useEffect(() => {
    const v = createInteriorView(stage.current!, def, heroWearing(looks ? looks.split('+') : []), {
      open: () => state.current.open,
      fresh: () => (state.current.greeted ? [] : def.points.filter((q) => q.kind === 'mentor').map((q) => q.id)),
      busy: (e) => {
        const t = e.target as HTMLElement | null;
        if (!t) return false;
        if (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return true;
        return ['Enter', 'Space'].includes(e.code) && ['BUTTON', 'A', 'SUMMARY'].includes(t.tagName);
      },
      onUse: (id) => setOpen(id),
      onNear: setNear,
      onLeave: () => exitRef.current(),
    });
    view.current = v;
    return () => v.destroy();
    // The room is built once per interior; the explorer's gear is updated below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def]);
  useEffect(() => view.current?.setHero(heroWearing(looks ? looks.split('+') : [])), [looks]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (state.current.open) setOpen(null);
      else exitRef.current();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const point = def.points.find((q) => q.id === open) ?? null;
  const go = (id: string) => (open === id ? setOpen(null) : view.current?.go(id));

  return (
    <div className={`interior${leaving ? ' leaving' : ''}${point ? ' has-panel' : ''}`} role="dialog" aria-modal="true" aria-labelledby="interior-title">
      <header className="interior-bar">
        <div>
          <span className="kicker">
            {p.world} · {p.title}
          </span>
          <h2 id="interior-title">{def.name}</h2>
        </div>
        <div className="interior-progress" aria-label={`Progress here: ${p.stateLabel}, ${p.xpEarned} of ${p.xp} XP`}>
          <span className={`kicker state-${p.state}`}>{p.stateLabel}</span>
          <span className="bar" aria-hidden="true">
            <span style={{ width: `${(100 * p.xpEarned) / Math.max(1, p.xp)}%` }} />
          </span>
          <b>
            {p.xpEarned}/{p.xp} XP
          </b>
        </div>
        <button type="button" className="ghost leave" onClick={exit}>
          <span aria-hidden="true">↩</span> <span className="leave-label">Back to the map</span>
        </button>
      </header>

      <div className="interior-stage" ref={stage} />

      <nav className="interior-dock" aria-label="Places in this room">
        {def.points.map((q) => (
          <button key={q.id} type="button" className={`${q.id === open ? 'on' : ''}${q.id === near ? ' near' : ''}`} onClick={() => go(q.id)} aria-pressed={q.id === open} title={q.hint}>
            <span aria-hidden="true">{KIND_ICON[q.kind]}</span>
            <span className="dock-label">{q.label}</span>
          </button>
        ))}
        <span className="interior-help muted small" aria-hidden="true">
          WASD or arrows to walk · E to use · or tap
        </span>
      </nav>

      {point && (
        <aside className="panel interior-panel" aria-labelledby="ipanel-title">
          <button type="button" className="close" onClick={() => setOpen(null)} aria-label="Close">
            ×
          </button>
          <span className="kicker">
            <span aria-hidden="true">{KIND_ICON[point.kind]}</span> {point.label}
          </span>
          <PointPanel def={def} point={point} p={p} greeted={greeted} onGreeted={() => setGreeted(true)} />
        </aside>
      )}
    </div>
  );
}

function PointPanel({ def, point, p, greeted, onGreeted }: { def: InteriorDef; point: InteriorPoint; p: NodePanel; greeted: boolean; onGreeted(): void }) {
  switch (point.kind) {
    case 'mentor':
      return <Mentor def={def} point={point} p={p} greeted={greeted} onGreeted={onGreeted} />;
    case 'resources':
      return <Resources p={p} />;
    case 'lesson':
      return <Lesson place={def.place} p={p} />;
    case 'practice':
      return <Practice p={p} />;
    case 'archive':
      return <Archive place={def.place} p={p} />;
    case 'english':
      return <English place={def.place} p={p} />;
  }
}

function Mentor({ def, point, p, greeted, onGreeted }: { def: InteriorDef; point: InteriorPoint; p: NodePanel; greeted: boolean; onGreeted(): void }) {
  const npc = def.npcs.find((n) => n.id === point.npc);
  const start = useApp((s) => s.startMission);
  const [line, setLine] = useState(0);
  const talking = npc && !greeted;
  return (
    <>
      <h2 id="ipanel-title">{npc?.name ?? point.label}</h2>
      {talking ? (
        <div className="dialogue">
          <p aria-live="polite">“{npc.greeting[line]}”</p>
          <div className="form-row">
            <span className="muted small">
              {line + 1}/{npc.greeting.length}
            </span>
            {line + 1 < npc.greeting.length ? (
              <button type="button" className="small-primary" onClick={() => setLine(line + 1)} autoFocus>
                Next
              </button>
            ) : (
              <button type="button" className="small-primary" onClick={onGreeted} autoFocus>
                What should I study?
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <p className="dialogue-line">“Here is what this place asks of you, and how far you have come.”</p>
          <h3>Objective</h3>
          <p>{p.objective}</p>
          <ul className="tags">
            {p.topics.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <h3>
            Steps · {p.activities.filter((a) => a.done).length}/{p.activities.length} · {p.xpEarned}/{p.xp} XP
          </h3>
          <ol className="steps">
            {p.activities.map((a) => (
              <li key={a.kind} className={a.done ? 'done' : ''}>
                <span className="sr">{a.done ? 'Done: ' : 'To do: '}</span>
                <b>{a.step?.title ?? a.label}</b> <em className="req">{a.required ? 'required' : 'mastery'}</em>
              </li>
            ))}
          </ol>
          <h3>Completion criterion</h3>
          <p>{p.completion}</p>
          <h3>Mastery criterion</h3>
          <p>{p.mastery}</p>
          {p.action.kind === 'start' && (
            <button type="button" className="primary" onClick={() => start(p.id)}>
              Start mission
            </button>
          )}
          <p className="muted small">The exercises are on the Practice Table; a lesson can start at the Study Desk.</p>
        </>
      )}
    </>
  );
}

const RESOURCE_KIND: Record<string, string> = { video: 'Video', book: 'Book', course: 'Course', docs: 'Documentation', paper: 'Paper', code: 'Code', site: 'Website' };

function Resources({ p }: { p: NodePanel }) {
  return (
    <>
      <h2 id="ipanel-title">Study materials</h2>
      <p className="muted small">Free, official sources. They open in a new tab.</p>
      <ul className="resource-cards">
        {p.resources.map((r) => (
          <li key={r.title}>
            <span className="kicker">{r.kind ? RESOURCE_KIND[r.kind] : 'Resource'}</span>
            <b>{r.title}</b>
            {r.note && <p className="small">{r.note}</p>}
            {r.url ? (
              <a className="small-primary" href={r.url} target="_blank" rel="noreferrer noopener">
                Open {new URL(r.url).hostname.replace(/^www\./, '')} ↗
              </a>
            ) : (
              <span className="muted small">Link pending — no official address checked yet.</span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function AssistantPicker({ value, onChange }: { value: AssistantId; onChange(id: AssistantId): void }) {
  return (
    <div className="segmented" role="radiogroup" aria-label="AI assistant">
      {ASSISTANTS.map((a) => (
        <button key={a.id} type="button" role="radio" aria-checked={value === a.id} className={value === a.id ? 'on' : ''} onClick={() => onChange(a.id)}>
          {a.name}
        </button>
      ))}
    </div>
  );
}

/** Copy text: the Clipboard API, or a selected text area where it is unavailable (plain http on a phone). */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = document.createElement('textarea');
    t.value = text;
    t.setAttribute('readonly', '');
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.append(t);
    t.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    t.remove();
    return ok;
  }
}

function PromptBox({ prompt, assistant }: { prompt: string; assistant: Assistant }) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  useEffect(() => setCopied(null), [prompt]);
  return (
    <div className="prompt-box">
      <label className="muted small" htmlFor="prompt-text">
        Prompt for {assistant.name}
      </label>
      <textarea id="prompt-text" readOnly value={prompt} rows={9} onFocus={(e) => e.currentTarget.select()} />
      <div className="form-row">
        <button type="button" className="small-primary" onClick={async () => setCopied((await copyText(prompt)) ? 'yes' : 'no')}>
          Copy prompt
        </button>
        <a className="ghost" href={assistant.url} target="_blank" rel="noreferrer noopener">
          Open {assistant.name} ↗
        </a>
        <span className={`small ${copied === 'yes' ? 'ok' : 'muted'}`} role="status">
          {copied === 'yes' ? 'Copied — paste it in a new chat.' : copied === 'no' ? 'Could not copy: select the text and copy it.' : ''}
        </span>
      </div>
      <p className="muted small">Nothing is sent from here: you paste and send the prompt yourself, signed in to {assistant.name}.</p>
    </div>
  );
}

function Lesson({ place, p }: { place: string; p: NodePanel }) {
  const ledger = useApp((s) => s.ledger);
  const node = nodeById(JOURNEY, place);
  const world = p.world;
  const steps = node.steps.filter((s) => s.activity !== 'englishPractice' && s.activity !== 'bossPassed');
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const [stepId, setStepId] = useState(() => currentStep(node, ledger.records[place]).activity);
  const step = steps.find((s) => s.activity === stepId) ?? steps[0]!;
  const assistant = ASSISTANTS.find((a) => a.id === ai)!;
  const prompt = useMemo(() => lessonPrompt(node, world, step, assistant), [node, world, step, assistant]);
  return (
    <>
      <h2 id="ipanel-title">A lesson with an AI tutor</h2>
      <p className="muted small">The prompt is written from this place and the step you pick. Copy it, open the assistant and paste it.</p>
      <h3>Assistant</h3>
      <AssistantPicker value={ai} onChange={setAi} />
      <h3>
        <label htmlFor="lesson-step">Lesson</label>
      </h3>
      <select id="lesson-step" value={step.activity} onChange={(e) => setStepId(e.target.value as typeof stepId)}>
        {steps.map((s) => (
          <option key={s.activity} value={s.activity}>
            {s.title}
            {ledger.records[place]?.activities[s.activity] ? ' ✓' : ''}
          </option>
        ))}
      </select>
      <h3>What it covers</h3>
      <ul className="tags">
        {node.topics.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <p className="small">{step.task}</p>
      <PromptBox prompt={prompt} assistant={assistant} />
    </>
  );
}

function Practice({ p }: { p: NodePanel }) {
  const [open, setOpen] = useState<string | null>(null);
  const locked = p.state === 'locked';
  const rows = p.activities.filter((a) => a.kind !== 'englishPractice');
  return (
    <>
      <h2 id="ipanel-title">Exercises</h2>
      <p className="muted small">
        <b>Objective:</b> {p.objective}
      </p>
      <ul className="activities">
        {rows.map((a) => (
          <li key={a.kind} className="exercise">
            <ul className="activities">
              <Activity node={p.id} a={a} locked={locked} open={open === a.kind} onOpen={() => setOpen(open === a.kind ? null : a.kind)} onDone={() => setOpen(null)} />
            </ul>
            <p className="small criterion">
              <b>Done when:</b> {a.required ? p.completion : p.mastery}
            </p>
          </li>
        ))}
      </ul>
      <p className="muted small">XP is earned only by recorded evidence, the same as on the map.</p>
    </>
  );
}

function Archive({ place, p }: { place: string; p: NodePanel }) {
  const ledger = useApp((s) => s.ledger);
  const done = p.activities.filter((a) => a.done);
  const skills = placeSkills(JOURNEY, ledger, place);
  return (
    <>
      <h2 id="ipanel-title">Your record here</h2>
      <h3>Evidence · {done.length}</h3>
      {done.length ? (
        <ul className="archive-list">
          {done.map((a) => (
            <li key={a.kind}>
              <b>{a.step?.title ?? a.label}</b> <time dateTime={a.done!.at}>{formatDay(a.done!.at)}</time>
              {a.done!.demo && <span className="demo-tag"> demo</span>}
              <p className="evidence">{a.done!.evidence}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Nothing recorded yet. Evidence you record at the Practice Table or the English Corner is kept here.</p>
      )}
      <h3>Skills taught here</h3>
      <ul className="archive-skills">
        {skills.map((s) => (
          <li key={s.id}>
            <Medal level={s.level} /> <b>{s.name}</b> <span className="small muted">— {s.level ? MASTERY[s.level].name : 'not assessed yet'}</span>
            {s.next && (
              <p className="small">
                Next, {MASTERY[s.next].name}: {s.goal}
              </p>
            )}
          </li>
        ))}
      </ul>
      <p className="muted small">Skill levels are recorded in the Skills tab of the menu. Personal notes beyond evidence are not kept yet.</p>
      {p.attempts.length > 0 && (
        <>
          <h3>History</h3>
          <ol className="history">
            {p.attempts.map((h, i) => (
              <li key={i}>
                <time dateTime={h.at}>{formatDay(h.at)}</time> {h.text}
                {h.xp > 0 && <b> +{h.xp} XP</b>}
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  );
}

function English({ place, p }: { place: string; p: NodePanel }) {
  const node = nodeById(JOURNEY, place);
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const [open, setOpen] = useState(false);
  const row = p.activities.find((a) => a.kind === 'englishPractice');
  const assistant = ASSISTANTS.find((a) => a.id === ai)!;
  const prompt = useMemo(() => englishPrompt(node, p.world), [node, p.world]);
  return (
    <>
      <h2 id="ipanel-title">English practice</h2>
      <p className="small">
        <b>Why:</b> technical English is part of mastering this place. <b>Done when:</b> {p.mastery}
      </p>
      {row ? (
        <ul className="activities">
          <Activity node={p.id} a={row} locked={p.state === 'locked'} open={open} onOpen={() => setOpen(!open)} onDone={() => setOpen(false)} />
        </ul>
      ) : (
        <p className="muted">This place has no English step.</p>
      )}
      <h3>Speaking practice</h3>
      <p className="muted small">An AI speaking coach asks you to explain this place in English and corrects you as you go.</p>
      <AssistantPicker value={ai} onChange={setAi} />
      <PromptBox prompt={prompt} assistant={assistant} />
    </>
  );
}
