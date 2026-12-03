import { useEffect, useRef } from 'react';

import { itemIcon } from '../art/v2/gear';
import { glyph, slotOutline, type GlyphName } from '../art/v2/ui';
import type { GearSlot } from '../content/items';
import type { PixelBuffer } from '../art/pixel';

/** A pixel-art buffer drawn crisp at an integer scale. */
export function PixelCanvas({ buf, scale, className, label }: { buf: PixelBuffer; scale: number; className?: string; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    c.getContext('2d')!.putImageData(new ImageData(buf.toRGBA() as Uint8ClampedArray<ArrayBuffer>, buf.width, buf.height), 0, 0);
  }, [buf]);
  return (
    <canvas
      ref={ref}
      width={buf.width}
      height={buf.height}
      className={`pixel ${className ?? ''}`}
      style={{ width: buf.width * scale, height: buf.height * scale }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

/** An item's icon, or its silhouette while it is not held. */
export function ItemIcon({ look, held = true, scale = 3 }: { look: string; held?: boolean; scale?: number }) {
  return <PixelCanvas buf={itemIcon(look, held)} scale={scale} className="item-icon" />;
}

/** A menu glyph (tabs, stats, skill groups), on the item icons' pixel grid. */
export function Glyph({ name, scale = 2, className }: { name: GlyphName; scale?: number; className?: string }) {
  return <PixelCanvas buf={glyph(name)} scale={scale} className={`glyph ${className ?? ''}`} />;
}

/** The dim outline of an empty gear slot. */
export function SlotOutline({ slot, scale = 4 }: { slot: GearSlot; scale?: number }) {
  return <PixelCanvas buf={slotOutline(slot)} scale={scale} className="slot-outline" />;
}
