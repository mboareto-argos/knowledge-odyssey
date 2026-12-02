import type { PixelBuffer } from './pixel';

/**
 * Browser-side conversion of indexed pixel buffers into canvases. Kept apart
 * from the painters so all art code stays testable in Node.
 */
const cache = new WeakMap<PixelBuffer, HTMLCanvasElement>();

export function toCanvas(buf: PixelBuffer): HTMLCanvasElement {
  const hit = cache.get(buf);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = buf.width;
  c.height = buf.height;
  const ctx = c.getContext('2d')!;
  const img = new ImageData(buf.toRGBA() as Uint8ClampedArray<ArrayBuffer>, buf.width, buf.height);
  ctx.putImageData(img, 0, 0);
  cache.set(buf, c);
  return c;
}

/** A crisp, integer-scaled display canvas. */
export function pixelCanvas(width: number, height: number, scale: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.style.width = `${width * scale}px`;
  canvas.style.height = `${height * scale}px`;
  canvas.style.imageRendering = 'pixelated';
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

export function draw(ctx: CanvasRenderingContext2D, buf: PixelBuffer, x: number, y: number): void {
  ctx.drawImage(toCanvas(buf), Math.round(x), Math.round(y));
}

/** Soft contact shadow under a sprite. */
export function shadow(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(26, 22, 38, 0.32)';
  ctx.beginPath();
  ctx.ellipse(Math.round(cx), Math.round(cy), rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
