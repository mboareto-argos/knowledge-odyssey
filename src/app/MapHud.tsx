import { useEffect, useMemo } from 'react';

import { JOURNEY } from '../content/journey';
import { ItemIcon, Glyph } from './PixelArt';
import { MenuButton } from './PlayerMenu';
import { MuteButton } from './SoundControls';
import { useApp } from './store';
import { hud, inventory, quickItems } from './viewModel';

/** The button that hides or shows the top bar (map-only view). */
export function MapOnlyButton() {
  const mapOnly = useApp((s) => s.mapOnly);
  const setMapOnly = useApp((s) => s.setMapOnly);
  return (
    <button type="button" className="hud-btn" onClick={() => setMapOnly(!mapOnly)} aria-pressed={mapOnly} title={mapOnly ? 'Show the top bar (H)' : 'Hide the top bar, map only (H)'}>
      <Glyph name="eye" scale={2} />
      {mapOnly ? 'Show bar' : 'Map only'}
    </button>
  );
}

/**
 * The HUD drawn over the map in map-only view: a compact status plate, a way
 * back to the overworld, the menu, and a hotbar to use items without opening
 * the menu (number keys 1–9).
 */
export function MapHud() {
  const ledger = useApp((s) => s.ledger);
  const name = useApp((s) => s.name);
  const equipped = useApp((s) => s.equipped);
  const view = useApp((s) => s.view);
  const back = useApp((s) => s.backToOverworld);
  const useItem = useApp((s) => s.useItem);
  const h = hud(JOURNEY, ledger, name);
  const items = useMemo(() => quickItems(JOURNEY, inventory(JOURNEY, ledger, equipped), ledger.progress), [ledger, equipped]);
  const world = JOURNEY.worlds.find((w) => w.id === view);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || busy(e)) return;
      const it = items.find((i) => i.key === e.key);
      if (it?.usable) {
        e.preventDefault();
        useItem(it.id);
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [items, useItem]);

  return (
    <div className="map-hud">
      <div className="hud-plate" aria-label="Explorer status">
        <span className="plate-name">{h.name}</span>
        <span className="plate-lvl">
          Lv {h.level} · {h.title}
        </span>
        <span className="bar xp" role="progressbar" aria-label="Progress to the next level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(h.levelProgress * 100)}>
          <span style={{ width: `${Math.round(h.levelProgress * 100)}%` }} />
        </span>
        {world ? (
          <button type="button" className="plate-back" onClick={back} title="Back to the overworld">
            ◂ {String(world.n).padStart(2, '0')} {world.name}
          </button>
        ) : (
          <span className="plate-where">Overworld</span>
        )}
      </div>
      <div className="hud-corner">
        <MenuButton />
        <MapOnlyButton />
        <MuteButton />
      </div>
      <nav className="hotbar" aria-label="Items">
        {items.length ? (
          items.map((i) => (
            <button
              key={i.id}
              type="button"
              className="hot-slot"
              disabled={!i.usable}
              onClick={() => useItem(i.id)}
              title={i.usable ? `Use ${i.name}${i.key ? ` (${i.key})` : ''}` : `${i.name} — its map is not open yet`}
              aria-label={`Use ${i.name}`}
            >
              <ItemIcon look={i.look} scale={3} />
              {i.key && <kbd>{i.key}</kbd>}
            </button>
          ))
        ) : (
          <span className="hot-empty">Items you earn appear here</span>
        )}
      </nav>
    </div>
  );
}

/** Typing in a field, or a dialog over the map: shortcuts wait. */
function busy(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return true;
  const s = useApp.getState();
  return s.opening !== null || s.tour !== null || s.overlays.length > 0 || s.bossFight !== null || s.interior !== null;
}

/** H toggles the map-only view (wired once, by the app). */
export function useMapOnlyKey() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || busy(e) || e.key.toLowerCase() !== 'h') return;
      const s = useApp.getState();
      s.setMapOnly(!s.mapOnly);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
}
