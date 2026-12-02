import { useEffect, useMemo, useRef } from 'react';

import { buildOverworld, type OverworldScene } from '../art/v2/overworld';
import type { RegionScene } from '../art/v2/region';
import { REGIONS } from '../art/v2/regions';
import { JOURNEY } from '../content/journey';
import { nodeStates, worldUnlocked, type Progress } from '../domain/progress';
import { CELEBRATE_MS } from '../engine/hero';
import { createMapView, type MapController } from '../engine/mapView';
import { useApp } from './store';
import { heroStop } from './viewModel';

function buildScene(view: string, progress: Progress): RegionScene | OverworldScene {
  if (view === 'overworld') return buildOverworld(new Set(JOURNEY.worlds.filter((w) => worldUnlocked(JOURNEY, progress, w.id)).map((w) => w.id)));
  const states = nodeStates(JOURNEY, progress);
  const own = Object.fromEntries(Object.entries(states).filter(([id]) => id.startsWith(`${view}-`)));
  return REGIONS[view]!(own);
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
  const progress = useApp((s) => s.progress);
  const selected = useApp((s) => s.selected);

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
    const scene = buildScene(view, progress);
    const sel = useApp.getState().selected;
    const finished = prev && prev.view === view && prev.stop !== stop ? node(prev.stop) : undefined;
    const seq = ++sequence.current;
    if (finished && ['completed', 'mastered'].includes(progress.nodes[finished.id] ?? '')) {
      // A mission was completed here: celebrate on the spot, then walk on (a boss ends the world).
      m.show(scene, finished.id, sel);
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
    if (view === 'overworld') worldStop.current = stop;
    else if (!worldStop.current) worldStop.current = heroStop(JOURNEY, progress, 'overworld');
    shown.current = { view, stop, key };
  }, [view, progress, key]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    m.select(selected, false);
    // The detail panel covers part of the map: a side panel on wide screens, a bottom sheet on narrow ones.
    const narrow = matchMedia('(max-width: 720px)').matches;
    m.setCovered(selected ? (narrow ? { right: 0, bottom: innerHeight * 0.52 } : { right: 404, bottom: 0 }) : { right: 0, bottom: 0 });
  }, [selected]);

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
