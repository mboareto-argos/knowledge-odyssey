import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';

import { heroWearing, itemIcon } from '../art/v2/gear';
import { prepareLiveView } from '../art/v2/preview/live';
import { interiorOf } from '../content/interiors';
import { JOURNEY } from '../content/journey';
import { wornGear } from '../domain/items';
import { canVisit, nodeStates, worldUnlocked, type Progress } from '../domain/progress';
import { NO_INSETS, panelSide, type Insets } from '../engine/focus';
import { CELEBRATE_MS } from '../engine/hero';
import { createMapView, type MapController } from '../engine/mapView';
import { effects } from '../audio/effects';
import { floorOf } from './gameSound';
import { createSceneCache } from './sceneCache';
import { useApp } from './store';
import { heroStop } from './viewModel';

const scenes = createSceneCache(JOURNEY);
const idle = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 2000 }) : setTimeout(f, 300));

/**
 * Build, while the browser is idle, the scenes the learner will most likely
 * need next: from the overworld, the world the explorer stands at; inside a
 * world, how it will look once each place in progress is completed (completing
 * a place unlocks others, which changes the scene). Then finishing a mission or
 * entering a world does not stall on a ~100 ms build.
 */
function prepareNext(view: string, progress: Progress) {
  const next: Progress[] = [];
  if (view === 'overworld') next.push(progress);
  else
    for (const [id, s] of Object.entries(progress.nodes))
      if (s === 'inProgress' && id.startsWith(`${view}-`)) next.push({ ...progress, nodes: { ...progress.nodes, [id]: 'completed' } });
  const target = view === 'overworld' ? heroStop(JOURNEY, progress, 'overworld') : view;
  if (!target || target === 'overworld') return;
  for (const p of next.slice(0, 2)) if (!scenes.has(target, p)) idle(() => prepareLiveView(scenes.sceneFor(target, p).scene));
}

/** Where a place of the map on screen stands now, in page coordinates; for the tour (ADR 0030). Null while no map is mounted. */
export const mapPoint: { current: ((id: string) => { x: number; y: number } | null) | null; focus: ((id: string) => void) | null } = { current: null, focus: null };

/** Hosts the canvas map and keeps it in step with the store. */
export function MapHost() {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<MapController | null>(null);
  const shown = useRef<{ view: string; stop: string; key: string; done: readonly string[]; epoch: number } | null>(null);
  const sequence = useRef(0);
  /** World the explorer last stood at on the overworld. */
  const worldStop = useRef<string | null>(null);
  /** The newest open world when the overworld was last shown, to walk the road when another opens. */
  const newestWorld = useRef<string | null>(null);
  const view = useApp((s) => s.view);
  const real = useApp((s) => s.progress);
  const reveals = useApp((s) => s.reveals);
  /** The next item reveal that can play: one on this map, else one that may travel to its (open) map. */
  const reveal = useMemo(
    () => reveals.find((r) => r.view === view) ?? reveals.find((r) => r.travel && (r.view === 'overworld' || worldUnlocked(JOURNEY, real, r.view))) ?? null,
    [reveals, view, real],
  );
  /** While a reveal plays here, the map shows the progress from before the item, so its target still looks locked. */
  const progress = reveal && reveal.view === view ? reveal.before : real;
  const playing = useRef<number | null>(null);
  const selected = useApp((s) => s.selected);
  /** The selected place once its panel may open (not while the explorer is still walking to it). */
  const ready = useApp((s) => (s.selected && s.selected !== s.arriving ? s.selected : null));
  const covered = useApp((s) => s.opening !== null || s.bossFight !== null || s.interior !== null || s.overlays.length > 0);
  /** The gear the explorer wears, as art keys ("+"-joined so the selector stays stable). */
  const looks = useApp((s) =>
    Object.values(wornGear(JOURNEY, s.progress, s.equipped))
      .map((i) => i.look)
      .join('+'),
  );

  useEffect(() => {
    const { select, openWorld, backToOverworld, openBossFight, stand, setArriving } = useApp.getState();
    map.current = createMapView(host.current!, {
      canWalk: (id) => canVisit(JOURNEY, useApp.getState().progress, id),
      onWalk: (id) => {
        const v = useApp.getState().view;
        stand(v, id);
        setArriving(id);
        if (shown.current?.view === v) shown.current = { ...shown.current, stop: id };
        if (v === 'overworld') worldStop.current = id;
      },
      onSelect: select,
      onActivate: (id) => {
        if (JOURNEY.worlds.some((w) => w.id === id)) return openWorld(id);
        select(id);
        const n = JOURNEY.nodes.find((x) => x.id === id);
        // A boss with a room is chosen like any place: its panel offers the fight or the room (ADR 0022).
        if (n?.kind === 'boss' && !interiorOf(id)) openBossFight(id);
      },
      onArrive: (id) => {
        if (useApp.getState().arriving === id) {
          setArriving(null);
          effects.play('arrive');
        }
      },
      onStep: () => effects.step(floorOf(null)),
      onBack: backToOverworld,
    });
    mapPoint.current = (id) => {
      const p = map.current?.screenPoint(id);
      const box = host.current?.getBoundingClientRect();
      return p && box ? { x: box.left + p.x, y: box.top + p.y } : null;
    };
    mapPoint.focus = (id) => map.current?.focus(id);
    return () => {
      map.current?.destroy();
      map.current = null;
      shown.current = null;
      mapPoint.current = null;
      mapPoint.focus = null;
    };
  }, []);

  // Rebuild only when what the map draws changes (the states of this map's places).
  const key = useMemo(() => {
    const states = nodeStates(JOURNEY, progress);
    return view === 'overworld'
      ? JOURNEY.worlds.map((w) => (worldUnlocked(JOURNEY, progress, w.id) ? 1 : 0)).join('')
      : Object.entries(states).filter(([id]) => id.startsWith(`${view}-`)).map(([, s]) => s).join(',');
  }, [view, progress]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const prev = shown.current;
    if (prev && prev.view === view && prev.key === key) return;
    const { scene, states } = scenes.sceneFor(view, progress);
    const { selected: sel, standing, epoch, stand } = useApp.getState();
    // Where progress puts the explorer, unless the learner walked it somewhere still open.
    const home = heroStop(JOURNEY, progress, view);
    const chosen = standing[view];
    const stop = chosen && canVisit(JOURNEY, progress, chosen) ? chosen : home;
    const done = completedIn(view, progress);
    // One place completed here since the last frame (not a demo, import or reset): celebrate it.
    const fresh = prev && prev.view === view && prev.epoch === epoch ? done.filter((id) => !prev.done.includes(id)) : [];
    const finished = fresh.length === 1 ? node(fresh[0]!) : undefined;
    const seq = ++sequence.current;
    m.show(scene, finished ? prev!.stop : view === 'overworld' && newestWorld.current && newestWorld.current !== home ? (worldStop.current ?? stop) : stop, sel);
    m.setStates(states);
    prepareNext(view, progress);
    if (finished) {
      // Walk to the place (if the explorer is elsewhere), celebrate on the spot, then walk on (a boss ends the world).
      stand(view, null);
      const boss = finished.kind === 'boss';
      void m.walkTo(finished.id, boss ? 'victory' : 'celebrate').then(() => {
        if (boss) return;
        window.setTimeout(() => sequence.current === seq && void m.walkTo(home, 'idle'), CELEBRATE_MS);
      });
      shown.current = { view, stop: boss ? finished.id : home, key, done, epoch };
      return;
    }
    let at = stop;
    if (view === 'overworld') {
      if (newestWorld.current && newestWorld.current !== home) {
        // A new world opened since the explorer was last here: walk the road to it.
        stand(view, null);
        void m.walkTo(home, 'celebrate');
        at = home;
      }
      worldStop.current = at;
      newestWorld.current = home;
    } else if (!worldStop.current) {
      worldStop.current = heroStop(JOURNEY, progress, 'overworld');
      newestWorld.current = worldStop.current;
    }
    shown.current = { view, stop: at, key, done, epoch };
  }, [view, progress, key]);

  useEffect(() => map.current?.select(selected, false), [selected]);

  // Once a place's panel may open: open it on the side away from the place, then zoom in on it in the area left free.
  useLayoutEffect(() => {
    const m = map.current;
    const box = host.current;
    if (!m || !box) return;
    const selected = ready;
    if (!selected) {
      m.setCovered(NO_INSETS);
      return;
    }
    const narrow = () => matchMedia('(max-width: 720px)').matches;
    const pt = m.screenPoint(selected);
    if (pt) useApp.getState().setPanelSide(panelSide(pt, { width: box.clientWidth, height: box.clientHeight }, narrow()));
    const measure = (focus: boolean) => {
      m.setCovered(coveredBy(document.querySelector<HTMLElement>('.panel'), box.getBoundingClientRect()));
      if (focus) m.focus(selected);
    };
    // Measure once the panel has laid out; again whenever the screen turns or resizes (without moving the panel).
    const raf = requestAnimationFrame(() => measure(true));
    const resize = () => measure(false);
    addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', resize);
    };
  }, [ready]);

  useEffect(() => map.current?.setPaused(covered), [covered]);

  // Play the next item reveal once the map is in view: travel to its map first if needed.
  useEffect(() => {
    const m = map.current;
    if (!m || !reveal || covered) return;
    if (reveal.view !== view) {
      const s = useApp.getState();
      if (reveal.view === 'overworld') s.backToOverworld();
      else s.openWorld(reveal.view);
      return;
    }
    if (playing.current === reveal.id) return;
    playing.current = reveal.id;
    const item = JOURNEY.items.find((i) => i.id === reveal.item);
    // A beat for the map to settle (scene shown, explorer placed) before the item comes out.
    let fired = false;
    const timer = window.setTimeout(() => {
      fired = true;
      const finish = () => useApp.getState().finishReveal(reveal.id);
      if (!item) return finish();
      effects.play('reveal');
      void m.reveal({ icon: itemIcon(item.look), to: reveal.target, tone: item.kind }).then(finish);
    }, 450);
    return () => {
      // Not started yet: let it start again when the map is back. Once started, it plays to the end.
      if (fired) return;
      window.clearTimeout(timer);
      if (playing.current === reveal.id) playing.current = null;
    };
  }, [reveal, covered, view]);
  useEffect(() => map.current?.setHero(heroWearing(looks ? looks.split('+') : [])), [looks]);

  return (
    <div className="map" ref={host}>
      <div className="map-controls" role="toolbar" aria-label="Map controls">
        <button type="button" onClick={() => map.current?.zoom(1)} aria-label="Zoom in">+</button>
        <button type="button" onClick={() => map.current?.zoom(-1)} aria-label="Zoom out">−</button>
        <button type="button" onClick={() => map.current?.recentre()} aria-label="Centre on the explorer">◎</button>
      </div>
    </div>
  );
}

/** Places on this map that are completed or mastered. */
function completedIn(view: string, progress: Progress): string[] {
  if (view === 'overworld') return [];
  return Object.entries(progress.nodes)
    .filter(([id, st]) => id.startsWith(`${view}-`) && (st === 'completed' || st === 'mastered'))
    .map(([id]) => id);
}

/**
 * How far the panel reaches into the map from each edge, in CSS px. Read from
 * its layout box, not its painted one, so the slide-in animation does not count.
 */
function coveredBy(panel: HTMLElement | null, map: DOMRect): Insets {
  if (!panel) return NO_INSETS;
  const l = panel.offsetLeft;
  const t = panel.offsetTop;
  const r = l + panel.offsetWidth;
  const b = t + panel.offsetHeight;
  const side = useApp.getState().panelSide;
  const pos = (n: number) => Math.max(0, Math.round(n));
  return {
    left: side === 'left' ? pos(r - map.left) : 0,
    right: side === 'right' ? pos(map.right - l) : 0,
    top: side === 'top' ? pos(b - map.top) : 0,
    bottom: side === 'bottom' ? pos(map.bottom - t) : 0,
  };
}

function node(id: string) {
  return JOURNEY.nodes.find((n) => n.id === id);
}
