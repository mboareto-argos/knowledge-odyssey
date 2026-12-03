import { useEffect, useMemo, useRef } from 'react';

import { heroWearing, itemIcon } from '../art/v2/gear';
import { prepareLiveView } from '../art/v2/preview/live';
import { JOURNEY } from '../content/journey';
import { wornGear } from '../domain/items';
import { nodeStates, worldUnlocked, type Progress } from '../domain/progress';
import { CELEBRATE_MS } from '../engine/hero';
import { createMapView, type MapController } from '../engine/mapView';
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

/** Hosts the canvas map and keeps it in step with the store. */
export function MapHost() {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<MapController | null>(null);
  const shown = useRef<{ view: string; stop: string; key: string } | null>(null);
  const sequence = useRef(0);
  /** World the explorer last stood at on the overworld, to walk the road when it changes. */
  const worldStop = useRef<string | null>(null);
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
  const covered = useApp((s) => s.bossFight !== null || s.overlays.length > 0);
  /** The gear the explorer wears, as art keys ("+"-joined so the selector stays stable). */
  const looks = useApp((s) =>
    Object.values(wornGear(JOURNEY, s.progress, s.equipped))
      .map((i) => i.look)
      .join('+'),
  );

  useEffect(() => {
    const { select, openWorld, backToOverworld, openBossFight } = useApp.getState();
    map.current = createMapView(host.current!, {
      onSelect: select,
      onActivate: (id) => {
        if (JOURNEY.worlds.some((w) => w.id === id)) return openWorld(id);
        select(id);
        const n = JOURNEY.nodes.find((x) => x.id === id);
        if (n?.kind === 'boss') openBossFight(id);
      },
      onBack: backToOverworld,
    });
    return () => {
      map.current?.destroy();
      map.current = null;
      shown.current = null;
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
    const stop = heroStop(JOURNEY, progress, view);
    const prev = shown.current;
    if (prev && prev.view === view && prev.key === key) return;
    const { scene, states } = scenes.sceneFor(view, progress);
    const sel = useApp.getState().selected;
    const finished = prev && prev.view === view && prev.stop !== stop ? node(prev.stop) : undefined;
    const seq = ++sequence.current;
    if (finished && ['completed', 'mastered'].includes(progress.nodes[finished.id] ?? '')) {
      // A mission was completed here: celebrate on the spot, then walk on (a boss ends the world).
      m.show(scene, finished.id, sel);
      m.setStates(states);
      prepareNext(view, progress);
      const boss = finished.kind === 'boss';
      void m.walkTo(finished.id, boss ? 'victory' : 'celebrate').then(() => {
        if (boss) return;
        window.setTimeout(() => sequence.current === seq && void m.walkTo(stop, 'idle'), CELEBRATE_MS);
      });
      shown.current = { view, stop: boss ? finished.id : stop, key };
      return;
    }
    if (view === 'overworld' && worldStop.current && worldStop.current !== stop) {
      // A new world opened since the explorer was last here: walk the road to it.
      m.show(scene, worldStop.current, sel);
      void m.walkTo(stop, 'celebrate');
    } else m.show(scene, stop, sel);
    m.setStates(states);
    prepareNext(view, progress);
    if (view === 'overworld') worldStop.current = stop;
    else if (!worldStop.current) worldStop.current = heroStop(JOURNEY, progress, 'overworld');
    shown.current = { view, stop, key };
  }, [view, progress, key]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    m.select(selected, false);
    // The detail panel covers part of the map: a side panel on wide screens, a bottom sheet on narrow ones.
    const cover = () => {
      const panel = document.querySelector('.panel')?.getBoundingClientRect();
      const narrow = matchMedia('(max-width: 720px)').matches;
      m.setCovered(!selected ? { right: 0, bottom: 0 } : narrow ? { right: 0, bottom: panel?.height ?? innerHeight * 0.52 } : { right: panel ? innerWidth - panel.left : 404, bottom: 0 });
    };
    cover();
    // Measure again once the panel has laid out, and whenever the screen turns or resizes.
    const raf = requestAnimationFrame(cover);
    addEventListener('resize', cover);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', cover);
    };
  }, [selected]);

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

function node(id: string) {
  return JOURNEY.nodes.find((n) => n.id === id);
}
