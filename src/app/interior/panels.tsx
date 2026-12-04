import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { Interior as InteriorDef, InteriorPoint } from '../../content/interiors';
import { JOURNEY } from '../../content/journey';
import { MASTERY } from '../../content/skills';
import { studyKit, type StudyKit } from '../../content/studyKits';
import { nodeById } from '../../domain/progress';
import { lessonContext } from '../../domain/readiness';
import { currentStep, englishPrompt, lessonPrompt, vocabularyPrompt } from '../../domain/prompts';
import { Activity } from '../Panel';
import { Medal } from '../SkillTree';
import { useApp } from '../store';
import { formatDay, nodePanel, placeSkills, type NodePanel } from '../viewModel';
import { Checks, MarkedChecks } from './Checks';
import { LearningRoute, StepAdvice, Warmup, warmupPassed } from './Route';
import { AssistantPicker, assistantOf, PromptBox, ResourceCard } from './shared';
import type { Update, Visit } from './visit';
import { WordCards } from './WordCards';

/**
 * The panels every interior shares, each reading part of the place's own
 * data: the mentor, materials, a lesson prompt, the exercises, the record
 * and English practice. Evidence is recorded through the journal, as on the
 * map; nothing else here is kept.
 */

type Vocabulary = NonNullable<StudyKit['vocabulary']>;

export const KIND_ICON: Record<InteriorPoint['kind'], string> = { mentor: '✦', resources: '📚', lesson: '✎', practice: '▦', archive: '🗄', english: '💬', kit: '🎒', explorable: '🧭' };

export interface MentorProps {
  def: InteriorDef;
  point: InteriorPoint;
  p: NodePanel;
  greeted: boolean;
  onGreeted(): void;
  /** Points opened during this visit. */
  visited: ReadonlySet<string>;
  /** Walk to a point and open it. */
  onGo(id: string): void;
  warmup: Visit['warmup'];
  updateWarmup: Update<'warmup'>;
}

export function Mentor({ def, point, p, greeted, onGreeted, visited, onGo, warmup, updateWarmup }: MentorProps) {
  const npc = def.npcs.find((n) => n.id === point.npc);
  const labelOf = (kind: InteriorPoint['kind']) => def.points.find((q) => q.kind === kind)?.label;
  const practice = labelOf('practice');
  const lesson = labelOf('lesson');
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
          <Warmup place={def.place} s={warmup} update={updateWarmup} />
          <LearningRoute place={def.place} warmup={warmupPassed(studyKit(def.place), warmup)} />
          {def.route && def.route.length > 0 && (
            <>
              <h3>Suggested route</h3>
              <p className="muted small">An order that works well. Nothing is locked: go anywhere first.</p>
              <ol className="route">
                {def.route.map((id) => {
                  const q = def.points.find((x) => x.id === id)!;
                  const seen = visited.has(id);
                  return (
                    <li key={id} className={seen ? 'done' : ''}>
                      <button type="button" className="link" onClick={() => onGo(id)}>
                        <span aria-hidden="true">{KIND_ICON[q.kind]}</span> {q.label}
                      </button>
                      {seen && <span className="muted small"> · visited</span>}
                    </li>
                  );
                })}
              </ol>
            </>
          )}
          {practice && lesson && (
            <p className="muted small">
              The exercises are at the {practice}; a lesson can start at the {lesson}.
            </p>
          )}
        </>
      )}
    </>
  );
}

export function Resources({ p }: { p: NodePanel }) {
  return (
    <>
      <h2 id="ipanel-title">Study materials</h2>
      <p className="muted small">Free, official sources. They open in a new tab.</p>
      <ul className="resource-cards">
        {p.resources.map((r) => (
          <ResourceCard key={r.title} r={r} />
        ))}
      </ul>
    </>
  );
}

export function Lesson({ place, p, warmup = false }: { place: string; p: NodePanel; warmup?: boolean }) {
  const ledger = useApp((s) => s.ledger);
  const node = nodeById(JOURNEY, place);
  const world = p.world;
  const steps = node.steps.filter((s) => s.activity !== 'englishPractice' && s.activity !== 'bossPassed');
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const [stepId, setStepId] = useState(() => currentStep(node, ledger.records[place]).activity);
  const step = steps.find((s) => s.activity === stepId) ?? steps[0]!;
  const assistant = assistantOf(ai);
  const context = useMemo(() => lessonContext(JOURNEY, ledger, studyKit(place), step.activity, { warmup }), [ledger, place, step.activity, warmup]);
  const prompt = useMemo(() => lessonPrompt(node, world, step, assistant, context), [node, world, step, assistant, context]);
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
      {context && <p className="small note">Adapted to what earlier places tell: what you have shown, where to take more care, and what to skim or take further.</p>}
      <PromptBox prompt={prompt} assistant={assistant} />
    </>
  );
}

export function Practice({ p }: { p: NodePanel }) {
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
            <StepAdvice place={p.id} activity={a.kind} />
            <Checks node={p.id} activity={a.kind} />
          </li>
        ))}
      </ul>
      <p className="muted small">XP is earned only by recorded evidence, the same as on the map.</p>
    </>
  );
}

export function Archive({ def, p }: { def: InteriorDef; p: NodePanel }) {
  const place = def.place;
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
        <p className="muted">Nothing recorded yet. Evidence you record {recordedAt(def)} is kept here.</p>
      )}
      <MarkedChecks node={place} />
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
      <Trail place={place} />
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

export function English({ place, p, vocabulary, cards, updateCards, warmup = false }: { place: string; p: NodePanel; vocabulary?: Vocabulary; cards: Visit['cards']; updateCards: Update<'cards'>; warmup?: boolean }) {
  const ledger = useApp((s) => s.ledger);
  const node = nodeById(JOURNEY, place);
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const [open, setOpen] = useState(false);
  const row = p.activities.find((a) => a.kind === 'englishPractice');
  const assistant = assistantOf(ai);
  const context = useMemo(() => lessonContext(JOURNEY, ledger, studyKit(place), 'englishPractice', { warmup }), [ledger, place, warmup]);
  const prompt = useMemo(() => englishPrompt(node, p.world, context), [node, p.world, context]);
  const quiz = useMemo(() => (vocabulary ? vocabularyPrompt(vocabulary.terms.map((t) => t.term)) : null), [vocabulary]);
  return (
    <>
      <h2 id="ipanel-title">English practice</h2>
      <p className="small">
        <b>Why:</b> technical English is part of mastering this place. <b>Done when:</b> {p.mastery}
      </p>
      {row ? (
        <>
          <ul className="activities">
            <Activity node={p.id} a={row} locked={p.state === 'locked'} open={open} onOpen={() => setOpen(!open)} onDone={() => setOpen(false)} />
          </ul>
          <StepAdvice place={p.id} activity={row.kind} />
          <Checks node={p.id} activity={row.kind} />
        </>
      ) : (
        <p className="muted">This place has no English step.</p>
      )}
      {vocabulary && <WordCards vocabulary={vocabulary} s={cards} update={updateCards} />}
      <h3>Speaking practice</h3>
      <p className="muted small">An AI speaking coach asks you to explain this place in English and corrects you as you go.</p>
      <AssistantPicker value={ai} onChange={setAi} />
      <PromptBox prompt={prompt} assistant={assistant} />
      {quiz && (
        <>
          <h3>Quiz me on these terms</h3>
          <p className="muted small">The coach asks you to define each word card term and use it in a sentence, then corrects you.</p>
          <PromptBox prompt={quiz} assistant={assistant} rows={6} title={<>Vocabulary quiz for {assistant.name}</>} />
        </>
      )}
    </>
  );
}

/** Where evidence is recorded in this room, by the names of its own points. */
function recordedAt(def: InteriorDef): string {
  const names = (['practice', 'english'] as const).map((k) => def.points.find((q) => q.kind === k)?.label).filter(Boolean);
  return names.length ? `at the ${names.join(' or the ')}` : 'here';
}

/** The places this one opens: those whose prerequisites include it, with their state and what they still need. */
function Trail({ place }: { place: string }) {
  const ledger = useApp((s) => s.ledger);
  const next = JOURNEY.nodes.filter((n) => n.requires.includes(place)).map((n) => nodePanel(JOURNEY, ledger, n.id));
  if (!next.length) return null;
  return (
    <>
      <h3>Where the trail leads</h3>
      <ul className="trail">
        {next.map((n) => {
          const missing = [...n.prerequisites.filter((q) => !q.done).map((q) => q.title), ...n.gear.filter((g) => !g.held).map((g) => g.name)];
          return (
            <li key={n.id}>
              <b>{n.title}</b> <span className={`kicker state-${n.state}`}>{n.stateLabel}</span>
              {n.state === 'locked' && missing.length > 0 && <p className="small muted">Still needs: {missing.join(', ')}.</p>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
