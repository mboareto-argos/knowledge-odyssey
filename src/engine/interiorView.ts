import { gradeSprite, lightScene } from '../art/v2/compose';
import { interiorArt, NO_STATE, personFrames, type RoomState } from '../art/v2/interiors';
import { spriteCanvas } from '../art/v2/preview/live';
import type { PixelBuffer } from '../art/pixel';
import type { CharacterSheet, Facing } from '../art/sprites/character';
import type { Interior, InteriorPoint, Point } from '../content/interiors';
import { facingOf, HeroController } from './hero';
import { cameraFor, NO_INSETS, scaleFor, toRoomPixels, widest, type Insets } from './interiorCamera';
import { canStand, inRect, pointInReach, REACH, route, slide } from './interiorNav';

/**
 * An interior on a canvas: the lit room, its people and the explorer, who
 * walks with WASD or the arrow keys, or to wherever the learner clicks or
 * taps. The point within reach is ringed and named; E, Enter or Space uses
 * it, and clicking a point walks there and uses it. Stepping onto the
 * doormat leaves. Drawing only: what a point does is up to the host.
 */
export interface InteriorView {
  /** Walk to a point and use it on arrival. */
  go(id: string): void;
  setHero(sheet: CharacterSheet): void;
  /** Redraw the room for a new state of its place (ADR 0022): the Guardian defeated, the rubric's axes lit. */
  setRoomState(s: RoomState): void;
  /**
   * What the HUD and an open panel hide of the stage, in stage pixels. The
   * scale is taken from what the HUD leaves; the camera keeps the explorer
   * in what both leave. None by default.
   */
  setInsets(hud: Insets, panel: Insets): void;
  destroy(): void;
}

export interface InteriorOptions {
  /** The point whose panel is open, ringed like the one in reach. */
  readonly open: () => string | null;
  /** Points not visited yet, marked with a "!" (the mentor until spoken to). */
  readonly fresh: () => readonly string[];
  /** True while keys belong to something else (a panel's text field). */
  readonly busy: (e: KeyboardEvent) => boolean;
  readonly onUse: (id: string) => void;
  readonly onNear: (id: string | null) => void;
  readonly onLeave: () => void;
  /** A footstep of the explorer's (its sound). */
  readonly onStep?: () => void;
  /** The place's state the room's art is drawn for, at first (none: the default). */
  readonly state?: RoomState;
}

/** Steering speed in room pixels per millisecond. */
const SPEED = 0.075;
const KEYS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createInteriorView(host: HTMLElement, d: Interior, sheet: CharacterSheet, o: InteriorOptions): InteriorView {
  const canvas = document.createElement('canvas');
  canvas.className = 'interior-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const tag = document.createElement('div');
  tag.className = 'interior-tag';
  tag.hidden = true;
  host.append(canvas, tag);
  const g = canvas.getContext('2d')!;

  // The room's art for its place's state (ADR 0022), rebuilt when that state changes.
  let state: RoomState = o.state ?? NO_STATE;
  let art = interiorArt(d, state);
  let ambient = art.grade.ambient;
  const base = document.createElement('canvas');
  base.width = d.width;
  base.height = d.height;
  type Prop = { canvases: HTMLCanvasElement[]; frameMs: number; x: number; y: number; baseY: number };
  type Person = (typeof d.npcs)[number] & { frames: HTMLCanvasElement[] };
  let props: Prop[] = [];
  let people: Person[] = [];
  const paint = () => {
    ambient = art.grade.ambient;
    base.getContext('2d')!.putImageData(new ImageData(lightScene(art.base, art.lights, art.grade) as Uint8ClampedArray<ArrayBuffer>, d.width, d.height), 0, 0);
    // Furniture that stands up from the floor, lit like the room and drawn in depth order.
    // Animated props are lit once per frame, up front.
    props = art.props.map((q) => {
      const canvases = (q.frames ?? [q.buf]).map((buf) => {
        const c = document.createElement('canvas');
        c.width = buf.width;
        c.height = buf.height;
        const lit = lightScene(buf, art.lights.map((l) => ({ ...l, x: l.x - q.x, y: l.y - q.y })), art.grade);
        const alpha = buf.toRGBA();
        for (let i = 3; i < lit.length; i += 4) lit[i] = alpha[i]!;
        c.getContext('2d')!.putImageData(new ImageData(lit as Uint8ClampedArray<ArrayBuffer>, c.width, c.height), 0, 0);
        return c;
      });
      return { canvases, frameMs: q.frameMs ?? 150, x: q.x, y: q.y, baseY: q.baseY };
    });
    // A room's state may draw a person with another look (the Guardian bowed after its defeat).
    people = d.npcs.map((n) => ({ ...n, frames: personFrames(art.looks?.[n.id] ?? n.look).map((f) => spriteCanvas(gradeSprite(f, ambient))) }));
  };
  paint();
  let sheetNow = sheet;
  let hero = gradeHero(sheet, ambient);
  const ctl = new HeroController(d.spawn, SPEED);
  ctl.steer(d.spawn, 'up');
  ctl.halt();
  ctl.onStep = () => o.onStep?.();

  // Fit: the largest whole scale that shows the room in what the HUD leaves, never below 2×; when the room does not fit, the camera follows.
  let scale = 2;
  let camX = 0;
  let camY = 0;
  let hudInsets: Insets = NO_INSETS;
  let panelInsets: Insets = NO_INSETS;
  const fit = () => {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    scale = scaleFor(d, { width: w, height: h }, hudInsets);
    canvas.width = Math.ceil(w / scale);
    canvas.height = Math.ceil(h / scale);
    canvas.style.width = `${canvas.width * scale}px`;
    canvas.style.height = `${canvas.height * scale}px`;
    g.imageSmoothingEnabled = false;
  };
  const ro = new ResizeObserver(fit);
  ro.observe(host);
  fit();

  const held = new Set<string>();
  let near: string | null = null;
  let left = false;
  let pending: string | null = null;
  /** Moved by keys in the last frame. */
  let steering = false;

  const pointById = (id: string) => d.points.find((p) => p.id === id);
  const use = (p: InteriorPoint) => {
    const npc = d.npcs.find((n) => n.id === p.npc);
    const pose = ctl.pose();
    // Face what is being used.
    const tx = npc ? npc.at.x : p.box.x + p.box.w / 2;
    const ty = npc ? npc.at.y : p.box.y + p.box.h / 2;
    ctl.steer({ x: pose.x, y: pose.y }, facingOf(tx - pose.x, ty - pose.y, pose.facing));
    ctl.halt();
    o.onUse(p.id);
  };
  const go = (id: string) => {
    const p = pointById(id);
    if (!p) return;
    const pose = ctl.pose();
    if (Math.hypot(p.stand.x - pose.x, p.stand.y - pose.y) < 2) return use(p);
    const r = route(d, pose, p.stand);
    pending = id;
    ctl.walk(r, 'idle', () => {
      if (pending === id) {
        pending = null;
        use(p);
      }
    });
  };

  const onKey = (e: KeyboardEvent) => {
    if (o.busy(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code in KEYS) {
      e.preventDefault();
      if (e.type === 'keydown') {
        held.add(e.code);
        pending = null;
      } else held.delete(e.code);
    } else if (e.type === 'keydown' && (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') && near) {
      e.preventDefault();
      const p = pointById(near);
      if (p) use(p);
    }
  };
  const onBlur = () => held.clear();
  addEventListener('keydown', onKey);
  addEventListener('keyup', onKey);
  addEventListener('blur', onBlur);

  const toRoom = (e: PointerEvent): Point => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale + camX, y: (e.clientY - r.top) / scale + camY };
  };
  const onPointer = (e: PointerEvent) => {
    const at = toRoom(e);
    // Generous hit boxes for fingers: the object, or the spot in front of it.
    const hit = d.points.find((p) => inRect(at, p.box)) ?? d.points.find((p) => Math.hypot(p.stand.x - at.x, p.stand.y - at.y) < 10);
    if (hit) return go(hit.id);
    pending = null;
    const r = route(d, ctl.pose(), at);
    if (r.length) ctl.walk(r);
  };
  canvas.addEventListener('pointerdown', onPointer);

  let last = performance.now();
  let raf = 0;
  const frame = (now: number) => {
    const dt = Math.min(50, now - last);
    last = now;
    // Keys steer; with none held a steered walk stops (a clicked route walks on).
    let dx = 0;
    let dy = 0;
    for (const k of held) {
      dx += KEYS[k]![0];
      dy += KEYS[k]![1];
    }
    const pose0 = ctl.pose();
    if (dx || dy) {
      const len = Math.hypot(dx, dy);
      const step = SPEED * dt;
      const to = slide(d, pose0, (dx / len) * step, (dy / len) * step);
      ctl.steer(to, facingOf(dx, dy, pose0.facing as Facing));
      steering = true;
    } else if (steering) {
      steering = false;
      ctl.halt();
    }
    ctl.update(dt);
    const pose = ctl.pose();

    if (!left && inRect(pose, d.exit) && canStand(d, pose.x, pose.y)) {
      left = true;
      held.clear();
      o.onLeave();
    }
    const nowNear = pointInReach(d.points, pose, REACH)?.id ?? null;
    if (nowNear !== near) {
      near = nowNear;
      o.onNear(near);
    }

    // Camera: centre the room in what the HUD and a panel leave if it fits, else follow the explorer there.
    const cw = canvas.width;
    const ch = canvas.height;
    const cam = cameraFor(d, { width: cw, height: ch }, toRoomPixels(widest(hudInsets, panelInsets), scale), pose);
    camX = cam.x;
    camY = cam.y;

    g.fillStyle = '#0b0912';
    g.fillRect(0, 0, cw, ch);
    g.drawImage(base, -camX, -camY);

    const still = reducedMotion();
    const open = o.open();
    const ringed = d.points.filter((p) => p.id === near || p.id === open);

    // Furniture, people and the explorer, back to front.
    const sprites: { y: number; draw: () => void }[] = props.map((q) => ({
      y: q.baseY,
      draw: () => g.drawImage(q.canvases[still ? 0 : Math.floor(now / q.frameMs) % q.canvases.length]!, q.x - camX, q.y - camY),
    }));
    sprites.push(...people.map((n) => ({
      y: n.at.y,
      draw: () => {
        const f = n.frames[still ? 0 : Math.floor(now / 520) % n.frames.length]!;
        g.drawImage(f, Math.round(n.at.x - f.width / 2 - camX), Math.round(n.at.y - f.height + 1 - camY));
      },
    })));
    sprites.push({
      y: pose.y,
      draw: () => {
        const f = pose.mode === 'walk' ? hero.walk[pose.facing][Math.floor(pose.t / 130) % 4]! : hero.idle[pose.facing][still ? 0 : Math.floor(now / 520) % 2]!;
        const c = spriteCanvas(f);
        g.globalAlpha = 0.35;
        g.fillStyle = '#0b0912';
        g.beginPath();
        g.ellipse(Math.round(pose.x - camX), Math.round(pose.y - camY), 6, 2, 0, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
        g.drawImage(c, Math.round(pose.x - c.width / 2 - camX), Math.round(pose.y - c.height + 1 - camY));
      },
    });
    sprites.sort((a, b) => a.y - b.y).forEach((s) => s.draw());
    // Flickering light: a faint additive glow that wavers, over the lit scene.
    if (!still) for (const l of art.flicker ?? []) flicker(g, l.x - camX, l.y - camY, l.radius, l.color, now);
    // Rings over the furniture they mark (props are drawn above the floor).
    for (const p of ringed) ring(g, p.box.x - camX, p.box.y - camY, p.box.w, p.box.h, still ? 0 : now);

    // "!" over points not visited yet.
    for (const id of o.fresh()) {
      const p = pointById(id);
      if (!p) continue;
      const bob = still ? 0 : Math.round(Math.sin(now / 220) * 1.5);
      mark(g, Math.round(p.box.x + p.box.w / 2 - camX), Math.round(p.box.y - 8 - camY + bob));
    }

    // The name of the point in reach (or open), as a tag above it.
    const shown = (near && pointById(near)) || (open && pointById(open)) || null;
    if (shown) {
      tag.hidden = false;
      tag.textContent = near ? `${shown.label} · E` : shown.label;
      // Kept inside the stage, so a point at the edge keeps a readable name.
      const half = tag.offsetWidth / 2 + 4;
      const x = (shown.box.x + shown.box.w / 2 - camX) * scale;
      const free = widest(hudInsets, panelInsets);
      tag.style.left = `${Math.min(host.clientWidth - free.right - half, Math.max(free.left + half, x))}px`;
      tag.style.top = `${Math.max(free.top + tag.offsetHeight, (shown.box.y - camY) * scale - 6)}px`;
    } else tag.hidden = true;

    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    go,
    setHero: (s) => {
      sheetNow = s;
      hero = gradeHero(s, ambient);
    },
    setRoomState: (s) => {
      if (s.done === state.done && s.glow.join() === state.glow.join()) return;
      state = s;
      art = interiorArt(d, s);
      paint();
      hero = gradeHero(sheetNow, ambient);
    },
    setInsets: (hud, panel) => {
      const same = (a: Insets, b: Insets) => a.top === b.top && a.right === b.right && a.bottom === b.bottom && a.left === b.left;
      if (same(hud, hudInsets) && same(panel, panelInsets)) return;
      const refit = !same(hud, hudInsets);
      hudInsets = hud;
      panelInsets = panel;
      if (refit) fit();
    },
    destroy: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener('keydown', onKey);
      removeEventListener('keyup', onKey);
      removeEventListener('blur', onBlur);
      canvas.remove();
      tag.remove();
    },
  };
}

function gradeHero(s: CharacterSheet, ambient: number) {
  const grade = (fs: PixelBuffer[]) => fs.map((f) => gradeSprite(f, ambient));
  const per = (r: Record<Facing, PixelBuffer[]>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, grade(v)])) as Record<Facing, PixelBuffer[]>;
  return { idle: per(s.idle), walk: per(s.walk) };
}

function flicker(g: CanvasRenderingContext2D, x: number, y: number, r: number, c: readonly number[], now: number): void {
  const a = 0.05 + 0.035 * (Math.sin(now / 90) * 0.6 + Math.sin(now / 37 + 1.3) * 0.4);
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.globalCompositeOperation = 'source-over';
}

/** A pulsing gold ring around an object. */
function ring(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, now: number): void {
  const a = 0.55 + 0.35 * Math.sin(now / 260);
  g.strokeStyle = `rgba(255, 229, 148, ${a})`;
  g.lineWidth = 1;
  g.strokeRect(Math.round(x) - 1.5, Math.round(y) - 1.5, w + 3, h + 3);
  g.fillStyle = `rgba(255, 229, 148, ${a * 0.12})`;
  g.fillRect(Math.round(x) - 1, Math.round(y) - 1, w + 2, h + 2);
}

/** A small "!" bubble. */
function mark(g: CanvasRenderingContext2D, x: number, y: number): void {
  g.fillStyle = '#151120';
  g.fillRect(x - 4, y - 5, 9, 10);
  g.fillStyle = '#ffe594';
  g.fillRect(x - 3, y - 4, 7, 8);
  g.fillStyle = '#151120';
  g.fillRect(x, y - 3, 1, 4);
  g.fillRect(x, y + 2, 1, 1);
}
