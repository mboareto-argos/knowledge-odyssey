import { JOURNEY } from '../content/journey';
import { useApp } from './store';
import { panelFor, type NodePanel, type WorldPanel } from './viewModel';

/** Detail panel for the selected world (overworld) or place (region). Read-only in Etapa 3. */
export function Panel() {
  const progress = useApp((s) => s.progress);
  const selected = useApp((s) => s.selected);
  const select = useApp((s) => s.select);
  const panel = panelFor(JOURNEY, progress, selected);
  if (!panel) return null;
  return (
    <aside className="panel" aria-labelledby="panel-title">
      <button type="button" className="close" onClick={() => select(null)} aria-label="Close panel">
        ×
      </button>
      {panel.kind === 'world' ? <World p={panel} /> : <Node p={panel} />}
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
  const action = p.state === 'inProgress' ? 'Continue mission' : 'Start mission';
  return (
    <>
      <span className={`kicker state-${p.state}`}>
        {p.kindLabel} · {p.stateLabel}
      </span>
      <h2 id="panel-title">{p.title}</h2>
      {p.bossName && <p className="boss">{p.bossName}</p>}
      <p className="world">{p.world}</p>
      <p>{p.summary}</p>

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

      <h3>Prerequisites</h3>
      {p.prerequisites.length ? (
        <ul className="prereqs">
          {p.prerequisites.map((r) => (
            <li key={r.title} className={r.done ? 'done' : 'missing'}>
              <span className="sr">{r.done ? 'Done: ' : 'Missing: '}</span>
              {r.title}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">None — this is where the world begins.</p>
      )}

      <h3>XP available · {p.xp}</h3>
      <ul className="xp">
        {p.activities.map((a) => (
          <li key={a.label}>
            {a.label} <b>+{a.xp}</b>
          </li>
        ))}
      </ul>
      <p className="muted">XP is earned only by recorded evidence of each activity, not by opening a lesson.</p>

      <h3>Completion criterion</h3>
      <p>{p.completion}</p>

      <h3>Attempt history</h3>
      <p className="muted">No attempts yet.</p>

      <button type="button" className="primary" disabled title="Missions are playable in the next build">
        {p.state === 'locked' ? 'Locked' : action}
      </button>
      {p.state !== 'locked' && <p className="muted small">Missions become playable in the next build.</p>}
    </>
  );
}
