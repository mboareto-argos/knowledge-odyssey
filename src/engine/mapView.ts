import type { OverworldScene } from '../art/v2/overworld';
import { createLiveView, spriteCanvas, type LiveView } from '../art/v2/preview/live';
import type { NodeStates, RegionScene } from '../art/v2/region';
import type { PixelBuffer } from '../art/pixel';
import type { CharacterSheet } from '../art/sprites/character';
import { clamp, crisp, framing, panBy, step, toScene, toView, zoomAt, type Camera, type Size } from './camera';
import { focusCamera, NO_INSETS, type Insets } from './focus';
import { HeroController, type HeroMode } from './hero';
import type { Pt } from './pathGraph';
import { pathLength, pointAlong, revealAt, revealTimeline } from './reveal';
import { isOverworld, routeBetween, stopPoint, stopsFor, type MapStops } from './stops';

/**
 * The interactive map: a live scene drawn through a camera, with the explorer
 * walking the path graph. Knows nothing about quests or XP — the shell tells
 * it which scene to show, where the explorer stands, and what to select.
 */
export interface MapCallbacks {
  /** A node (region) or world (overworld) was selected, or the selection cleared. */
  onSelect(id: string | null): void;
  /** Enter / double-tap on the selection: open a world, start a mission. */
  onActivate(id: string): void;
  /** Escape: leave the region for the overworld. */
  onBack(): void;
  /** Whether the explorer may walk to this stop (an open world, a place that is not locked). */
  canWalk(id: string): boolean;
  /** The explorer set off for a stop the learner chose (called before onSelect). */
  onWalk(id: string): void;
  /** The explorer reached the stop it set off for. */
  onArrive(id: string): void;
  /** A footstep of the explorer's (its sound). */
  onStep?(): void;
}

export interface MapController {
  /**
   * Show a scene. Showing the same scene object again keeps its live view (no
   * re-bake); pass the places' current states with `setStates`.
   */
  show(scene: RegionScene | OverworldScene, heroAt: string, selected?: string | null): void;
  /** The places' visual states; changes flash over the place. */
  setStates(states: NodeStates): void;
  /** Stop drawing while something covers the whole map (a full-screen dialog). */
  setPaused(paused: boolean): void;
  /** The explorer's frames, with the gear worn. */
  setHero(sheet: CharacterSheet): void;
  /**
   * Use an item: the explorer raises its icon, a trail of light runs along the
   * route to `to` (a place or world on this map) and rings burst there.
   * Resolves when it ends (at once with reduced motion).
   */
  reveal(opts: { icon: PixelBuffer; to: string; tone: 'relic' | 'gear' }): Promise<void>;
  select(id: string | null, focus?: boolean): void;
  /** Walk the explorer to a stop; resolves when it arrives. */
  walkTo(id: string, then?: HeroMode): Promise<void>;
  zoom(dir: 1 | -1): void;
  /** View area covered by overlays (a side panel, a top or bottom sheet), in CSS px. */
  setCovered(covered: Insets): void;
  /** Zoom in on a place and centre it in the area the overlays leave free. */
  focus(id: string): void;
  /** Where a place is in the view now (CSS px), or null if it is not on this map. */
  screenPoint(id: string): Pt | null;
  /** Centre the camera on the explorer. */
  recentre(): void;
  destroy(): void;
}

interface Target extends Pt {
  readonly id: string;
}

const TAP_SLOP = 8;
/** Frame interval when nothing moves: ambient pixel animation steps every 90 ms or more. */
const IDLE_MS = 33;
/** With reduced motion the ambient scene is still; redraw rarely (selection, flashes). */
const STILL_MS = 120;
const FADE_MS = 260;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createMapView(host: HTMLElement, cb: MapCallbacks): MapController {
  const canvas = document.createElement('canvas');
  canvas.tabIndex = 0;
  canvas.className = 'map-canvas';
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-roledescription', 'map');
  canvas.setAttribute('aria-label', 'Journey map. Arrow keys move between places, Enter opens, plus and minus zoom, Escape goes back.');
  host.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;

  let scene: RegionScene | OverworldScene | null = null;
  let heroSheet: CharacterSheet | undefined;
  let live: LiveView | null = null;
  let stops: MapStops | null = null;
  let targets: Target[] = [];
  const newHero = (at: Pt) => {
    const h = new HeroController(at);
    h.onStep = () => cb.onStep?.();
    return h;
  };
  let hero = newHero({ x: 0, y: 0 });
  let heroStop = '';
  let selected: string | null = null;
  let view: Size = { width: 1, height: 1 };
  let dpr = 1;
  let cam: Camera = { x: 0, y: 0, zoom: 2 };
  let goal: Camera | null = null;
  let dragging = false;
  let covered: Insets = NO_INSETS;
  /** The camera follows a walking explorer until the user selects or moves the map. */
  let follow = false;
  let states: NodeStates | null = null;
  let paused = false;
  /** When the last scene change started (fades the new map in). */
  let fadeFrom = -Infinity;
  /** An item reveal playing over the map (see reveal.ts). */
  let reveal: { start: number; icon: HTMLCanvasElement; path: Pt[]; len: number; tone: 'relic' | 'gear'; end: number; done(): void } | null = null;

  const sceneSize = (): Size => ({ width: live?.width ?? 1, height: live?.height ?? 1 });
  const fix = (c: Camera) => clamp(c, sceneSize(), view);

  function resize() {
    const r = host.getBoundingClientRect();
    view = { width: Math.max(1, r.width), height: Math.max(1, r.height) };
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(view.width * dpr);
    canvas.height = Math.round(view.height * dpr);
    canvas.style.width = `${view.width}px`;
    canvas.style.height = `${view.height}px`;
    cam = fix({ ...cam, zoom: crisp(cam.zoom, dpr) });
    goal = null;
    // Resizing clears the canvas: draw now rather than show a blank frame.
    if (live && !paused) draw(performance.now());
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  function focusOn(p: Pt, instant = false) {
    const next = fix({ ...cam, x: p.x, y: p.y });
    if (instant || reducedMotion()) {
      cam = next;
      goal = null;
    } else goal = next;
  }

  /** Bring a point on screen if it is near the edge. */
  function keepVisible(p: Pt, margin = 0.18) {
    const v = toView(cam, view, p.x, p.y);
    const w = Math.max(80, view.width - covered.left - covered.right);
    const h = Math.max(80, view.height - covered.top - covered.bottom);
    const mx = w * margin;
    const my = h * margin;
    const x = v.x - covered.left;
    const y = v.y - covered.top;
    if (x >= mx && x <= w - mx && y >= my && y <= h - my) return;
    // Centre it in the uncovered part of the view.
    const dx = (covered.right - covered.left) / 2 / cam.zoom;
    const dy = (covered.bottom - covered.top) / 2 / cam.zoom;
    focusOn({ x: p.x + dx, y: p.y + dy });
  }

  function show(next: RegionScene | OverworldScene, heroAt: string, sel: string | null = null) {
    const sameMap = scene?.id === next.id;
    const prevScene = scene;
    scene = next;
    stops = stopsFor(next);
    targets = isOverworld(next)
      ? next.worlds.map((w) => ({ id: w.id, x: w.x, y: w.y }))
      : next.nodes.map((n) => ({ id: n.id, ...(n.foot ?? { x: n.x, y: n.y }) }));
    heroStop = heroAt;
    const at = stopPoint(stops, heroAt) ?? targets[0] ?? { x: 0, y: 0 };
    if (!sameMap || !hero.busy) hero = newHero(at);
    if (next !== prevScene || !live) {
      live = createLiveView(next, { hero: () => hero.pose(), selected: () => selected, still: reducedMotion, heroSheet: () => heroSheet });
      // On the same map, start from the states already shown so the next change flashes.
      if (sameMap && states) live.setStates(states, true);
      else states = null;
    }
    if (!sameMap && !reducedMotion()) fadeFrom = performance.now();
    selected = sel;
    if (!sameMap) cam = framing(sceneSize(), view, sel ? (targets.find((t) => t.id === sel) ?? at) : at, dpr);
    else cam = fix(cam);
    goal = null;
  }

  function select(id: string | null, focus = true) {
    // A new selection stops following the explorer; the same one again (the host echoing it) does not.
    if (id && id !== selected) follow = false;
    selected = id;
    const t = targets.find((m) => m.id === id);
    if (t && focus) keepVisible(t);
  }

  function walkTo(id: string, then: HeroMode = 'celebrate', followHero = true): Promise<void> {
    if (!stops) return Promise.resolve();
    const route = routeBetween(stops, heroStop, id);
    heroStop = id;
    follow = followHero && route.length > 1;
    if (!route.length) {
      const p = stopPoint(stops, id);
      if (p) hero.place(p);
      return Promise.resolve();
    }
    if (reducedMotion()) {
      hero.place(route.at(-1)!);
      hero.walk([route.at(-1)!], then);
      return Promise.resolve();
    }
    return new Promise((done) => hero.walk(route, then, done));
  }

  function zoom(dir: 1 | -1, px = view.width / 2, py = view.height / 2) {
    const base = goal ?? cam;
    const z = step(base.zoom, dpr, dir);
    const next = fix(zoomAt(base, view, z, px, py));
    if (reducedMotion()) cam = next;
    else goal = next;
  }

  // ── Pointer: drag to pan, pinch to zoom, tap to select ──
  const pointers = new Map<number, { x: number; y: number }>();
  let downAt: { x: number; y: number; time: number } | null = null;
  let pinch: { d: number; mid: Pt; cam: Camera } | null = null;
  let lastTap = { id: '', time: 0 };

  const local = (e: PointerEvent | WheelEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const pinchState = () => {
    const [a, b] = [...pointers.values()] as [Pt, Pt];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  };

  canvas.addEventListener('pointerdown', (e) => {
    canvas.focus({ preventScroll: true });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic events have no active pointer */
    }
    const p = local(e);
    pointers.set(e.pointerId, p);
    goal = null;
    if (pointers.size === 1) downAt = { ...p, time: performance.now() };
    if (pointers.size === 2) {
      downAt = null;
      pinch = { ...pinchState(), cam };
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const p = local(e);
    pointers.set(e.pointerId, p);
    if (pinch && pointers.size === 2) {
      const now = pinchState();
      const z = pinch.cam.zoom * (now.d / Math.max(1, pinch.d));
      const zoomed = zoomAt(pinch.cam, view, z, pinch.mid.x, pinch.mid.y);
      cam = fix(panBy(zoomed, now.mid.x - pinch.mid.x, now.mid.y - pinch.mid.y));
      return;
    }
    if (downAt && Math.hypot(p.x - downAt.x, p.y - downAt.y) > TAP_SLOP) {
      dragging = true;
      follow = false;
    }
    if (dragging) cam = fix(panBy(cam, p.x - prev.x, p.y - prev.y));
  });
  const release = (e: PointerEvent) => {
    if (!pointers.has(e.pointerId)) return;
    const p = local(e);
    pointers.delete(e.pointerId);
    if (pinch) {
      if (pointers.size < 2) {
        pinch = null;
        cam = fix({ ...cam, zoom: crisp(cam.zoom, dpr) });
      }
      return;
    }
    if (!dragging && downAt && e.type === 'pointerup') tap(p);
    dragging = false;
    downAt = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  function tap(p: Pt) {
    if (!live) return;
    const s = toScene(cam, view, p.x, p.y);
    const hit = live.pick(s.x, s.y);
    const now = performance.now();
    if (hit && hit.id === lastTap.id && now - lastTap.time < 400) {
      cb.onActivate(hit.id);
      lastTap = { id: '', time: 0 };
      return;
    }
    lastTap = { id: hit?.id ?? '', time: now };
    selected = hit?.id ?? null;
    if (selected) follow = false;
    const walks = !!selected && mayRoam(selected);
    if (walks) cb.onWalk(selected!);
    cb.onSelect(selected);
    if (walks) roam(selected!);
  }

  /** Walk the explorer to a stop the learner chose, if it is open and nothing else is playing. */
  /** Whether the explorer may set off for a stop now: open, elsewhere, and nothing else playing. */
  function mayRoam(id: string): boolean {
    return !!stops && id !== heroStop && !reveal && !hero.busy && stops.stop[id] !== undefined && cb.canWalk(id);
  }

  /** Walk the explorer to a stop the learner chose, the camera following it; tell the host on arrival. */
  function roam(id: string) {
    void walkTo(id, 'idle', true).then(() => cb.onArrive(id));
  }

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      follow = false;
      const p = local(e);
      if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) zoom(e.deltaY < 0 ? 1 : -1, p.x, p.y);
      else cam = fix(panBy(cam, -e.deltaX, 0));
    },
    { passive: false },
  );

  // ── Keyboard ──
  function moveSelection(dx: number, dy: number) {
    const from = targets.find((t) => t.id === selected) ?? stopPoint(stops!, heroStop) ?? targets[0];
    if (!from) return;
    let best: Target | null = null;
    let bestScore = Infinity;
    for (const t of targets) {
      if (t.id === selected) continue;
      const vx = t.x - from.x;
      const vy = t.y - from.y;
      const along = vx * dx + vy * dy;
      if (along <= 0) continue;
      const across = Math.abs(vx * dy - vy * dx);
      const score = along + across * 2;
      if (score < bestScore) {
        bestScore = score;
        best = t;
      }
    }
    if (!selected && !best) best = targets[0] ?? null;
    if (best) {
      select(best.id);
      const walks = mayRoam(best.id);
      if (walks) cb.onWalk(best.id);
      cb.onSelect(best.id);
      if (walks) roam(best.id);
    }
  }
  canvas.addEventListener('keydown', (e) => {
    const pan = 48;
    const dirs: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const wasd: Record<string, [number, number]> = { a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
    const d = dirs[e.key];
    const p = wasd[e.key.toLowerCase()];
    if (d) moveSelection(d[0], d[1]);
    else if (p) {
      follow = false;
      cam = fix(panBy(cam, -p[0] * pan, -p[1] * pan));
    }
    else if (e.key === '+' || e.key === '=') zoom(1);
    else if (e.key === '-' || e.key === '_') zoom(-1);
    else if ((e.key === 'Enter' || e.key === ' ') && selected) cb.onActivate(selected);
    else if (e.key === 'Escape') {
      if (selected) {
        selected = null;
        cb.onSelect(null);
      } else cb.onBack();
    } else if (e.key === 'c' || e.key === 'Home') recentre();
    else return;
    e.preventDefault();
  });

  function recentre() {
    follow = true;
    const p = hero.pose();
    focusOn(p);
  }

  // ── Frame loop ──
  let raf = 0;
  let last = performance.now();
  const BG = '#120f1c';
  /** Something is moving that needs every frame: the camera, a gesture, a walk, a flash, a fade. */
  const moving = (now: number) => reveal !== null || goal !== null || dragging || pinch !== null || hero.pose().mode === 'walk' || (live?.busy ?? false) || now - fadeFrom < FADE_MS;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    if (!live || paused) {
      last = now;
      return;
    }
    // Skip frames while idle: ~30 fps of ambient animation, less with reduced motion.
    if (!moving(now) && now - last < (reducedMotion() ? STILL_MS : IDLE_MS) - 2) return;
    const dt = Math.min(64, now - last);
    last = now;
    hero.update(dt);
    const pose = hero.pose();
    if (pose.mode === 'walk' && follow && !dragging && !pinch) keepVisible(pose, 0.25);
    if (reveal) {
      const f = revealAt(now - reveal.start, reveal.len);
      if (f.phase === 'trail' && !dragging && !pinch) keepVisible(pointAlong(reveal.path, f.head), 0.2);
      if (now >= reveal.end) {
        const done = reveal.done;
        reveal = null;
        done();
      }
    }
    if (goal) {
      const k = 1 - Math.exp(-dt / 110);
      cam = { x: cam.x + (goal.x - cam.x) * k, y: cam.y + (goal.y - cam.y) * k, zoom: cam.zoom + (goal.zoom - cam.zoom) * k };
      if (Math.abs(goal.x - cam.x) < 0.2 && Math.abs(goal.y - cam.y) < 0.2 && Math.abs(goal.zoom - cam.zoom) < 0.002) {
        cam = goal;
        goal = null;
      }
    }
    draw(now);
  }

  /** Draw the current state (the frame loop, and right after a resize). */
  function draw(now: number) {
    if (!live) return;
    live.tick(now);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    const s = cam.zoom * dpr;
    const ox = Math.round((view.width / 2 - cam.x * cam.zoom) * dpr);
    const oy = Math.round((view.height / 2 - cam.y * cam.zoom) * dpr);
    ctx.drawImage(live.canvas, ox, oy, Math.round(live.width * s), Math.round(live.height * s));
    if (reveal) drawReveal(now, s, ox, oy);
    const fade = (now - fadeFrom) / FADE_MS;
    if (fade < 1) {
      // The new map comes up out of the night.
      ctx.globalAlpha = 1 - fade;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
    }
  }
  raf = requestAnimationFrame(frame);

  const TONES = {
    relic: { core: '#fff7d6', glow: '#ffd774', deep: '#da9e33' },
    gear: { core: '#dffff7', glow: '#7ff0d8', deep: '#19a2a2' },
  } as const;

  /** The reveal, in scene pixels drawn as crisp squares over the map. */
  function drawReveal(now: number, s: number, ox: number, oy: number) {
    const r = reveal!;
    const f = revealAt(now - r.start, r.len);
    const tone = TONES[r.tone];
    const px = (x: number, y: number, size = 1) => ctx.fillRect(Math.round(ox + (x - size / 2) * s), Math.round(oy + (y - size / 2) * s), Math.ceil(size * s), Math.ceil(size * s));
    const hero0 = r.path[0]!;
    const lift = scene && isOverworld(scene) ? 8 : 0;

    // The trail: sparkles every 4 px up to the head, twinkling; it fades out during the burst.
    if (f.phase !== 'rise') {
      const fade = 1 - f.burst;
      // A soft glow under the whole trail, then twinkling sparkles on top.
      ctx.globalAlpha = fade * 0.22;
      ctx.fillStyle = tone.glow;
      for (let d = 0; d <= f.head; d += 2) {
        const p = pointAlong(r.path, d);
        px(p.x, p.y, 4);
      }
      for (let d = 0; d <= f.head; d += 3) {
        const p = pointAlong(r.path, d);
        const tw = (Math.sin(now / 90 + d * 0.7) + 1) / 2;
        const near = Math.max(0, 1 - (f.head - d) / 40);
        ctx.globalAlpha = fade * (0.5 + 0.4 * tw + 0.1 * near);
        ctx.fillStyle = near > 0.5 || tw > 0.85 ? tone.core : Math.round(d / 3) % 2 ? tone.glow : tone.deep;
        px(p.x, p.y - 1, near > 0.7 ? 3 : 2);
      }
      if (f.phase === 'trail') {
        // The head: a bright wisp with a halo.
        const h = pointAlong(r.path, f.head);
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = tone.glow;
        px(h.x, h.y, 6);
        ctx.globalAlpha = 1;
        ctx.fillStyle = tone.core;
        px(h.x, h.y, 3);
      }
    }

    // The burst: two rings and eight sparks at the target.
    if (f.phase === 'burst') {
      const t = r.path[r.path.length - 1]!;
      for (const [k, size] of [[1, 1], [0.6, 2]] as const) {
        const rad = 4 + f.burst * 22 * k;
        ctx.globalAlpha = (1 - f.burst) * (size === 2 ? 0.5 : 0.9);
        ctx.fillStyle = size === 2 ? tone.glow : tone.core;
        const steps = Math.max(12, Math.round(rad * 1.6));
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          px(t.x + Math.cos(a) * rad, t.y - 6 + Math.sin(a) * rad * 0.6, size);
        }
      }
      ctx.globalAlpha = 1 - f.burst;
      ctx.fillStyle = tone.core;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.4;
        const rad = 6 + f.burst * 16;
        px(t.x + Math.cos(a) * rad, t.y - 6 + Math.sin(a) * rad * 0.6, 1);
      }
    }

    // The item held up above the explorer's head, with a pulsing halo; it fades as the burst ends.
    const end = f.phase === 'burst' ? 1 - f.burst : 1;
    const ix = hero0.x;
    const iy = hero0.y - 30 - lift - 8 * f.rise;
    const pulse = (Math.sin(now / 160) + 1) / 2;
    ctx.globalAlpha = end * f.rise * (0.25 + 0.2 * pulse);
    ctx.fillStyle = tone.glow;
    px(ix, iy, 16 + 2 * pulse);
    ctx.globalAlpha = end * Math.min(1, f.rise * 1.5);
    ctx.drawImage(r.icon, Math.round(ox + (ix - r.icon.width / 2) * s), Math.round(oy + (iy - r.icon.height / 2) * s), Math.round(r.icon.width * s), Math.round(r.icon.height * s));
    ctx.globalAlpha = 1;
  }

  function playReveal(opts: { icon: PixelBuffer; to: string; tone: 'relic' | 'gear' }): Promise<void> {
    if (!stops || reducedMotion()) return Promise.resolve();
    const from = stopPoint(stops, heroStop) ?? hero.pose();
    const route = routeBetween(stops, heroStop, opts.to);
    const target = targets.find((t) => t.id === opts.to);
    const path = route.length > 1 ? route : target ? [from, target] : [];
    if (path.length < 2) return Promise.resolve();
    // Cheer with the item held up.
    hero.walk([], 'celebrate');
    focusOn(from);
    follow = false;
    const len = pathLength(path);
    const start = performance.now();
    return new Promise((done) => {
      reveal?.done();
      reveal = { start, icon: spriteCanvas(opts.icon), path, len, tone: opts.tone, end: start + revealTimeline(len).total, done };
    });
  }

  return {
    show,
    setStates(next) {
      live?.setStates(next);
      states = next;
    },
    setHero(sheet) {
      heroSheet = sheet;
    },
    reveal: playReveal,
    setPaused(p) {
      paused = p;
    },
    select,
    walkTo,
    zoom: (dir) => zoom(dir),
    focus(id) {
      const t = targets.find((m) => m.id === id);
      if (!t) return;
      follow = false;
      const next = focusCamera(goal ?? cam, sceneSize(), view, t, covered, dpr);
      if (reducedMotion()) {
        cam = next;
        goal = null;
      } else goal = next;
    },
    screenPoint(id) {
      const t = targets.find((m) => m.id === id);
      return t ? toView(cam, view, t.x, t.y) : null;
    },
    setCovered(c) {
      covered = c;
      const t = targets.find((m) => m.id === selected);
      if (t) keepVisible(t);
    },
    recentre,
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.remove();
    },
  };
}
