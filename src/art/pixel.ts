import { RGBA, TRANSPARENT, idx, shiftIndex } from './palette';

/** A colour argument: a palette code ('k', '4'…) or a raw palette index. */
export type Ink = string | number;

const toIndex = (c: Ink): number => (typeof c === 'number' ? c : idx(c));

/**
 * An indexed-colour pixel surface. All game art is painted into these and
 * only converted to RGBA at the very end, which keeps every sprite inside the
 * master palette by construction.
 */
export class PixelBuffer {
  readonly data: Uint8Array;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.data = new Uint8Array(width * height);
  }

  /** Build from rows of palette codes. All rows must share the same width. */
  static fromGrid(rows: readonly string[]): PixelBuffer {
    const h = rows.length;
    const w = rows[0]?.length ?? 0;
    const buf = new PixelBuffer(w, h);
    rows.forEach((row, y) => {
      if (row.length !== w) {
        throw new Error(`Grid row ${y} has width ${row.length}, expected ${w}: "${row}"`);
      }
      for (let x = 0; x < w; x++) buf.data[y * w + x] = idx(row[x]!);
    });
    return buf;
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  get(x: number, y: number): number {
    return this.inBounds(x, y) ? this.data[y * this.width + x]! : TRANSPARENT;
  }

  set(x: number, y: number, c: Ink): this {
    if (this.inBounds(x, y)) this.data[y * this.width + x] = toIndex(c);
    return this;
  }

  isSolid(x: number, y: number): boolean {
    return this.get(x, y) !== TRANSPARENT;
  }

  rect(x: number, y: number, w: number, h: number, c: Ink): this {
    const i = toIndex(c);
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, i);
    return this;
  }

  hline(x: number, y: number, len: number, c: Ink): this {
    return this.rect(x, y, len, 1, c);
  }

  vline(x: number, y: number, len: number, c: Ink): this {
    return this.rect(x, y, 1, len, c);
  }

  /** Filled ellipse inside the box (x, y, w, h). */
  ellipse(x: number, y: number, w: number, h: number, c: Ink): this {
    const i = toIndex(c);
    const rx = w / 2;
    const ry = h / 2;
    const cx = x + rx;
    const cy = y + ry;
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        const dx = (xx + 0.5 - cx) / rx;
        const dy = (yy + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(xx, yy, i);
      }
    }
    return this;
  }

  /** Two-colour checkerboard fill: the classic pixel-art dither. */
  dither(x: number, y: number, w: number, h: number, a: Ink, b: Ink): this {
    const ia = toIndex(a);
    const ib = toIndex(b);
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) this.set(xx, yy, (xx + yy) % 2 === 0 ? ia : ib);
    return this;
  }

  /** Replace only already-painted pixels inside a box (used for shading). */
  tint(x: number, y: number, w: number, h: number, from: Ink, to: Ink): this {
    const f = toIndex(from);
    const t = toIndex(to);
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) if (this.get(xx, yy) === f) this.set(xx, yy, t);
    return this;
  }

  /** Copy `src` onto this buffer; transparent source pixels are skipped. */
  blit(src: PixelBuffer, dx: number, dy: number, opts: { flipX?: boolean } = {}): this {
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        const sx = opts.flipX ? src.width - 1 - x : x;
        const v = src.data[y * src.width + sx]!;
        if (v !== TRANSPARENT) this.set(dx + x, dy + y, v);
      }
    }
    return this;
  }

  clone(): PixelBuffer {
    const b = new PixelBuffer(this.width, this.height);
    b.data.set(this.data);
    return b;
  }

  flipX(): PixelBuffer {
    const b = new PixelBuffer(this.width, this.height);
    return b.blit(this, 0, 0, { flipX: true });
  }

  /** Map colours through a code→code table. */
  recolor(map: Readonly<Record<string, string>>): PixelBuffer {
    const lut = new Map<number, number>();
    for (const [from, to] of Object.entries(map)) lut.set(idx(from), idx(to));
    const b = this.clone();
    for (let i = 0; i < b.data.length; i++) {
      const v = lut.get(b.data[i]!);
      if (v !== undefined) b.data[i] = v;
    }
    return b;
  }

  /**
   * Add a 1px outline around every solid pixel (4-neighbourhood).
   * Pixels already painted are never overwritten.
   */
  outline(c: Ink = 'k'): PixelBuffer {
    const i = toIndex(c);
    const out = new PixelBuffer(this.width, this.height);
    out.data.set(this.data);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.isSolid(x, y)) continue;
        if (
          this.isSolid(x - 1, y) ||
          this.isSolid(x + 1, y) ||
          this.isSolid(x, y - 1) ||
          this.isSolid(x, y + 1)
        ) {
          out.set(x, y, i);
        }
      }
    }
    return out;
  }

  /** Flatten every solid pixel to `fill`, keeping outline-coloured pixels as `edge`. */
  silhouette(fill: Ink, edge: Ink, outlineCode: Ink = 'k'): PixelBuffer {
    const f = toIndex(fill);
    const e = toIndex(edge);
    const o = toIndex(outlineCode);
    const b = this.clone();
    for (let n = 0; n < b.data.length; n++) {
      const v = b.data[n]!;
      if (v === TRANSPARENT) continue;
      b.data[n] = v === o ? e : f;
    }
    return b;
  }

  /** Pad the canvas, keeping content anchored at (offX, offY). */
  pad(width: number, height: number, offX: number, offY: number): PixelBuffer {
    return new PixelBuffer(width, height).blit(this, offX, offY);
  }

  countSolid(): number {
    let n = 0;
    for (const v of this.data) if (v !== TRANSPARENT) n++;
    return n;
  }

  /** Build from rows with a per-sprite legend (char → colour name). '.' is transparent. */
  static fromLegend(rows: readonly string[], legend: Readonly<Record<string, string>>): PixelBuffer {
    const h = rows.length;
    const w = Math.max(...rows.map((r) => r.length));
    const buf = new PixelBuffer(w, h);
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x]!;
        if (ch === '.' || ch === ' ') continue;
        const name = legend[ch];
        if (!name) throw new Error(`Legend has no entry for "${ch}"`);
        buf.set(x, y, name);
      }
    });
    return buf;
  }

  /** Move an existing pixel along its ramp (lighten > 0, darken < 0). */
  shift(x: number, y: number, delta: number): this {
    if (!this.inBounds(x, y)) return this;
    const i = y * this.width + x;
    const v = this.data[i]!;
    if (v !== TRANSPARENT) this.data[i] = shiftIndex(v, delta);
    return this;
  }

  shiftRect(x: number, y: number, w: number, h: number, delta: number): this {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.shift(xx, yy, delta);
    return this;
  }

  /**
   * Selective outline ("sel-out"): every transparent pixel touching the
   * sprite takes a dark tone *of the colour it touches* instead of one ink
   * colour. Bottom/right edges go darker than top/left ones, so the outline
   * itself carries the light direction.
   */
  selout(opts: { top?: number; bottom?: number; min?: number } = {}): PixelBuffer {
    const top = opts.top ?? -2;
    const bottom = opts.bottom ?? -4;
    const out = this.clone();
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.isSolid(x, y)) continue;
        // Prefer the neighbour below/right (we're on its top/left edge) last.
        const below = this.get(x, y + 1);
        const above = this.get(x, y - 1);
        const left = this.get(x - 1, y);
        const right = this.get(x + 1, y);
        let src = 0;
        let delta = top;
        if (above) (src = above), (delta = bottom);
        else if (left) (src = left), (delta = bottom + 1);
        else if (right) (src = right), (delta = top);
        else if (below) (src = below), (delta = top);
        if (!src) continue;
        let c = shiftIndex(src, delta);
        if (opts.min !== undefined && c === src) c = opts.min;
        out.data[y * this.width + x] = c;
      }
    }
    return out;
  }

  /** Bottom-heavy ambient occlusion: darken the lowest `rows` solid rows. */
  footShade(rows = 2, delta = -1): this {
    for (let x = 0; x < this.width; x++) {
      let seen = 0;
      for (let y = this.height - 1; y >= 0 && seen < rows; y--) {
        if (this.isSolid(x, y)) {
          this.shift(x, y, delta);
          seen++;
        }
      }
    }
    return this;
  }

  /** RGBA bytes for ImageData / texture upload. */
  toRGBA(): Uint8ClampedArray {
    const out = new Uint8ClampedArray(this.width * this.height * 4);
    for (let i = 0; i < this.data.length; i++) {
      const c = RGBA[this.data[i]!]!;
      out[i * 4] = c[0];
      out[i * 4 + 1] = c[1];
      out[i * 4 + 2] = c[2];
      out[i * 4 + 3] = c[3];
    }
    return out;
  }
}
