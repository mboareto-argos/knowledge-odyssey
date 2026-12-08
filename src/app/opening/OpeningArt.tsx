import { useEffect, useRef, useState } from 'react';

import { CHRONICLER_BEAT_MS, chronicler, chroniclerAt } from '../../art/v2/opening/chronicler';
import { guideIcon, type GuideIconId } from '../../art/v2/opening/icons';
import { SCENE_H, SCENE_W } from '../../art/v2/opening/scenery';
import { TITLE_FRAME_MS, TITLE_FRAMES, titleVista } from '../../art/v2/opening/title';
import type { PixelBuffer } from '../../art/pixel';
import { PixelCanvas } from '../PixelArt';

/** The player asked for less motion: scenes and sprites hold still. */
export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Counts beats while mounted, unless motion is reduced (then it stays 0). */
function useBeat(ms: number, period: number): number {
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (reducedMotion()) return;
    const t = setInterval(() => setBeat((b) => (b + 1) % period), ms);
    return () => clearInterval(t);
  }, [ms, period]);
  return beat;
}

const paint = (c: HTMLCanvasElement | null, buf: PixelBuffer) =>
  c?.getContext('2d')?.putImageData(new ImageData(buf.toRGBA() as Uint8ClampedArray<ArrayBuffer>, buf.width, buf.height), 0, 0);

/**
 * The vista's scale: the smallest whole scale that spans the screen's width.
 * It stands on the bottom edge; on a tall screen the night sky above it is
 * continued in its own top colour, and on a short one its top is cut.
 */
export const coverScale = (w: number) => Math.max(1, Math.ceil(w / SCENE_W));

/**
 * The title's vista (ADR 0030) behind the opening: the six worlds at dusk, at
 * the smallest whole scale that spans the screen, standing on its bottom edge. Clouds, the camp's
 * beacon and the worlds' lights move unless motion is reduced.
 */
export function TitleVista() {
  const ref = useRef<HTMLCanvasElement>(null);
  const frame = useBeat(TITLE_FRAME_MS, TITLE_FRAMES);
  const [scale, setScale] = useState(() => coverScale(innerWidth));
  useEffect(() => {
    const on = () => setScale(coverScale(innerWidth));
    addEventListener('resize', on);
    return () => removeEventListener('resize', on);
  }, []);
  useEffect(() => paint(ref.current, titleVista(frame)), [frame]);
  return (
    <div className="opening-vista" aria-hidden="true">
      <canvas ref={ref} width={SCENE_W} height={SCENE_H} className="pixel" style={{ width: SCENE_W * scale, height: SCENE_H * scale }} />
    </div>
  );
}

/** The Chronicler, breathing, blinking and turning a page; standing still when motion is reduced. */
export function ChroniclerSprite({ scale, className }: { scale: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const beat = useBeat(CHRONICLER_BEAT_MS, 1 << 16);
  const buf = reducedMotion() ? chronicler() : chroniclerAt(beat);
  useEffect(() => paint(ref.current, buf), [buf]);
  return <canvas ref={ref} width={buf.width} height={buf.height} className={`pixel ${className ?? ''}`} style={{ width: buf.width * scale, height: buf.height * scale }} aria-hidden="true" />;
}

/** A guide page's icon. */
export function GuideIcon({ id, scale = 2 }: { id: GuideIconId; scale?: number }) {
  return <PixelCanvas buf={guideIcon(id)} scale={scale} className="guide-icon" />;
}
