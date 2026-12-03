import { hash2 } from '../../noise';
import { rampIdx, RGBA } from '../../palette';
import type { PixelBuffer } from '../../pixel';
import type { CharacterSheet, Facing } from '../../sprites/character';
import type { PathPoint } from '../../terrain';
import { gradeSprite, lightScene } from '../compose';
import type { OverworldScene } from '../overworld';
import { BADGES, type NodeStates, type RegionScene } from '../region';
import type { NodeVisualState } from '../../sprites/nodes';
import { bakeRegion } from '../renderRegion';
import type { HeroPose } from '../../../engine/hero';

/**
 * Live view of a region or the overworld: a baked, lit base layer plus a
 * per-frame overlay for everything that moves (sails, fire, the explorer,
 * badges, particles, clouds). Native resolution, scaled by CSS.
 */
export interface LiveView {
  readonly canvas: HTMLCanvasElement;
  readonly width: number;
  readonly height: number;
  tick(t: number): void;
  /**
   * The places' visual states. The base layer only depends on what is locked,
   * so other changes (available → in progress → completed → mastered) are drawn
   * from here without rebuilding. Changes after the first call flash briefly
   * over the place; `quiet` sets them without the flash.
   */
  setStates(states: NodeStates, quiet?: boolean): void;
  /** True while a state-change flash is playing (the map keeps full frame rate). */
  readonly busy: boolean;
  /** Scene-space hit test for nodes / world markers. */
  pick(x: number, y: number): { id: string; label: string; state?: string } | null;
}

const sprites = new WeakMap<PixelBuffer, HTMLCanvasElement>();
export function spriteCanvas(buf: PixelBuffer): HTMLCanvasElement {
  let c = sprites.get(buf);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = buf.width;
  c.height = buf.height;
  c.getContext('2d')!.putImageData(new ImageData(buf.toRGBA() as Uint8ClampedArray<ArrayBuffer>, buf.width, buf.height), 0, 0);
  sprites.set(buf, c);
  return c;
}

const colors = new Map<string, string>();
/** CSS colour for a palette index, built once (tick draws many particles a frame). */
const rgb = (name: number, a = 1) => {
  const key = `${name}|${a}`;
  let c = colors.get(key);
  if (!c) {
    const v = RGBA[name]!;
    c = `rgba(${v[0]},${v[1]},${v[2]},${a})`;
    colors.set(key, c);
  }
  return c;
};

const shadows = new WeakMap<PixelBuffer, HTMLCanvasElement>();
/** A sprite's silhouette in black, for cloud shadows (instead of a per-frame canvas filter). */
function shadowCanvas(buf: PixelBuffer): HTMLCanvasElement {
  let c = shadows.get(buf);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = buf.width;
  c.height = buf.height;
  const g = c.getContext('2d')!;
  g.drawImage(spriteCanvas(buf), 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  shadows.set(buf, c);
  return c;
}

/** How long a place flashes after its state changes. */
export const FLASH_MS = 1100;
const FLASH: Record<NodeVisualState, [string, number]> = {
  locked: ['plaster', 4],
  available: ['gold', 6],
  inProgress: ['neon', 6],
  completed: ['grass', 6],
  mastered: ['violet', 7],
};

function routeAt(route: readonly PathPoint[], dist: number): { x: number; y: number; facing: Facing } {
  let d = dist;
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i]!;
    const b = route[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (d <= len) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const facing: Facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      return { x: a.x + (dx * d) / len, y: a.y + (dy * d) / len, facing };
    }
    d -= len;
  }
  const last = route[route.length - 1]!;
  return { x: last.x, y: last.y, facing: 'down' };
}

export interface LiveOptions {
  /** Where the explorer is and what it is doing; without it the preview demo walk plays. */
  readonly hero?: () => HeroPose;
  /** Node or world id to ring as selected. */
  readonly selected?: () => string | null;
  /** Hold ambient motion still (prefers-reduced-motion): water, particles, clouds, bobbing badges. */
  readonly still?: () => boolean;
  /** The explorer's frames (gear worn); the scene's plain explorer without it. */
  readonly heroSheet?: () => CharacterSheet | undefined;
}

interface Prepared {
  readonly base: HTMLCanvasElement;
  readonly animFrames: PixelBuffer[][];
}
const prepared = new WeakMap<RegionScene, Prepared>();

/**
 * The expensive part of a live view, kept per scene: the static base layer,
 * baked and lit (~20 ms), and the graded animation frames. Showing a scene
 * again, or preparing it while idle, makes creating its live view cheap.
 */
export function prepareLiveView(scene: RegionScene | OverworldScene): Prepared {
  let p = prepared.get(scene);
  if (p) return p;
  const base = document.createElement('canvas');
  base.width = scene.ground.width;
  base.height = scene.ground.height;
  const baked = bakeRegion(scene, { animated: false });
  base.getContext('2d')!.putImageData(new ImageData(lightScene(baked, scene.lights, scene.grade) as Uint8ClampedArray<ArrayBuffer>, base.width, base.height), 0, 0);
  p = { base, animFrames: scene.animated.map((a) => a.frames.map((f) => gradeSprite(f, scene.grade.ambient))) };
  prepared.set(scene, p);
  return p;
}

export function createLiveView(scene: RegionScene | OverworldScene, opts: LiveOptions = {}): LiveView {
  const W = scene.ground.width;
  const H = scene.ground.height;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const { base, animFrames } = prepareLiveView(scene);
  const ambient = scene.grade.ambient;
  const heroGrade = (f: PixelBuffer) => gradeSprite(f, Math.max(ambient, -1));
  const gradeHero = (sheet: CharacterSheet) => ({
    still: Object.fromEntries(Object.entries(sheet.idle).map(([k, v]) => [k, v.map(heroGrade)])) as Record<Facing, PixelBuffer[]>,
    victory: sheet.victory.map(heroGrade),
    walk: Object.fromEntries(Object.entries(sheet.walk).map(([k, v]) => [k, v.map(heroGrade)])) as Record<Facing, PixelBuffer[]>,
    idle: sheet.idle.down.map(heroGrade),
    cheer: sheet.celebrate.map(heroGrade),
  });
  let heroSheet = opts.heroSheet?.() ?? scene.hero;
  let hero = gradeHero(heroSheet);
  const route = scene.route;
  const routeLen = route.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - route[i]!.x, p.y - route[i]!.y), 0);
  const isOverworld = scene.id === 'overworld';
  const ow = scene as OverworldScene;

  // Water glints (sea sparkle, swamp algae pulses, twinkling stars).
  const liquid = scene.ground.style.liquid;
  const glints: { x: number; y: number; ph: number }[] = [];
  for (let i = 0; glints.length < 40 && i < 4000; i++) {
    const x = Math.floor(hash2(i, 5, 9) * W);
    const y = Math.floor(hash2(5, i, 9) * H);
    if (liquid !== 'molten' && scene.ground.wetDist[y * W + x]! >= 4) glints.push({ x, y, ph: hash2(i, i, 3) * 5000 });
  }
  const GLINT: Record<string, [number, number]> = {
    water: [idxOf('water', 8), idxOf('water', 7)],
    sea: [idxOf('plaster', 5), idxOf('lagoon', 7)],
    swamp: [idxOf('neon', 6), idxOf('neon', 4)],
    void: [idxOf('plaster', 5), idxOf('violet', 6)],
  };

  const SMOKE = [rgb(idxOf('smoke', 5)), rgb(idxOf('smoke', 4)), rgb(idxOf('smoke', 3))];
  const STEAM = [rgb(idxOf('plaster', 5)), rgb(idxOf('plaster', 4))];
  const FIREFLY = [rgb(idxOf('neon', 6)), rgb(idxOf('gold', 6))];
  const MOTE = [rgb(idxOf('violet', 7)), rgb(idxOf('neon', 6)), rgb(idxOf('rose', 5))];
  const BUBBLE = rgb(idxOf('lagoon', 6));

  function particles(t: number) {
    for (const e of scene.emitters) {
      const n = e.count ?? (e.kind === 'ember' ? 3 : e.kind === 'spark' ? 6 : 5);
      for (let i = 0; i < n; i++) {
        const seed = hash2(Math.round(e.x), Math.round(e.y), i);
        switch (e.kind) {
          case 'smoke':
          case 'steam': {
            const life = 3600;
            const p = ((t + seed * life) % life) / life;
            const x = e.x + Math.sin(p * 4 + seed * 6) * 3 + p * 14;
            const y = e.y - p * 46;
            const r = 2 + p * (e.kind === 'steam' ? 9 : 6);
            ctx.globalAlpha = (1 - p) * (e.kind === 'steam' ? 0.55 : 0.6);
            ctx.fillStyle = (e.kind === 'steam' ? STEAM : SMOKE)[i % 2]!;
            ctx.beginPath();
            ctx.arc(Math.round(x), Math.round(y), r, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          case 'ember': {
            const life = 1800;
            const p = ((t + seed * life) % life) / life;
            const x = e.x + (seed - 0.5) * 30 + Math.sin(p * 9 + seed * 9) * 3;
            const y = e.y - p * 34;
            ctx.globalAlpha = 1 - p;
            ctx.fillStyle = p < 0.5 ? rgb(idxOf('molten', 7)) : rgb(idxOf('molten', 5));
            ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
            break;
          }
          case 'spark': {
            const p = ((t / 90 + i * 7) % 14) / 14;
            if (p > 0.4) break;
            const a = seed * Math.PI * 2;
            ctx.globalAlpha = 1 - p * 2.5;
            ctx.fillStyle = rgb(idxOf('gold', 6));
            ctx.fillRect(Math.round(e.x + Math.cos(a) * p * 20), Math.round(e.y + Math.sin(a) * p * 14 + p * p * 30), 1, 1);
            break;
          }
          case 'firefly': {
            const w = e.w ?? 60;
            const h = e.h ?? 40;
            const x = Math.round(e.x + (Math.sin(t / 3100 + seed * 20) * 0.5 + 0.5) * w);
            const y = Math.round(e.y + (Math.sin(t / 2300 + seed * 11) * 0.5 + 0.5) * h);
            const pulse = Math.sin(t / 400 + seed * 30) * 0.5 + 0.5;
            ctx.globalAlpha = 0.25 * pulse;
            ctx.fillStyle = FIREFLY[i % 2]!;
            ctx.fillRect(x - 1, y - 1, 3, 3);
            ctx.globalAlpha = 0.4 + 0.6 * pulse;
            ctx.fillRect(x, y, 1, 1);
            break;
          }
          case 'mote': {
            // Slow rising sparks of light (crystals, magic, data).
            const life = 4200;
            const w = e.w ?? 40;
            const p = ((t + seed * life) % life) / life;
            const x = e.x + seed * w + Math.sin(p * 6 + seed * 9) * 2;
            const y = e.y + (e.h ?? 0) * hash2(i, 3, 7) - p * 40;
            ctx.globalAlpha = Math.sin(p * Math.PI);
            ctx.fillStyle = MOTE[i % 3]!;
            ctx.fillRect(Math.round(x), Math.round(y), 1, p < 0.5 ? 2 : 1);
            break;
          }
          case 'bubble': {
            const life = 2600;
            const p = ((t + seed * life) % life) / life;
            const x = Math.round(e.x + (seed - 0.5) * (e.w ?? 30));
            const y = Math.round(e.y + (hash2(i, 9, 2) - 0.5) * (e.h ?? 16));
            if (p > 0.5) break;
            ctx.globalAlpha = 1 - p * 2;
            ctx.fillStyle = BUBBLE;
            const r = p < 0.35 ? 1 : 2;
            ctx.fillRect(x - r, y - r, r * 2 + 1, 1);
            ctx.fillRect(x - r, y + r, r * 2 + 1, 1);
            ctx.fillRect(x - r - 1, y - r + 1, 1, r * 2 - 1);
            ctx.fillRect(x + r + 1, y - r + 1, 1, r * 2 - 1);
            break;
          }
          case 'gull': {
            // Seabirds gliding across, wings flapping now and then.
            const life = 16000;
            const w = e.w ?? 300;
            const p = ((t + seed * life) % life) / life;
            const x = Math.round(e.x + p * w);
            const y = Math.round(e.y + (e.h ?? 60) * seed + Math.sin(p * 12 + seed * 5) * 4);
            const up = Math.floor(t / 140 + i * 3) % 6 < 2;
            ctx.globalAlpha = 0.25;
            ctx.fillStyle = rgb(idxOf('ink', 1));
            ctx.fillRect(x + 6, y + 22, 3, 1);
            ctx.globalAlpha = 1;
            ctx.fillStyle = rgb(idxOf('plaster', 5));
            ctx.fillRect(x, y, 1, 1);
            ctx.fillRect(x - 2, y + (up ? -1 : 1), 2, 1);
            ctx.fillRect(x + 1, y + (up ? -1 : 1), 2, 1);
            ctx.fillStyle = rgb(idxOf('plaster', 3));
            ctx.fillRect(x - 3, y + (up ? -2 : 1), 1, 1);
            ctx.fillRect(x + 3, y + (up ? -2 : 1), 1, 1);
            break;
          }
          case 'butterfly': {
            const w = e.w ?? 60;
            const h = e.h ?? 40;
            const x = e.x + (Math.sin(t / 2100 + seed * 20) * 0.5 + 0.5) * w;
            const y = e.y + (Math.sin(t / 1300 + seed * 11) * 0.5 + 0.5) * h;
            ctx.globalAlpha = 1;
            const col = rgb(idxOf(['plaster', 'gold', 'rose'][i % 3]!, 5));
            ctx.fillStyle = col;
            const open = Math.floor(t / 120 + i) % 2 === 0;
            ctx.fillRect(Math.round(x) - (open ? 1 : 0), Math.round(y), open ? 3 : 1, 1);
            ctx.fillStyle = rgb(idxOf('ink', 1));
            ctx.fillRect(Math.round(x), Math.round(y) + 1, 1, 1);
            break;
          }
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  let states: NodeStates | null = null;
  const stateOf = (n: { id: string; state: NodeVisualState }) => states?.[n.id] ?? n.state;
  let flashes: { x: number; y: number; state: NodeVisualState; at: number }[] = [];
  let clock = 0;

  function setStates(next: NodeStates, quiet = false) {
    if (states && !quiet) {
      for (const n of scene.nodes) {
        const to = next[n.id] ?? n.state;
        if (to !== stateOf(n) && to !== 'locked') flashes.push({ x: n.x, y: n.y, state: to, at: clock });
      }
    }
    states = next;
  }

  function flash(t: number, still: boolean) {
    flashes = flashes.filter((f) => t - f.at < FLASH_MS);
    for (const f of flashes) {
      const p = (t - f.at) / FLASH_MS;
      const [ramp, step] = FLASH[f.state];
      const col = rgb(idxOf(ramp, step));
      // A ring that widens around the badge, and sparks that rise from it (both fade; no motion when still).
      const r = still ? 14 : 6 + p * 20;
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(Math.round(f.x) + 0.5, Math.round(f.y - 12) + 0.5, r, r * 0.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = col;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const d = still ? 10 : 4 + p * 18;
        ctx.fillRect(Math.round(f.x + Math.cos(a) * d), Math.round(f.y - 12 + Math.sin(a) * d * 0.8 - (still ? 0 : p * 8)), 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  function tick(now: number) {
    clock = now;
    const still = opts.still?.() ?? false;
    // Ambient animation runs on its own clock, held at one frame when motion is reduced.
    const t = still ? 0 : now;
    ctx.drawImage(base, 0, 0);

    const [gHi, gLo] = GLINT[liquid] ?? GLINT.water!;
    for (const g of glints) {
      const f = Math.floor((t + g.ph) / 180) % 10;
      if (f > 3) continue;
      ctx.fillStyle = rgb(f === 1 ? gHi : gLo);
      if (liquid === 'void' || liquid === 'swamp') {
        // A small cross that swells and fades.
        ctx.fillRect(g.x, g.y, 1, 1);
        if (f === 1) {
          ctx.fillRect(g.x - 1, g.y, 3, 1);
          ctx.fillRect(g.x, g.y - 1, 1, 3);
        }
      } else ctx.fillRect(g.x - (f === 1 ? 1 : 0), g.y, f === 1 ? 4 : 2, 1);
    }

    scene.animated.forEach((a, i) => {
      const frames = animFrames[i]!;
      ctx.drawImage(spriteCanvas(frames[Math.floor(t / a.frameMs) % frames.length]!), a.x, a.y);
    });

    // Gear changed: grade the new frames (cheap, a few small sprites).
    const wanted = opts.heroSheet?.() ?? scene.hero;
    if (wanted !== heroSheet) {
      heroSheet = wanted;
      hero = gradeHero(wanted);
    }
    // The explorer walks the route, celebrates, and walks back.
    const speed = isOverworld ? 0.03 : 0.024;
    const leg = routeLen / speed;
    const cyc = t % (leg * 2 + 3000);
    let pos: { x: number; y: number; facing: Facing };
    let frame: PixelBuffer;
    const live = opts.hero?.();
    if (live) {
      pos = live;
      frame =
        live.mode === 'walk'
          ? hero.walk[live.facing][Math.floor(live.t / 130) % 4]!
          : live.mode === 'celebrate'
            ? hero.cheer[Math.floor(live.t / 220) % 4]!
            : live.mode === 'victory'
              ? hero.victory[Math.floor(live.t / 300) % hero.victory.length]!
              : hero.still[live.facing][Math.floor(now / 520) % 2]!;
    } else if (isOverworld) {
      pos = routeAt(route, 0);
      frame = hero.idle[Math.floor(t / 520) % 2]!;
    } else if (cyc < leg) {
      pos = routeAt(route, cyc * speed);
      frame = hero.walk[pos.facing][Math.floor(cyc / 130) % 4]!;
    } else if (cyc < leg + 1500) {
      pos = routeAt(route, routeLen);
      frame = hero.cheer[Math.floor((cyc - leg) / 220) % 4]!;
    } else if (cyc < leg * 2 + 1500) {
      const p = routeAt(route, Math.max(0, routeLen - (cyc - leg - 1500) * speed));
      const flip: Record<Facing, Facing> = { up: 'down', down: 'up', left: 'right', right: 'left' };
      pos = { ...p, facing: flip[p.facing] };
      frame = hero.walk[pos.facing][Math.floor(cyc / 130) % 4]!;
    } else {
      pos = routeAt(route, 0);
      frame = hero.idle[Math.floor(t / 520) % 2]!;
    }
    const sel = opts.selected?.();
    if (sel) ring(sel, t);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = rgb(idxOf('ink', 0));
    ctx.beginPath();
    ctx.ellipse(Math.round(pos.x), Math.round(pos.y + 1), 5, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.drawImage(spriteCanvas(frame), Math.round(pos.x - frame.width / 2), Math.round(pos.y - frame.height + 2) - (isOverworld ? 8 : 0));

    // Badges bob above their nodes.
    for (const n of scene.nodes) {
      const state = stateOf(n);
      const frames = BADGES[state];
      const b = frames[Math.floor(t / 420) % frames.length]!;
      const bob = state === 'available' || state === 'mastered' ? Math.round(Math.sin(t / 260) * 1.5) : 0;
      ctx.drawImage(spriteCanvas(b), Math.round(n.x - b.width / 2), Math.round(n.y - b.height - 4 + bob));
    }

    particles(t);
    flash(now, still);

    // Clouds (overworld) or drifting cloud shadows (regions).
    if (isOverworld) {
      for (const c of ow.clouds) {
        const x = ((c.x + t * c.speed) % (W + 80)) - 40;
        ctx.globalAlpha = 0.18;
        ctx.drawImage(shadowCanvas(c.sprite), Math.round(x + 10), Math.round(c.y + 24));
        ctx.globalAlpha = 0.92;
        ctx.drawImage(spriteCanvas(c.sprite), Math.round(x), Math.round(c.y));
      }
      ctx.globalAlpha = 1;
    } else if (scene.grade.ambient === 0) {
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = rgb(idxOf('ink', 1));
      for (let i = 0; i < 2; i++) {
        const x = ((t * 0.012 + i * 420) % (W + 300)) - 150;
        ctx.beginPath();
        ctx.ellipse(x, 120 + i * 220, 90, 34, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  /** A pulsing gold ring on the ground at the selected node's door or world marker. */
  function ring(id: string, t: number) {
    const w = isOverworld ? ow.worlds.find((m) => m.id === id) : undefined;
    const n = w ? undefined : scene.nodes.find((m) => m.id === id);
    const at = w ? { x: w.x, y: w.y + 4 } : n ? (n.foot ?? { x: n.x, y: n.y }) : null;
    if (!at) return;
    const pulse = Math.sin(t / 220) * 0.5 + 0.5;
    const rx = (w ? 26 : 16) + pulse * 2;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.55 + pulse * 0.4;
    ctx.strokeStyle = rgb(idxOf('gold', 6));
    ctx.setLineDash([3, 2]);
    ctx.lineDashOffset = -Math.floor(t / 90);
    ctx.beginPath();
    ctx.ellipse(Math.round(at.x) + 0.5, Math.round(at.y) + 0.5, rx, rx * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    if (n) {
      // Chevron above the badge.
      const y = Math.round(n.y - 26 + Math.sin(t / 200) * 1.5);
      ctx.fillStyle = rgb(idxOf('gold', 6));
      for (let i = 0; i < 3; i++) ctx.fillRect(Math.round(n.x) - 2 + i, y + i, 5 - i * 2, 1);
    }
  }

  function pick(x: number, y: number) {
    if (isOverworld) {
      const w = ow.worlds.find((m) => Math.abs(x - m.x) < 40 && y > m.y - 80 && y < m.y + 26);
      return w ? { id: w.id, label: `World 0${w.n} — ${w.name}`, state: w.unlocked ? 'unlocked' : 'locked' } : null;
    }
    const n = scene.nodes.find((m) => Math.abs(x - m.x) < 30 && y > m.y - 10 && y < m.y + 60);
    return n ? { id: n.id, label: n.label, state: stateOf(n) } : null;
  }

  return {
    canvas,
    width: W,
    height: H,
    tick,
    pick,
    setStates,
    get busy() {
      return flashes.length > 0;
    },
  };
}

function idxOf(ramp: string, step: number): number {
  return rampIdx(ramp, step);
}
