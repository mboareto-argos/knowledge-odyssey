import { Fragment, useMemo, useState } from 'react';

import { EVIDENCE_MIN_CHARS } from '../content/balance';
import { JOURNEY } from '../content/journey';
import { MASTERY, SKILL_LEVELS, type SkillLevel } from '../content/skills';
import { levelRank } from '../domain/skills';
import { ItemIcon } from './PixelArt';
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
        <p className="small muted">Mastery is recorded with its own evidence. Completing places never grants it, and it earns no XP.</p>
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
      <div className="split-body">
        <nav className="skill-tree split-list" aria-label="Skills by group">
          {tree.groups.map((g) => (
            <section key={g.id} className="skill-group" aria-labelledby={`group-${g.id}`}>
              <h3 id={`group-${g.id}`}>{g.name}</h3>
              <p className="small muted">{g.summary}</p>
              <ul>
                {g.skills.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className={`skill-row ${s.id === selected ? 'active' : ''} ${!s.level && s.gate ? 'closed' : ''}`}
                      onClick={() => onSelect(s.id)}
                      aria-current={s.id === selected ? 'true' : undefined}
                    >
                      <Medal level={s.level} />
                      <span className="skill-name">{s.name}</span>
                      <span className="skill-line">{skillStatusLine(s)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>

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
