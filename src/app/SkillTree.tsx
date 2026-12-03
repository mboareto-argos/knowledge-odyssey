import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';

import { EVIDENCE_MIN_CHARS } from '../content/balance';
import { JOURNEY } from '../content/journey';
import { MASTERY, SKILL_LEVELS, type SkillLevel } from '../content/skills';
import { levelRank } from '../domain/skills';
import { hasGlyph } from '../art/v2/ui';
import { Glyph, ItemIcon } from './PixelArt';
import { layoutSkills, type GraphNode } from './skillGraph';
import { useApp } from './store';
import { skillStatusLine, skillTree, STATE_LABEL, type SkillView } from './viewModel';

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** A small pixel medal: empty, bronze, silver or gold. */
export function Medal({ level, size = 'small' }: { level: SkillLevel | null; size?: 'small' | 'large' }) {
  return <i className={`medal ${level ?? 'none'} ${size}`} aria-hidden="true" />;
}

/**
 * The skill tree tab of the player menu: an alternative view of the journey by
 * skill. Each skill's mastery (Bronze, Silver, Gold) is recorded here with its
 * own evidence — it is never granted by completing places.
 */
export function SkillsTab({ selected, onSelect, onShow }: { selected: string | null; onSelect(id: string | null): void; onShow(place: string, world: string): void }) {
  const ledger = useApp((s) => s.ledger);
  const tree = useMemo(() => skillTree(JOURNEY, ledger), [ledger]);
  const skill = tree.groups.flatMap((g) => g.skills).find((s) => s.id === selected) ?? null;

  return (
    <div className={`tab-panel split ${skill ? 'has-detail' : ''}`}>
      <div className="tab-bar">
        <ul className="group-key" aria-label="Skill groups">
          {tree.groups.map((g) => (
            <li key={g.id} title={g.summary}>
              {hasGlyph(g.id) && <Glyph name={g.id} scale={2} />} {g.name}
            </li>
          ))}
        </ul>
        <dl className="skill-totals" aria-label="Skills by mastery">
          {SKILL_LEVELS.map((l) => (
            <div key={l}>
              <dt>
                <Medal level={l} /> {MASTERY[l].name}
              </dt>
              <dd>
                {tree.reached[l]}/{tree.total}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="split-body skills-split">
        <SkillGraphView skills={tree.groups.flatMap((g) => g.skills)} selected={selected} onSelect={onSelect} />

        {skill ? (
          <SkillDetail key={skill.id} skill={skill} onBack={() => onSelect(null)} onShow={onShow} />
        ) : (
          <aside className="skill-detail split-detail empty">
            <p className="muted">Choose a skill to see what each level asks for and to record your mastery.</p>
            <ul className="level-key">
              {SKILL_LEVELS.map((l) => (
                <li key={l}>
                  <Medal level={l} size="large" /> <b>{MASTERY[l].name}</b> — {MASTERY[l].meaning}
                </li>
              ))}
            </ul>
            <p className="small muted">Some gear is earned with Silver mastery — see the Inventory.</p>
          </aside>
        )}
      </div>
    </div>
  );
}

const SLOT_W = 100;
const TIER_H = 120;
const NODE = 52;
const TOP = 18;
/** Where a node's box starts, and its centre, in the graph's pixels. */
const box = (n: GraphNode) => ({ x: n.slot * SLOT_W + (SLOT_W - NODE) / 2, y: TOP + n.tier * TIER_H, cx: n.slot * SLOT_W + SLOT_W / 2 });

/**
 * The skill tree drawn as a graph from the skills' dependencies: a tier per
 * depth, connectors that light up once the skill built on has Bronze, and a
 * node per skill with its group's glyph and a ring in its medal's colour.
 * Arrow keys move between nodes; the mouse can drag the graph to pan it.
 */
function SkillGraphView({ skills, selected, onSelect }: { skills: readonly SkillView[]; selected: string | null; onSelect(id: string): void }) {
  const graph = useMemo(() => layoutSkills(JOURNEY.skills), []);
  const byId = useMemo(() => new Map(skills.map((s) => [s.id, s])), [skills]);
  const at = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph]);
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const width = graph.slots * SLOT_W;
  const height = TOP * 2 + (graph.tiers - 1) * TIER_H + NODE + 40;

  // Keep the chosen skill in view (on open, and when coming back from its detail).
  useEffect(() => {
    const id = selected ?? skills.find((s) => !s.level && s.next && !s.gate)?.id;
    if (id) scroller.current?.querySelector<HTMLElement>(`[data-skill="${id}"]`)?.scrollIntoView({ block: 'center', inline: 'center' });
  }, [selected, skills]);

  const route = (from: GraphNode, to: GraphNode) => {
    const a = box(from);
    const b = box(to);
    const startY = a.y + NODE + 4;
    // The free row under a tier's names, where connectors turn.
    const gapBelow = (tier: number) => TOP + tier * TIER_H + NODE + 52;
    const endY = b.y - 4;
    if (to.tier === from.tier + 1) {
      const mid = gapBelow(from.tier);
      return `M${a.cx} ${startY}V${mid}H${b.cx}V${endY}`;
    }
    // Skipping tiers: run down the channel between slots so no node is crossed.
    const channel = from.slot <= to.slot ? to.slot * SLOT_W : (to.slot + 1) * SLOT_W;
    return `M${a.cx} ${startY}V${gapBelow(from.tier)}H${channel}V${gapBelow(to.tier - 1)}H${b.cx}V${endY}`;
  };
  const lit = (from: string) => !!byId.get(from)?.level;
  const edges = graph.edges.map((e) => ({ ...e, d: route(at.get(e.from)!, at.get(e.to)!), on: lit(e.from) }));

  const onKey = (e: ReactKeyboardEvent) => {
    const id = (document.activeElement as HTMLElement | null)?.dataset.skill;
    const me = id ? at.get(id) : undefined;
    if (!me) return;
    let next: GraphNode | undefined;
    const nearest = (list: GraphNode[]) => list.sort((p, q) => Math.abs(p.slot - me.slot) - Math.abs(q.slot - me.slot))[0];
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      next = nearest(graph.nodes.filter((n) => n.tier === me.tier && (n.slot - me.slot) * dir > 0));
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      for (let t = me.tier + dir; t >= 0 && t < graph.tiers && !next; t += dir) next = nearest(graph.nodes.filter((n) => n.tier === t));
    } else return;
    e.preventDefault();
    if (next) {
      const el = scroller.current?.querySelector<HTMLElement>(`[data-skill="${next.id}"]`);
      el?.focus();
      el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };
  // Drag to pan with a mouse (touch scrolls natively).
  const onDown = (e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = scroller.current!;
    drag.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, moved: false };
  };
  const onMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    if (!d.moved) scroller.current!.setPointerCapture(e.pointerId);
    d.moved = true;
    scroller.current!.scrollLeft = d.left - dx;
    scroller.current!.scrollTop = d.top - dy;
  };
  const onUp = (e: ReactPointerEvent) => {
    if (drag.current?.moved) scroller.current!.releasePointerCapture(e.pointerId);
    // A drag is not a click on the node it ends over.
    setTimeout(() => (drag.current = null));
  };

  return (
    <nav
      ref={scroller}
      className="skill-graph split-list"
      aria-label="Skill tree"
      onKeyDown={onKey}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onClickCapture={(e) => {
        if (drag.current?.moved) e.stopPropagation();
      }}
    >
      <div className="graph-canvas" style={{ width, height }}>
        <svg width={width} height={height} shapeRendering="crispEdges" aria-hidden="true" className="graph-lines">
          {edges.map((e) => (
            <path key={`u-${e.from}-${e.to}`} d={e.d} className="edge-under" />
          ))}
          {edges
            .filter((e) => !e.on)
            .map((e) => (
              <path key={`d-${e.from}-${e.to}`} d={e.d} className="edge off" />
            ))}
          {edges
            .filter((e) => e.on)
            .map((e) => (
              <path key={`l-${e.from}-${e.to}`} d={e.d} className="edge on" />
            ))}
        </svg>
        <ul>
          {graph.nodes.map((n) => {
            const s = byId.get(n.id)!;
            const b = box(n);
            // A skill that can be started now (one already started shows its medal instead).
            const ready = !s.level && !!s.next && !s.gate;
            return (
              <li key={n.id} style={{ left: b.x, top: b.y }}>
                <button
                  type="button"
                  data-skill={n.id}
                  className={`skill-node ring-${s.level ?? 'none'} ${!s.level && s.gate ? 'closed' : ''} ${ready ? 'ready' : ''} ${n.id === selected ? 'active' : ''}`}
                  onClick={() => onSelect(n.id)}
                  aria-current={n.id === selected ? 'true' : undefined}
                  aria-label={`${s.name}: ${skillStatusLine(s)}`}
                  title={`${s.name} — ${skillStatusLine(s)}`}
                >
                  {hasGlyph(s.group) && <Glyph name={s.group} scale={3} />}
                  {s.level && <Medal level={s.level} />}
                  <span className="node-name">{s.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

function SkillDetail({ skill, onBack, onShow }: { skill: SkillView; onBack(): void; onShow(place: string, world: string): void }) {
  const group = JOURNEY.groups.find((g) => g.id === skill.group)!;
  // Gear this skill's mastery earns.
  const rewards = JOURNEY.items.flatMap((i) => (i.source.type === 'mastery' && i.source.skill === skill.id ? [{ id: i.id, name: i.name, look: i.look, purpose: i.purpose, level: i.source.level }] : []));
  return (
    <article className="skill-detail split-detail" aria-labelledby="skill-title">
      <button type="button" className="ghost back" onClick={onBack}>
        ← All skills
      </button>
      <span className="kicker">{group.name}</span>
      <h2 id="skill-title">
        <Medal level={skill.level} size="large" /> {skill.name}
      </h2>
      <p>{skill.summary}</p>
      <p className="small">{skill.level ? `${MASTERY[skill.level].name}: ${MASTERY[skill.level].meaning}` : 'No mastery recorded yet.'}</p>

      <h3>Taught at</h3>
      <ul className="skill-places">
        {skill.places.map((p) => (
          <li key={p.id}>
            <span>
              {p.title} <span className={`small state-${p.state}`}>· {STATE_LABEL[p.state]}</span>
            </span>
            <button type="button" className="ghost" onClick={() => onShow(p.id, p.world)} disabled={p.state === 'locked'} title={p.state === 'locked' ? 'This place is still locked' : undefined}>
              Show on map
            </button>
          </li>
        ))}
      </ul>

      {skill.builds.length > 0 && (
        <>
          <h3>Builds on</h3>
          <ul className="tags">
            {skill.builds.map((b) => (
              <li key={b.id}>
                <Medal level={b.level} /> {b.name}
              </li>
            ))}
          </ul>
        </>
      )}

      {rewards.length > 0 && (
        <>
          <h3>Rewards</h3>
          <ul className="gear-needs">
            {rewards.map((r) => (
              <li key={r.id} className={levelRank(skill.level) >= levelRank(r.level) ? 'done' : 'missing'}>
                <ItemIcon look={r.look} held={levelRank(skill.level) >= levelRank(r.level)} scale={2} />
                <span>
                  <b>{r.name}</b> <span className="small muted">— at {MASTERY[r.level].name}. {r.purpose}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {SKILL_LEVELS.map((l) => (
        <LevelBlock key={l} skill={skill} level={l} />
      ))}
    </article>
  );
}

function LevelBlock({ skill, level }: { skill: SkillView; level: SkillLevel }) {
  const m = MASTERY[level];
  const done = skill.assessments.find((a) => a.level === level);
  const isNext = skill.next === level;
  return (
    <section className={`level-block ${done ? 'done' : isNext ? 'next' : 'later'}`} aria-labelledby={`lvl-${level}`}>
      <h3 id={`lvl-${level}`}>
        <Medal level={done ? level : null} /> {m.name} <span className="muted small">— {m.meaning}</span>
      </h3>
      <p className="level-goal">{skill.levels[level]}</p>
      {done ? (
        <>
          <p className="small ok">
            Recorded on <time dateTime={done.at}>{DATE.format(new Date(done.at))}</time>
            {done.demo && <span className="demo-tag"> · demo data</span>}
          </p>
          <dl className="facts">
            {m.criteria.map((c) => (
              <Fragment key={c.id}>
                <dt>{c.label}</dt>
                <dd className="evidence">{done.evidence[c.id]}</dd>
              </Fragment>
            ))}
          </dl>
        </>
      ) : isNext ? (
        skill.gate ? (
          <p className="hint-line">{skill.gate}</p>
        ) : (
          <AssessForm skill={skill.id} level={level} />
        )
      ) : (
        <p className="muted small">Needs {MASTERY[SKILL_LEVELS[SKILL_LEVELS.indexOf(level) - 1]!].name} first.</p>
      )}
    </section>
  );
}

function AssessForm({ skill, level }: { skill: string; level: SkillLevel }) {
  const assess = useApp((s) => s.assessSkill);
  const criteria = MASTERY[level].criteria;
  const [text, setText] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const left = (id: string) => Math.max(0, EVIDENCE_MIN_CHARS - (text[id] ?? '').trim().length);
  const ready = criteria.every((c) => left(c.id) === 0);
  return (
    <form
      className="evidence-form"
      onSubmit={(e) => {
        e.preventDefault();
        setError(assess(skill, level, text));
      }}
    >
      {criteria.map((c, i) => {
        const id = `ev-${skill}-${c.id}`;
        return (
          <div key={c.id} className="criterion">
            <label htmlFor={id}>
              <b>{c.label}.</b> {c.prompt}
            </label>
            <textarea id={id} rows={3} value={text[c.id] ?? ''} onChange={(e) => setText({ ...text, [c.id]: e.target.value })} aria-describedby={`${id}-count`} autoFocus={i === 0} />
            <span id={`${id}-count`} className={left(c.id) ? 'muted small' : 'small ok'}>
              {left(c.id) ? `${left(c.id)} more characters` : 'Ready'}
            </span>
          </div>
        );
      })}
      <div className="form-row">
        <span className="small muted">Mastery earns no XP — it shows what you can do.</span>
        <button type="submit" className="small-primary" disabled={!ready}>
          Record {MASTERY[level].name}
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
