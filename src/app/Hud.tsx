import { useState } from 'react';

import { JOURNEY } from '../content/journey';
import { PLAYER_DEFAULTS } from '../content/player';
import { worldUnlocked } from '../domain/progress';
import { MapOnlyButton } from './MapHud';
import { MenuButton } from './PlayerMenu';
import { SaveMenu } from './SaveMenu';
import { MuteButton } from './SoundControls';
import { useApp } from './store';
import { hud } from './viewModel';

/** Top bar: who, how far, where. */
export function Hud() {
  const ledger = useApp((s) => s.ledger);
  const name = useApp((s) => s.name);
  const rename = useApp((s) => s.rename);
  const openWorld = useApp((s) => s.openWorld);
  const select = useApp((s) => s.select);
  const h = hud(JOURNEY, ledger, name);
  /** Go to the next boss's world and select it. */
  const showBoss = (id: string) => {
    const world = id.split('-')[0]!;
    if (useApp.getState().view !== world) openWorld(world);
    select(id);
  };
  const [editing, setEditing] = useState(false);
  const pct = Math.round((h.completed / h.total) * 100);

  return (
    <header className="hud">
      <div className="brand">
        <span className="kicker">The Knowledge Odyssey</span>
        {editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              rename(String(new FormData(e.currentTarget).get('name') ?? ''));
              setEditing(false);
            }}
          >
            <input
              name="name"
              className="name-input"
              defaultValue={name}
              maxLength={PLAYER_DEFAULTS.maxNameLength}
              aria-label="Character name"
              autoFocus
              onBlur={(e) => {
                rename(e.currentTarget.value);
                setEditing(false);
              }}
              onKeyDown={(e) => e.key === 'Escape' && setEditing(false)}
            />
          </form>
        ) : (
          <button type="button" className="name" onClick={() => setEditing(true)} title="Rename your character">
            {h.name}
          </button>
        )}
      </div>
      <dl className="stats">
        <div className="lvl">
          <dt>Level {h.level}</dt>
          <dd>{h.title}</dd>
        </div>
        <div className="xpbox">
          <dt>XP{h.demo && <span className="demo-tag"> · demo data</span>}</dt>
          <dd>
            <span
              className="bar xp"
              role="progressbar"
              aria-label="Progress to the next level"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(h.levelProgress * 100)}
            >
              <span style={{ width: `${Math.round(h.levelProgress * 100)}%` }} />
            </span>
            <span key={h.xp} className="xp-num">
              {h.xp}
              {h.xpNext !== null && <small>/{h.xpNext}</small>}
            </span>
          </dd>
        </div>
        <div className="journey">
          <dt>Journey</dt>
          <dd>
            <span className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={h.total} aria-valuenow={h.completed} aria-label="Places completed">
              <span style={{ width: `${pct}%` }} />
            </span>
            {h.completed}/{h.total}
          </dd>
        </div>
        {h.boss && (
          <div className="next-boss">
            <dt>Next boss</dt>
            <dd>
              <button type="button" onClick={() => showBoss(h.boss!.id)} title={`${h.boss.done} of ${h.boss.needed} required places done`}>
                {h.boss.name} · {h.boss.open ? 'ready' : `${h.boss.done}/${h.boss.needed}`}
              </button>
            </dd>
          </div>
        )}
        <div className="where">
          <dt>{h.worldTitle}</dt>
          <dd title="Current mission">{h.mission}</dd>
        </div>
      </dl>
      <div className="hud-actions">
        <MenuButton />
        <SaveMenu />
        <MapOnlyButton />
        <MuteButton />
      </div>
    </header>
  );
}

/** Region selection: the overworld plus one chip per world (locked ones say why). */
export function WorldStrip() {
  const view = useApp((s) => s.view);
  const progress = useApp((s) => s.progress);
  const openWorld = useApp((s) => s.openWorld);
  const back = useApp((s) => s.backToOverworld);
  return (
    <nav className="worlds" aria-label="Worlds">
      <button type="button" className={view === 'overworld' ? 'active' : ''} aria-current={view === 'overworld' ? 'page' : undefined} onClick={back}>
        Overworld
      </button>
      {JOURNEY.worlds.map((w) => {
        const open = worldUnlocked(JOURNEY, progress, w.id);
        return (
          <button
            key={w.id}
            type="button"
            className={`${view === w.id ? 'active' : ''} ${open ? '' : 'locked'}`}
            aria-current={view === w.id ? 'page' : undefined}
            aria-disabled={!open}
            title={open ? w.name : `${w.name} — locked`}
            onClick={() => open && openWorld(w.id)}
          >
            <span aria-hidden="true">{String(w.n).padStart(2, '0')}</span>
            {!open && <i className="lock" aria-hidden="true" />}
            <span className="sr">{open ? `World ${w.n}: ${w.name}` : `World ${w.n}: ${w.name}, locked`}</span>
          </button>
        );
      })}
    </nav>
  );
}
