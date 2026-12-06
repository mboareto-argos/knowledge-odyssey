import { useEffect, useId, useState } from 'react';

import { EVIDENCE_MIN_CHARS } from '../content/balance';
import { JOURNEY } from '../content/journey';
import { evidenceParts, joinParts, partsOf, partsTemplate } from '../domain/evidence';
import { nodeById } from '../domain/progress';
import { loadRoom } from './interior/RoomHost';
import { CopyButton } from './interior/shared';
import { ItemIcon } from './PixelArt';
import { useApp } from './store';
import { formatDay, panelFor, type ActivityRow, type NodePanel, type WorldPanel } from './viewModel';

/** Detail panel for the selected world (overworld) or place (region). */
export function Panel() {
  const ledger = useApp((s) => s.ledger);
  const selected = useApp((s) => s.selected);
  const select = useApp((s) => s.select);
  const side = useApp((s) => s.panelSide);
  // While the explorer walks to the place, its panel waits, so the walk can be watched.
  const arriving = useApp((s) => s.arriving);
  // Inside an interior, the room's own panels take over; this one is back on leaving.
  const inside = useApp((s) => s.interior !== null);
  const panel = panelFor(JOURNEY, ledger, selected === arriving ? null : selected);
  if (!panel || inside) return null;
  return (
    // Keyed by side, so it slides in again from the new side when it moves.
    <aside key={side} className={`panel side-${side}`} aria-labelledby="panel-title">
      <button type="button" className="close" onClick={() => select(null)} aria-label="Close panel">
        ×
      </button>
      {panel.kind === 'world' ? <World p={panel} /> : <Node key={panel.id} p={panel} />}
    </aside>
  );
}

function World({ p }: { p: WorldPanel }) {
  const openWorld = useApp((s) => s.openWorld);
  return (
    <>
      <span className="kicker">{p.cleared ? 'Cleared' : p.unlocked ? 'Open' : 'Locked'}</span>
      <h2 id="panel-title">{p.title}</h2>
      <p>{p.theme}</p>
      <dl className="facts">
        <dt>Places completed</dt>
        <dd>
          {p.done}/{p.total}
        </dd>
        <dt>Boss</dt>
        <dd className="boss">{p.bossName}</dd>
      </dl>
      {p.unlockHint && <p className="hint-line">{p.unlockHint}</p>}
      <button type="button" className="primary" disabled={!p.unlocked} onClick={() => openWorld(p.id)}>
        {p.unlocked ? 'Enter world' : 'Locked'}
      </button>
    </>
  );
}

function Node({ p }: { p: NodePanel }) {
  const start = useApp((s) => s.startMission);
  const openBoss = useApp((s) => s.openBossFight);
  const enter = useApp((s) => s.enterInterior);
  const [open, setOpen] = useState<string | null>(null);
  const locked = p.state === 'locked';
  const missing = p.prerequisites.filter((r) => !r.done).length;
  // A room that can be entered from here: fetch its code now, so the door opens at once (ADR 0024).
  const canEnter = !!p.interior && !locked;
  useEffect(() => {
    if (canEnter) loadRoom().catch(() => {}); // a failure here is shown, and retried, on entering
  }, [canEnter]);

  const act = () => {
    if (p.action.kind === 'start') start(p.id);
    else if (p.action.kind === 'continue') setOpen(p.activities.find((a) => !a.done)?.kind ?? null);
    else if (p.action.kind === 'boss' || p.action.kind === 'review') openBoss(p.id);
  };

  return (
    <>
      <span className={`kicker state-${p.state}`}>
        {p.kindLabel} · {p.stateLabel}
      </span>
      <h2 id="panel-title">{p.title}</h2>
      {p.bossName && p.bossName !== p.title && <p className="boss">{p.bossName}</p>}
      <p className="world">{p.world}</p>
      <p>{p.summary}</p>
      <p className="objective">
        <b>Objective:</b> {p.objective} <span className="muted small">· about {p.weeks} {p.weeks === 1 ? 'week' : 'weeks'}</span>
      </p>

      {p.action.kind !== 'none' && (
        <button type="button" className="primary" disabled={!p.action.enabled} onClick={act}>
          {p.action.label}
        </button>
      )}
      {p.interior && (
        <button type="button" className="enter-interior" disabled={locked} onClick={() => enter(p.id)}>
          <span aria-hidden="true">⌂</span> {locked ? `${p.interior.name} · locked` : `Enter ${p.interior.name}`}
        </button>
      )}

      <h3>Objectives</h3>
      <ul>
        {p.objectives.map((o) => (
          <li key={o}>{o}</li>
        ))}
      </ul>

      <h3>Related content</h3>
      <ul className="tags">
        {p.topics.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>

      <h3>Prerequisites{p.prerequisites.length > 0 && ` · ${p.prerequisites.length - missing}/${p.prerequisites.length}`}</h3>
      {p.prerequisites.length ? (
        <>
          <ul className="prereqs">
            {p.prerequisites.map((r) => (
              <li key={r.title} className={r.done ? 'done' : 'missing'}>
                <span className="sr">{r.done ? 'Done: ' : 'Missing: '}</span>
                {r.title}
              </li>
            ))}
          </ul>
          {locked && missing > 0 && <p className="hint-line">{missing === 1 ? 'One place left to unlock this.' : `${missing} places left to unlock this.`}</p>}
        </>
      ) : (
        <p className="muted">None — this is where the world begins.</p>
      )}

      {p.gear.length > 0 && (
        <>
          <h3>Gear needed</h3>
          <ul className="gear-needs">
            {p.gear.map((g) => (
              <li key={g.id} className={g.held ? 'done' : 'missing'}>
                <ItemIcon look={g.look} held={g.held} scale={2} />
                <span>
                  <b>{g.name}</b> {g.held ? <span className="small ok">· in your pack</span> : <span className="small muted">— {g.how}</span>}
                </span>
              </li>
            ))}
          </ul>
          {locked && missing === 0 && <p className="hint-line">This is an optional place: earn the gear above to enter. The main path never needs it.</p>}
        </>
      )}

      <h3>
        {p.nodeKind === 'boss' ? 'Reward' : 'Steps and evidence'} · {p.xpEarned}/{p.xp} XP
      </h3>
      {p.nodeKind === 'boss' ? (
        <p>+{p.xp} XP when every criterion of the assessment meets the bar. XP alone never defeats a boss.</p>
      ) : (
        <ul className="activities">
          {p.activities.map((a) => (
            <Activity key={a.kind} node={p.id} a={a} locked={locked} open={open === a.kind} onOpen={() => setOpen(open === a.kind ? null : a.kind)} onDone={() => setOpen(null)} />
          ))}
        </ul>
      )}
      <p className="muted small">XP is earned only by recorded evidence of each activity, never by opening a lesson.</p>

      <h3>Completion criterion</h3>
      <p>{p.completion}</p>

      <h3>Mastery criterion</h3>
      <p>{p.mastery}</p>

      {p.resources.length > 0 && (
        <>
          <h3>Resources</h3>
          <ul className="resources">
            {p.resources.map((r) => (
              <li key={r.title}>
                {r.url ? (
                  <a href={r.url} target="_blank" rel="noreferrer noopener">
                    {r.title}
                  </a>
                ) : (
                  r.title
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <h3>Attempt history</h3>
      {p.attempts.length ? (
        <ol className="history">
          {p.attempts.map((h, i) => (
            <li key={i}>
              <time dateTime={h.at}>{formatDay(h.at)}</time> {h.text}
              {h.xp > 0 && <b> +{h.xp} XP</b>}
              {h.demo && <span className="demo-tag"> demo</span>}
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted">No attempts yet.</p>
      )}
    </>
  );
}

/** One activity of a place, with its step and the form to record evidence. Also used inside interiors. */
export function Activity(props: { node: string; a: ActivityRow; locked: boolean; open: boolean; onOpen(): void; onDone(): void }) {
  const { node, a, locked, open } = props;
  const record = useApp((s) => s.recordActivity);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  const short = text.trim().length < EVIDENCE_MIN_CHARS;
  const parts = partsOf(nodeById(JOURNEY, node), a.kind);
  const split = a.done && parts.length ? evidenceParts(a.done.evidence, parts) : null;

  return (
    <li className={`activity ${a.done ? 'done' : ''}`}>
      <div className="activity-head">
        <span>
          {a.step ? a.step.title : a.label} <em className="req">{a.required ? 'required' : 'mastery'}</em>
        </span>
        <b>+{a.xp}</b>
      </div>
      {a.step && !a.done && (
        <p className="step-task">
          <span className="muted small">{a.label} — </span>
          {a.step.task}
        </p>
      )}
      {a.done && split ? (
        <div className="evidence">
          <time dateTime={a.done.at}>{formatDay(a.done.at)}</time>
          {a.done.demo && <span className="demo-tag"> demo</span>}
          <dl className="evidence-parts">
            {parts.map((p) => (
              <div key={p}>
                <dt>{p}</dt>
                <dd>{split[p] || <span className="muted">Missing.</span>}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : a.done ? (
        <p className="evidence">
          <time dateTime={a.done.at}>{formatDay(a.done.at)}</time> — {a.done.evidence}
          {a.done.demo && <span className="demo-tag"> demo</span>}
        </p>
      ) : locked ? null : open && parts.length ? (
        <PartsForm node={node} a={a} parts={parts} onCancel={props.onOpen} onDone={props.onDone} />
      ) : open ? (
        <form
          className="evidence-form"
          onSubmit={(e) => {
            e.preventDefault();
            const err = record(node, a.kind, text);
            setError(err);
            if (!err) {
              setText('');
              props.onDone();
            }
          }}
        >
          <label htmlFor={id}>{a.prompt}</label>
          <textarea id={id} value={text} onChange={(e) => setText(e.target.value)} rows={4} autoFocus aria-describedby={`${id}-count`} />
          <div className="form-row">
            <span id={`${id}-count`} className={short ? 'muted small' : 'small ok'}>
              {short ? `${EVIDENCE_MIN_CHARS - text.trim().length} more characters` : 'Ready to record'}
            </span>
            <button type="button" className="ghost" onClick={props.onOpen}>
              Cancel
            </button>
            <button type="submit" className="small-primary" disabled={short}>
              Record +{a.xp} XP
            </button>
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </form>
      ) : (
        <button type="button" className="ghost record" onClick={props.onOpen}>
          Record evidence
        </button>
      )}
    </li>
  );
}

/**
 * The evidence form of an activity recorded in parts (ADR 0020): one field
 * per part, at least EVIDENCE_MIN_CHARS each, recorded as one text under the
 * parts' fixed headers. The template copies the same headers for a README.
 */
function PartsForm({ node, a, parts, onCancel, onDone }: { node: string; a: ActivityRow; parts: readonly string[]; onCancel(): void; onDone(): void }) {
  const record = useApp((s) => s.recordActivity);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  const left = parts.filter((p) => (texts[p] ?? '').trim().length < EVIDENCE_MIN_CHARS);
  return (
    <form
      className="evidence-form"
      onSubmit={(e) => {
        e.preventDefault();
        const err = record(node, a.kind, joinParts(parts, texts));
        setError(err);
        if (!err) {
          setTexts({});
          onDone();
        }
      }}
    >
      <p className="small">{a.prompt} Fill in every part: each check below reads its own.</p>
      <div className="form-row">
        <span className="muted small">The same headers, for your README:</span>
        <CopyButton text={partsTemplate(parts)} label="Copy template" />
      </div>
      {parts.map((p, i) => {
        const n = (texts[p] ?? '').trim().length;
        return (
          <div key={p} className="evidence-part">
            <label htmlFor={`${id}-${i}`}>{p}</label>
            <textarea id={`${id}-${i}`} value={texts[p] ?? ''} onChange={(e) => setTexts({ ...texts, [p]: e.target.value })} rows={3} autoFocus={i === 0} aria-describedby={`${id}-${i}-count`} />
            <span id={`${id}-${i}-count`} className={n < EVIDENCE_MIN_CHARS ? 'muted small' : 'small ok'}>
              {n < EVIDENCE_MIN_CHARS ? `${EVIDENCE_MIN_CHARS - n} more characters` : 'Ready'}
            </span>
          </div>
        );
      })}
      <div className="form-row">
        <span className={left.length ? 'muted small' : 'small ok'}>{left.length ? `${left.length} of ${parts.length} parts still short` : 'Ready to record'}</span>
        <button type="button" className="ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="small-primary" disabled={left.length > 0}>
          Record +{a.xp} XP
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
