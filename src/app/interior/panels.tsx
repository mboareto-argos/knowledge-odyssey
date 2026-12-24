import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import { isEnglish, RUBRIC_LABEL } from '../../content/balance';
import type { Interior as InteriorDef, InteriorPoint } from '../../content/interiors';
import { JOURNEY } from '../../content/journey';
import { MASTERY } from '../../content/skills';
import { studyKit, type StudyKit } from '../../content/studyKits';
import { nodeById } from '../../domain/progress';
import { GUARDIAN_LABEL, guardianReadiness, lessonContext, weakestCriterion } from '../../domain/readiness';
import { currentStep, duelPrompt, englishPrompt, examinerPrompt, ledgerPrompt, lessonPrompt, mockOralPrompt, panelPrompt, partReviewPrompt, vocabularyPrompt } from '../../domain/prompts';
import { Activity } from '../Panel';
import { Medal } from '../SkillTree';
import { useApp } from '../store';
import { formatDay, nodePanel, placeSkills, type NodePanel } from '../viewModel';
import { BlockProof } from './BlockProof';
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
type OralKit = NonNullable<StudyKit['oral']>;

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
          {p.nodeKind === 'boss' && <FaceBoss p={p} />}
          <Warmup place={def.place} s={warmup} update={updateWarmup} />
          <LearningRoute place={def.place} warmup={warmupPassed(studyKit(def.place), warmup)} />
          <GuardianList def={def} onGo={onGo} />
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
  const data = studyKit(p.id)?.datasets;
  return (
    <>
      <h2 id="ipanel-title">Study materials</h2>
      <p className="muted small">Free, official sources. They open in a new tab.</p>
      <ul className="resource-cards">
        {p.resources.map((r) => (
          <ResourceCard key={r.title} r={r} />
        ))}
      </ul>
      {/* A boss shows its datasets with its task, at the practice point (ADR 0022). */}
      {data && p.nodeKind !== 'boss' && <DatasetList data={data} />}
    </>
  );
}

type DatasetsKit = NonNullable<StudyKit['datasets']>;

/** Open datasets: the defaults with their licences and DOIs, and the checklist for your own. */
function DatasetList({ data }: { data: DatasetsKit }) {
  return (
    <>
      <h3>Datasets</h3>
      <p className="small">{data.intro}</p>
      <ul className="resource-cards">
        {data.items.map((d) => (
          <li key={d.doi}>
            <span className="kicker">{d.role}</span>
            <b>{d.name}</b>
            <p className="small">
              {d.rows.toLocaleString('en')} rows × {d.features} features · target: {d.target}
            </p>
            <p className="small muted">
              {d.licence} · DOI {d.doi} · {d.citation}
            </p>
            {d.note && <p className="small">{d.note}</p>}
            <a className="small-primary" href={d.url} target="_blank" rel="noreferrer noopener">
              Open archive.ics.uci.edu ↗
            </a>
          </li>
        ))}
      </ul>
      <h4>Your own dataset, if it meets all of these</h4>
      <ol className="small">
        {data.criteria.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ol>
      <p className="muted small">{data.checked}</p>
    </>
  );
}

/** “Ready for the Guardian?” (or the Titan): where the checks behind each boss criterion stand (ADR 0020). Read only. */
function GuardianList({ def, onGo }: { def: InteriorDef; onGo(id: string): void }) {
  const ledger = useApp((s) => s.ledger);
  const map = studyKit(def.place)?.guardian;
  const list = useMemo(() => (map ? guardianReadiness(JOURNEY, ledger, map) : []), [ledger, map]);
  if (!map) return null;
  // In the boss's own hall (ADR 0022): each criterion leads to the point that prepares it, the weakest first.
  const hall = map.boss === def.place;
  const weakest = hall ? weakestCriterion(list) : null;
  const pointOf = (id: string) => {
    const at = map.criteria.find((c) => c.id === id)?.at;
    return hall && at ? def.points.find((q) => q.id === at) : undefined;
  };
  return (
    <>
      <h3>{map.title}</h3>
      <p className="muted small">{map.intro}</p>
      <ul className="guardian-list">
        {list.map((c) => {
          const q = pointOf(c.id);
          return (
            <li key={c.id}>
              <details open={c.id === weakest}>
                <summary>
                  <b>{c.label}</b> <span className="small muted">— {c.summary}</span>
                  {c.id === weakest && (
                    <>
                      {' '}
                      <span className="check-badge notYet">Weakest: start here</span>
                    </>
                  )}
                </summary>
                <ul>
                  {c.lines.map((x) => (
                    <li key={`${x.node}/${x.check}`} className="small">
                      <span className={`check-badge ${x.state}`}>{GUARDIAN_LABEL[x.state]}</span> {x.label} <span className="muted">· {x.place}</span>
                    </li>
                  ))}
                </ul>
                {q && (
                  <button type="button" className="link small" onClick={() => onGo(q.id)}>
                    <span aria-hidden="true">{KIND_ICON[q.kind]}</span> Prepare it at the {q.label}
                  </button>
                )}
              </details>
            </li>
          );
        })}
      </ul>
      <p className="small note">{map.note}</p>
    </>
  );
}

export function Lesson({ place, p, warmup = false }: { place: string; p: NodePanel; warmup?: boolean }) {
  const ledger = useApp((s) => s.ledger);
  const node = nodeById(JOURNEY, place);
  const world = p.world;
  // A boss has one step, the fight itself: its lesson prepares for it (ADR 0022).
  const steps = node.kind === 'boss' ? node.steps : node.steps.filter((s) => s.activity !== 'englishPractice' && s.activity !== 'bossPassed');
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const [stepId, setStepId] = useState(() => currentStep(node, ledger.records[place]).activity);
  const step = steps.find((s) => s.activity === stepId) ?? steps[0]!;
  const assistant = assistantOf(ai);
  const context = useMemo(
    () =>
      lessonContext(JOURNEY, ledger, studyKit(place), step.activity, {
        warmup,
      }),
    [ledger, place, step.activity, warmup],
  );
  const kit = studyKit(place);
  const prompt = useMemo(() => lessonPrompt(node, world, step, assistant, context, kit?.tutor), [node, world, step, assistant, context, kit]);
  // A project in parts: a review of one part against its check, whatever lesson is picked (ADR 0020).
  const parted = (node.checks ?? []).filter((c) => c.part);
  const [partId, setPartId] = useState<string | null>(null);
  const part = parted.find((c) => c.id === partId) ?? parted[0];
  const review = useMemo(() => (part ? partReviewPrompt(node, part, kit?.tutor) : null), [node, part, kit]);
  // A boss's lesson point also holds its examiner and a flawed evaluation to critique (ADR 0022).
  const boss = node.kind === 'boss';
  const examiner = useMemo(() => (boss ? examinerPrompt(node, kit?.tutor, kit?.examiner?.defend) : null), [boss, node, kit]);
  const comparison = kit?.examiner?.critique === 'comparison';
  const critique = useMemo(() => (boss ? (comparison ? duelPrompt() : ledgerPrompt()) : null), [boss, comparison]);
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
      {examiner && (
        <>
          <h3>Face the examiner</h3>
          <p className="muted small">{kit?.examiner?.hint ?? 'For the justify criterion: describe your project and defend each choice, with a number for each.'}</p>
          <PromptBox prompt={examiner} assistant={assistant} rows={6} title={<>Examiner prompt for {assistant.name}</>} />
        </>
      )}
      {critique && (
        <>
          <h3>{comparison ? 'Design a fair comparison' : 'Critique an evaluation'}</h3>
          <p className="muted small">For the analyse criterion: {comparison ? 'you design a duel of two variants, and the tutor looks for what it does not control.' : 'the tutor writes a report with hidden flaws, and you find them.'}</p>
          <PromptBox prompt={critique} assistant={assistant} rows={6} title={<>Critique prompt for {assistant.name}</>} />
        </>
      )}
      {review && part && (
        <>
          <h3>
            <label htmlFor="review-part">Review my part</label>
          </h3>
          <p className="muted small">Paste one part of your project and the tutor reviews it against the check’s Meets and Strong.</p>
          <select id="review-part" value={part.id} onChange={(e) => setPartId(e.target.value)}>
            {parted.map((c) => (
              <option key={c.id} value={c.id}>
                {c.part}
              </option>
            ))}
          </select>
          <PromptBox prompt={review} assistant={assistant} rows={6} title={<>Review prompt for {assistant.name}</>} />
        </>
      )}
    </>
  );
}

/**
 * The fight, from inside the boss's room (ADR 0022): the same boss fight as on
 * the map, over the room. The rubric records the evidence, not this panel.
 */
function FaceBoss({ p }: { p: NodePanel }) {
  const openBoss = useApp((s) => s.openBossFight);
  return (
    <>
      <button type="button" className="primary" disabled={!p.action.enabled} onClick={() => openBoss(p.id)}>
        {p.action.kind === 'review' ? 'See the fight' : p.attempts.length ? p.action.label : `Face ${(p.bossName ?? 'the boss').replace(/^The /, 'the ')}`}
      </button>
      {p.attempts.length > 0 && <p className="muted small">Last fight: {p.attempts.at(-1)!.text}</p>}
    </>
  );
}

export function Practice({ p }: { p: NodePanel }) {
  const [open, setOpen] = useState<string | null>(null);
  const locked = p.state === 'locked';
  const rows = p.activities.filter((a) => !isEnglish(a.kind));
  const data = studyKit(p.id)?.datasets;
  const proof = studyKit(p.id)?.proof;
  if (p.nodeKind === 'boss') {
    const step = rows[0]?.step;
    return (
      <>
        <h2 id="ipanel-title">The trial</h2>
        <p className="muted small">
          <b>Objective:</b> {p.objective}
        </p>
        {step && (
          <>
            <h3>{step.title}</h3>
            <p className="small">{step.task}</p>
          </>
        )}
        <p className="small criterion">
          <b>Done when:</b> {p.completion}
        </p>
        {data?.protocol && (
          <>
            <h3>On a dataset you have not seen</h3>
            <ol className="small">
              {data.protocol.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
          </>
        )}
        {data && <DatasetList data={data} />}
        {proof && <BlockProof proof={proof} />}
        <FaceBoss p={p} />
        <p className="muted small">The fight records your evidence, one criterion at a time; nothing is recorded here.</p>
      </>
    );
  }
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
      <Fights place={place} />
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
  const row = p.activities.find((a) => isEnglish(a.kind));
  const assistant = assistantOf(ai);
  const context = useMemo(() => lessonContext(JOURNEY, ledger, studyKit(place), row?.kind ?? 'englishPractice', { warmup }), [ledger, place, row?.kind, warmup]);
  const prompt = useMemo(() => englishPrompt(node, p.world, context), [node, p.world, context]);
  const quiz = useMemo(() => (vocabulary ? vocabularyPrompt(vocabulary.terms.map((t) => t.term)) : null), [vocabulary]);
  const panel = useMemo(() => (row?.kind === 'englishPresentation' ? panelPrompt(node, p.world) : null), [row?.kind, node, p.world]);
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
      {panel && (
        <>
          <h3>Face the panel</h3>
          <p className="muted small">Present to an AI panel, then answer its two hard questions without notes.</p>
          <PromptBox prompt={panel} assistant={assistant} rows={6} title={<>Panel prompt for {assistant.name}</>} />
        </>
      )}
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

/** A boss's fights, criterion by criterion (ADR 0022): what each fight said, the latest first. */
function Fights({ place }: { place: string }) {
  const ledger = useApp((s) => s.ledger);
  const node = nodeById(JOURNEY, place);
  const attempts = ledger.records[place]?.attempts ?? [];
  if (node.kind !== 'boss' || !node.rubric) return null;
  const short: Record<string, string> = {
    notYet: 'Not yet',
    meets: 'Meets',
    strong: 'Strong',
  };
  return (
    <>
      <h3>Fights · {attempts.length}</h3>
      {attempts.length ? (
        <div className="table-scroll">
          <table className="loop-table fights">
            <thead>
              <tr>
                <th scope="col">Fight</th>
                {node.rubric.map((c) => (
                  <th key={c.id} scope="col">
                    {c.label.split(' ')[0]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...attempts].reverse().map((a, i) => (
                <tr key={a.at + i}>
                  <th scope="row">
                    {formatDay(a.at)} · {a.passed ? (a.mastered ? 'Mastered' : 'Defeated') : 'Not yet'}
                    {a.demo && <span className="demo-tag"> demo</span>}
                  </th>
                  {node.rubric!.map((c) => {
                    const lv = a.scores[c.id] ?? 'notYet';
                    return (
                      <td key={c.id} className={lv === 'notYet' ? 'bad' : 'ok'} title={RUBRIC_LABEL[lv]}>
                        {short[lv]}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">No fight yet. Every fight is kept here, won or not.</p>
      )}
    </>
  );
}

/**
 * A boss's English point (ADR 0022): the explain criterion's oral, block by
 * block, with a mock oral for each. The fight records it; nothing is
 * recorded here.
 */
export function OralPrep({ place, oral }: { place: string; oral: OralKit }) {
  const node = nodeById(JOURNEY, place);
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const [blockId, setBlockId] = useState(oral.blocks[0]!.id);
  const block = oral.blocks.find((b) => b.id === blockId) ?? oral.blocks[0]!;
  const assistant = assistantOf(ai);
  const prompt = useMemo(() => mockOralPrompt(node, block, oral.minutes, oral.whole), [node, block, oral.minutes, oral.whole]);
  const explain = node.rubric?.find((c) => c.id === 'explain');
  return (
    <>
      <h2 id="ipanel-title">The oral</h2>
      {explain && (
        <p className="small">
          <b>{explain.label}:</b> {explain.description}
        </p>
      )}
      <p className="muted small">{oral.intro}</p>
      <h3>
        {oral.blocks.length} blocks · {oral.minutes} minutes
      </h3>
      <ol className="steps">
        {oral.blocks.map((b) => (
          <li key={b.id}>
            <b>{b.title}</b>
            <p className="small">“{b.oneLine}”</p>
            <ul className="small">
              {b.covers.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <h3>
        <label htmlFor="oral-block">Mock oral</label>
      </h3>
      <p className="muted small">Explain one block aloud; the examiner asks three follow-up questions and corrects your English.</p>
      <select id="oral-block" value={block.id} onChange={(e) => setBlockId(e.target.value)}>
        {oral.blocks.map((b) => (
          <option key={b.id} value={b.id}>
            {b.title}
          </option>
        ))}
      </select>
      <AssistantPicker value={ai} onChange={setAi} />
      <PromptBox prompt={prompt} assistant={assistant} rows={7} />
      <p className="muted small">The fight records your evidence under {explain?.label ?? 'explain'}; nothing is recorded here.</p>
    </>
  );
}
