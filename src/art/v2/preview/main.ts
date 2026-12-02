import '@fontsource/pixelify-sans/700.css';
import '@fontsource/silkscreen/400.css';
import './style.css';

import { buildOverworld } from '../overworld';
import { REGIONS } from '../regions';
import { createLiveView, type LiveView } from './live';

/**
 * Style sample v2: the two map levels. Overworld ⇄ region, with pan, integer
 * zoom and a dive transition when entering a world.
 */
type ViewId = string;
const BUILDERS: Record<ViewId, () => LiveView> = {
  overworld: () => createLiveView(buildOverworld()),
  ...Object.fromEntries(Object.entries(REGIONS).map(([id, build]) => [id, () => createLiveView(build())])),
};
const cache = new Map<ViewId, LiveView>();
const stage = document.getElementById('stage')!;
const tip = document.getElementById('tip')!;
const zoomLabel = document.getElementById('zoom-label')!;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

let current: LiveView;
let currentId: ViewId = 'overworld';
let scale = 2;
let ox = 0;
let oy = 0;

function view(id: ViewId): LiveView {
  let v = cache.get(id);
  if (!v) {
    v = BUILDERS[id]!();
    cache.set(id, v);
  }
  return v;
}

function clampPan() {
  const vw = stage.clientWidth;
  const vh = stage.clientHeight;
  const w = current.width * scale;
  const h = current.height * scale;
  ox = w <= vw ? (vw - w) / 2 : Math.min(0, Math.max(vw - w, ox));
  oy = h <= vh ? (vh - h) / 2 : Math.min(0, Math.max(vh - h, oy));
}

function apply() {
  clampPan();
  current.canvas.style.width = `${current.width * scale}px`;
  current.canvas.style.height = `${current.height * scale}px`;
  current.canvas.style.transform = `translate(${Math.round(ox)}px, ${Math.round(oy)}px)`;
  zoomLabel.textContent = `${scale}×`;
}

function defaultScale(v: LiveView) {
  return Math.max(1, Math.min(4, Math.ceil(stage.clientWidth / v.width)));
}

function show(id: ViewId, focus?: { x: number; y: number }) {
  const next = view(id);
  stage.replaceChildren(next.canvas);
  current = next;
  currentId = id;
  scale = defaultScale(next);
  const fx = focus?.x ?? next.width / 2;
  const fy = focus?.y ?? next.height / 2;
  ox = stage.clientWidth / 2 - fx * scale;
  oy = stage.clientHeight / 2 - fy * scale;
  apply();
  document.querySelectorAll<HTMLButtonElement>('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.view === id));
  next.canvas.classList.add('entering');
  requestAnimationFrame(() => next.canvas.classList.remove('entering'));
  if (reducedMotion) next.tick(0);
}

/** Zoom into a point of the overworld, then swap to the region. */
function dive(id: ViewId, at: { x: number; y: number }) {
  if (reducedMotion) return show(id);
  const c = current.canvas;
  const s = 4;
  c.classList.add('diving');
  const tx = stage.clientWidth / 2 - at.x * scale * s;
  const ty = stage.clientHeight / 2 - at.y * scale * s;
  c.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
  setTimeout(() => {
    c.classList.remove('diving');
    show(id);
  }, 600);
}

function toScene(clientX: number, clientY: number) {
  const r = stage.getBoundingClientRect();
  return { x: (clientX - r.left - ox) / scale, y: (clientY - r.top - oy) / scale };
}

// ── Input ──
let drag: { x: number; y: number; ox: number; oy: number; moved: boolean } | null = null;
stage.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, ox, oy, moved: false };
  try {
    stage.setPointerCapture(e.pointerId);
  } catch {
    // Synthetic pointers have no capture target; dragging still works without it.
  }
  stage.classList.add('dragging');
});
stage.addEventListener('pointermove', (e) => {
  if (drag) {
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
    ox = drag.ox + dx;
    oy = drag.oy + dy;
    apply();
    return;
  }
  const p = toScene(e.clientX, e.clientY);
  const hit = current.pick(p.x, p.y);
  if (hit) {
    tip.hidden = false;
    tip.innerHTML = `<small>${hit.state ?? ''}</small>${hit.label}`;
    tip.style.left = `${e.clientX + 14}px`;
    tip.style.top = `${e.clientY + 14}px`;
    stage.style.cursor = 'pointer';
  } else {
    tip.hidden = true;
    stage.style.cursor = '';
  }
});
stage.addEventListener('pointerup', (e) => {
  const wasClick = drag && !drag.moved;
  drag = null;
  stage.classList.remove('dragging');
  if (!wasClick || currentId !== 'overworld') return;
  // Every world can be previewed here, locked or not.
  const p = toScene(e.clientX, e.clientY);
  const hit = current.pick(p.x, p.y);
  if (hit && hit.id in BUILDERS) dive(hit.id, p);
});
stage.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    zoomAt(e.deltaY < 0 ? 1 : -1, e.clientX, e.clientY);
  },
  { passive: false },
);

function zoomAt(dir: number, cx = stage.clientWidth / 2, cy = stage.clientHeight / 2) {
  const next = Math.max(1, Math.min(5, scale + dir));
  if (next === scale) return;
  const p = toScene(cx, cy);
  scale = next;
  const r = stage.getBoundingClientRect();
  ox = cx - r.left - p.x * scale;
  oy = cy - r.top - p.y * scale;
  apply();
}

document.querySelectorAll<HTMLButtonElement>('.zoom button').forEach((b) => (b.onclick = () => zoomAt(Number(b.dataset.zoom))));
document.querySelectorAll<HTMLButtonElement>('.tabs button').forEach((b) => (b.onclick = () => show(b.dataset.view as ViewId)));
addEventListener('keydown', (e) => {
  const step = 48;
  if (e.key === 'Escape') show('overworld');
  else if (e.key === 'ArrowLeft') ox += step;
  else if (e.key === 'ArrowRight') ox -= step;
  else if (e.key === 'ArrowUp') oy += step;
  else if (e.key === 'ArrowDown') oy -= step;
  else if (e.key === '+' || e.key === '=') return zoomAt(1);
  else if (e.key === '-') return zoomAt(-1);
  else return;
  apply();
});
addEventListener('resize', apply);

show('overworld');
// The stage is measured before styles settle in dev; size the first view again once they have.
addEventListener('load', () => currentId === 'overworld' && show('overworld'));
const t0 = performance.now();
function loop(now: number) {
  current.tick(Math.max(0, now - t0));
  if (!reducedMotion) requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
