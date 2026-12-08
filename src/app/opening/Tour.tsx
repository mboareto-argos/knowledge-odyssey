import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { CHRONICLER } from '../../content/opening';
import { interiorOf } from '../../content/interiors';
import { JOURNEY } from '../../content/journey';
import { mapPoint } from '../MapHost';
import { useApp } from '../store';
import { hud } from '../viewModel';
import { ChroniclerSprite } from './OpeningArt';
import { mapTour, roomTour, type TourStep, type TourTarget } from './tourSteps';

const MARGIN = 12;
/** How close to a place on the map the ring is drawn. */
const PLACE_RING = 18;

interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const visible = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
};

/** The box a step points at now, or null when it is not on screen (the bubble then stands centred). */
export function locate(t: TourTarget | null): Box | null {
  if (!t) return null;
  if ('place' in t) {
    const p = mapPoint.current?.(t.place);
    if (!p || p.x < 0 || p.y < 0 || p.x > innerWidth || p.y > innerHeight) return null;
    // Not under the top bar.
    const chrome = document.querySelector('.worlds')?.getBoundingClientRect().bottom ?? 0;
    if (p.y - PLACE_RING < chrome) return null;
    return { x: p.x - PLACE_RING, y: p.y - PLACE_RING, w: PLACE_RING * 2, h: PLACE_RING * 2 };
  }
  for (const alt of t.css) {
    const els = alt.map((sel) => [...document.querySelectorAll(sel)].find(visible));
    if (els.some((e) => !e)) continue;
    const rs = els.map((e) => e!.getBoundingClientRect());
    const x = Math.min(...rs.map((r) => r.left));
    const y = Math.min(...rs.map((r) => r.top));
    return { x, y, w: Math.max(...rs.map((r) => r.right)) - x, h: Math.max(...rs.map((r) => r.bottom)) - y };
  }
  return null;
}

/** Where the bubble goes: below the box if it fits, else above, else centred; and where its arrow points. */
export function placeBubble(box: Box | null, bubble: { w: number; h: number }, view: { w: number; h: number }): { x: number; y: number; arrow: { side: 'top' | 'bottom'; x: number } | null } {
  const centred = { x: (view.w - bubble.w) / 2, y: (view.h - bubble.h) / 2, arrow: null };
  if (!box) return centred;
  const x = Math.min(Math.max(MARGIN, box.x + box.w / 2 - bubble.w / 2), view.w - MARGIN - bubble.w);
  const ax = Math.min(Math.max(16, box.x + box.w / 2 - x), bubble.w - 16);
  if (box.y + box.h + MARGIN + bubble.h <= view.h - MARGIN) return { x, y: box.y + box.h + MARGIN, arrow: { side: 'top', x: ax } };
  if (box.y - MARGIN - bubble.h >= MARGIN) return { x, y: box.y - MARGIN - bubble.h, arrow: { side: 'bottom', x: ax } };
  return centred;
}

/**
 * The Chronicler's tour (ADR 0030): a bubble over the real HUD, one step at a
 * time, with Next and Skip (Escape skips). The rest of the screen is dimmed and
 * takes no clicks until the tour ends; it records nothing.
 */
export function Tour() {
  const tour = useApp((s) => s.tour);
  const interior = useApp((s) => s.interior);
  const ledger = useApp((s) => s.ledger);
  const name = useApp((s) => s.name);
  const steps = useMemo<TourStep[]>(() => {
    if (tour === 'map') return mapTour(JOURNEY, hud(JOURNEY, ledger, name).boss?.needed ?? 0);
    const def = tour === 'room' && interior ? interiorOf(interior) : null;
    return def ? roomTour(def) : [];
    // The steps are fixed once a tour starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tour, interior]);
  if (!tour || !steps.length) return null;
  return createPortal(<TourBubble key={`${tour}:${interior}`} steps={steps} room={tour === 'room'} />, document.body);
}

function TourBubble({ steps, room }: { steps: TourStep[]; room: boolean }) {
  const end = useApp((s) => s.endTour);
  const [at, setAt] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [ready, setReady] = useState(!room);
  const [size, setSize] = useState({ w: 320, h: 160 });
  const bubble = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const step = steps[at]!;

  // A place on the map is brought into view first.
  useEffect(() => {
    if (step.target && 'place' in step.target) mapPoint.focus?.(step.target.place);
  }, [step]);

  // Follow the target: the map's camera and the room's layout move under the bubble.
  useEffect(() => {
    const measure = () => {
      if (room && !document.querySelector('.interior .interior-dock')) return setReady(false);
      setReady(true);
      const b = locate(step.target);
      setBox((old) => (old && b && old.x === b.x && old.y === b.y && old.w === b.w && old.h === b.h ? old : b));
    };
    measure();
    const t = setInterval(measure, 200);
    addEventListener('resize', measure);
    return () => {
      clearInterval(t);
      removeEventListener('resize', measure);
    };
  }, [step, room]);

  useLayoutEffect(() => {
    const el = bubble.current;
    if (el) setSize((s) => (s.w === el.offsetWidth && s.h === el.offsetHeight ? s : { w: el.offsetWidth, h: el.offsetHeight }));
  });

  useEffect(() => {
    if (ready) next.current?.focus();
  }, [ready, at]);

  // Light the points a step names in the room's bar.
  useEffect(() => {
    if (!ready || !step.lit) return;
    const els = step.lit.flatMap((k) => [...document.querySelectorAll(`.interior-dock button[data-kind="${k}"]`)]);
    els.forEach((e) => e.classList.add('tour-lit'));
    return () => els.forEach((e) => e.classList.remove('tour-lit'));
  }, [step, ready]);

  useEffect(() => {
    // Escape skips the tour and nothing else: caught first, so the room under it is not left as well.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || useApp.getState().overlays.length) return;
      e.preventDefault();
      e.stopPropagation();
      end();
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, [end]);

  if (!ready) return null;
  const pos = placeBubble(box, size, { w: innerWidth, h: innerHeight });
  const last = at === steps.length - 1;
  return (
    <div className="tour" onClick={(e) => e.stopPropagation()}>
      {box ? <div className="tour-ring" style={{ left: box.x - 4, top: box.y - 4, width: box.w + 8, height: box.h + 8 }} /> : <div className="tour-dim" />}
      <div ref={bubble} className="tour-bubble" role="dialog" aria-label={`${CHRONICLER}: step ${at + 1} of ${steps.length}`} style={{ left: pos.x, top: pos.y }}>
        {pos.arrow && <i className={`tour-arrow ${pos.arrow.side}`} style={{ left: pos.arrow.x }} aria-hidden="true" />}
        <ChroniclerSprite scale={2} className="tour-portrait" />
        <span className="kicker">{CHRONICLER}</span>
        <p aria-live="polite">{step.text}</p>
        <div className="tour-controls">
          <span className="tour-count">
            {at + 1} / {steps.length}
          </span>
          {!last && (
            <button type="button" className="ghost" onClick={end}>
              Skip
            </button>
          )}
          <button ref={next} type="button" className="small-primary" onClick={() => (last ? end() : setAt(at + 1))}>
            {last ? 'Got it' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
