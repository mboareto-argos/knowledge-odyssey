import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource/silkscreen/400.css';
import './art-bible.css';

import { PALETTE, type Ramp } from '../palette';
import type { PixelBuffer } from '../pixel';
import { draw, pixelCanvas, toCanvas } from '../render';
import { buildCharacter, CHAR_H, CHAR_W } from '../sprites/character';
import { buildNodeArt, NODE_STATES, type NodeVisualState } from '../sprites/nodes';
import { paintTree } from '../sprites/props';
import { NODE_KINDS, NODE_SIZE, type NodeKind } from '../sprites/structures';
import { THEME_IDS, THEMES, type Ramp3, type WorldThemeId } from '../themes';
import { createVignette } from './vignette';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const tickers: ((t: number) => void)[] = [];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function section(title: string, kicker: string, lead: string): HTMLElement {
  const s = el('section', 'section');
  s.append(el('p', 'kicker', kicker), el('h2', '', title), el('p', 'lead', lead));
  document.querySelector('main')!.append(s);
  return s;
}

const hexOf = (code: string) => PALETTE.find((p) => p.code === code)!.hex;

function rampSwatch(label: string, r: Ramp3 | readonly string[]): HTMLElement {
  const row = el('div', 'ramp');
  row.append(el('span', 'ramp-label', label));
  const chips = el('span', 'ramp-chips');
  for (const c of r) {
    const chip = el('i');
    chip.style.background = hexOf(c);
    chip.title = c;
    chips.append(chip);
  }
  row.append(chips);
  return row;
}

/** A canvas that cycles a list of frames. */
function animated(frames: readonly PixelBuffer[], scale: number, ms: number, pad = 0): HTMLCanvasElement {
  const w = frames[0]!.width + pad * 2;
  const h = frames[0]!.height + pad * 2;
  const { canvas, ctx } = pixelCanvas(w, h, scale);
  tickers.push((t) => {
    ctx.clearRect(0, 0, w, h);
    draw(ctx, frames[Math.floor(t / ms) % frames.length]!, pad, pad);
  });
  return canvas;
}

// ───────────────────────────── Palette ─────────────────────────────

{
  const s = section(
    'Master palette',
    '01 · Colour',
    `${PALETTE.length - 1} colours, one rule: shadows lean violet, light leans warm. Every pixel in the game is one of these.`,
  );
  const groups = new Map<Ramp, typeof PALETTE[number][]>();
  for (const p of PALETTE) {
    if (p.ramp === 'none') continue;
    groups.set(p.ramp, [...(groups.get(p.ramp) ?? []), p]);
  }
  const grid = el('div', 'palette');
  for (const [ramp, entries] of groups) {
    const g = el('div', 'palette-group');
    g.append(el('h3', '', ramp));
    for (const e of entries) {
      const sw = el('div', 'swatch');
      const chip = el('i');
      chip.style.background = e.hex;
      sw.append(chip, el('code', '', e.code), el('span', '', e.name), el('small', '', e.hex));
      g.append(sw);
    }
    grid.append(g);
  }
  s.append(grid);
}

// ───────────────────────────── Worlds ─────────────────────────────

{
  const s = section(
    'Six worlds, one hand',
    '02 · Worlds',
    'Each world swaps material ramps on the same painters: same silhouettes, different matter. These are live slices of each world, composed the way the overworld will be.',
  );
  const grid = el('div', 'worlds');
  THEME_IDS.forEach((id, i) => {
    const t = THEMES[id];
    const card = el('article', 'world');
    const head = el('header');
    head.append(el('span', 'world-no', `World 0${i + 1}`), el('h3', '', t.label), el('p', '', t.mood));
    const v = createVignette(t, 1000 + i * 77, 2);
    tickers.push(v.tick);
    const frame = el('div', 'world-frame');
    frame.append(v.canvas);
    const ramps = el('div', 'ramps');
    ramps.append(
      rampSwatch('wall', t.wall),
      rampSwatch('roof', t.roof),
      rampSwatch('accent', t.accent),
      rampSwatch('glow', t.glow),
      rampSwatch('ground', t.ground),
      rampSwatch('path', t.path),
    );
    card.append(head, frame, ramps);
    grid.append(card);
  });
  s.append(grid);
}

// ───────────────────────────── Character ─────────────────────────────

{
  const s = section(
    'The Explorer',
    '03 · Character',
    `${CHAR_W}×${CHAR_H} px. Straw hat, crimson scarf, teal field coat, a pack full of notes. Body and legs are authored apart, so every cycle stays on-model.`,
  );
  const hero = buildCharacter();
  const row = el('div', 'anims');
  const add = (label: string, frames: readonly PixelBuffer[], ms: number) => {
    const f = el('figure');
    f.append(animated(frames, 4, ms, 2), el('figcaption', '', label));
    row.append(f);
  };
  add('idle', hero.idle.down, 520);
  add('walk ↓', hero.walk.down, 140);
  add('walk ↑', hero.walk.up, 140);
  add('walk →', hero.walk.right, 140);
  add('walk ←', hero.walk.left, 140);
  add('celebrate', hero.celebrate, 220);
  add('victory', hero.victory, 300);
  s.append(row);
}

// ───────────────────────────── Nodes × states ─────────────────────────────

const KIND_LABEL: Record<NodeKind, string> = {
  main: 'Main Quest',
  side: 'Side Quest',
  discovery: 'Discovery',
  challenge: 'Challenge',
  checkpoint: 'Checkpoint',
  boss: 'Boss Fight',
};
const STATE_LABEL: Record<NodeVisualState, string> = {
  locked: 'Locked',
  available: 'Available',
  inProgress: 'In Progress',
  completed: 'Completed',
  mastered: 'Mastered',
};

{
  const s = section(
    'Places, not pins',
    '04 · Map nodes',
    'Every node type is a structure with its own silhouette. State reads from light and a badge: dark silhouette → beacon → planted pennant → lit windows and seal → gold and starlight.',
  );
  const picker = el('div', 'picker');
  const table = el('div', 'nodes');
  const staticTickers = tickers.length;
  s.append(picker, table);

  const render = (id: WorldThemeId) => {
    table.replaceChildren();
    table.append(el('span'));
    for (const st of NODE_STATES) table.append(el('span', 'col-head', STATE_LABEL[st]));
    for (const kind of NODE_KINDS) {
      table.append(el('span', 'row-head', KIND_LABEL[kind]));
      for (const st of NODE_STATES) {
        const art = buildNodeArt(kind, THEMES[id], st);
        const size = NODE_SIZE[kind];
        const pad = 10;
        const { canvas, ctx } = pixelCanvas(48 + pad, 48 + pad, 2);
        const ox = Math.floor((48 + pad - size) / 2);
        const oy = 48 + pad - size - 2;
        tickers.push((t) => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          draw(ctx, art.frames[Math.floor(t / 160) % art.frames.length]!, ox, oy);
          if (art.badge) {
            const bob = art.badge.bob ? Math.round(Math.sin(t / 260) * 1.5) : 0;
            draw(ctx, art.badge.frames[Math.floor(t / 450) % art.badge.frames.length]!, ox + art.badge.dx, oy + art.badge.dy + bob);
          }
        });
        const cell = el('div', `cell state-${st}`);
        cell.append(canvas);
        table.append(cell);
      }
    }
  };

  THEME_IDS.forEach((id, i) => {
    const b = el('button', i === 0 ? 'active' : '', `W0${i + 1} ${THEMES[id].label.replace('The ', '')}`);
    b.onclick = () => {
      picker.querySelectorAll('button').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      tickers.length = staticTickers;
      render(id);
    };
    picker.append(b);
  });
  render('w1');
}

// ───────────────────────────── Flora ─────────────────────────────

{
  const s = section('Flora', '05 · Props', 'One tree per world. Trees, rocks and bushes are scattered by seed, never by hand, so the map stays consistent as it grows.');
  const row = el('div', 'anims');
  for (const id of THEME_IDS) {
    const f = el('figure');
    const { canvas, ctx } = pixelCanvas(40, 28, 4);
    ctx.drawImage(toCanvas(paintTree(THEMES[id].tree, 0)), 2, 2);
    ctx.drawImage(toCanvas(paintTree(THEMES[id].tree, 1)), 22, 2);
    f.append(canvas, el('figcaption', '', THEMES[id].tree));
    row.append(f);
  }
  s.append(row);
}

// ───────────────────────────── Rules ─────────────────────────────

{
  const s = section('Rules of the hand', '06 · Grammar', 'The constraints that keep the art coherent as it grows.');
  const ul = el('ul', 'rules');
  for (const r of [
    '16×16 tiles. Characters 16×24. Structures 32×32; bosses 48×48.',
    'Integer zoom only (2×, 3×, 4×). Nearest-neighbour, never smoothed.',
    'Light from the top-left. Left faces take the light tone, right faces the dark one.',
    'A 1px ink outline (#1a1626) around every sprite — never pure black.',
    'Shadows are violet-tinted and translucent; they belong to the ground, not the sprite.',
    'State is told twice: by light (dark → lit → gold) and by a badge. Never by colour alone.',
    'Ambient motion is slow and small: water glints, fire, clouds. Motion means "look here".',
    'Every sprite comes from the master palette by construction — painters cannot use other colours.',
  ])
    ul.append(el('li', '', r));
  s.append(ul);
}

// ───────────────────────────── Loop ─────────────────────────────

const start = performance.now();
function loop(now: number) {
  const t = Math.max(0, now - start);
  for (const f of tickers) f(t);
  if (!reducedMotion) requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
