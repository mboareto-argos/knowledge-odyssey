import { expect, test as base, type Page } from '@playwright/test';

import { demoCompleteCurrent, demoJournal, type DemoScenario } from '../src/app/demo';
import { EFFECTS_RATE } from '../src/audio/effects';
import { JOURNEY } from '../src/content/journey';
import { EMPTY_JOURNAL, fold, type Journal } from '../src/domain/journal';
import { worldUnlocked } from '../src/domain/progress';
import { KEYS, writeSave } from '../src/persistence/save';
import { MUSIC_RATE } from '../src/audio/music';
import { loopSeconds, THEMES } from '../src/audio/score';
import { EFFECT_IDS, effectSeconds, SFX } from '../src/audio/sfx';

/**
 * Every smoke test fails on an uncaught error or a console error, wherever it
 * happens: a page can look right and still be broken underneath.
 */
export const test = base.extend<{ errors: string[]; tours: boolean; sound: 'on' | 'off' }>({
  /**
   * The Chronicler's tours (ADR 0030) dim the screen until skipped. Tests that
   * are not about them start with both marked seen; `test.use({ tours: true })` keeps them.
   */
  tours: [false, { option: true }],
  /**
   * The game's sound is muted in tests (stored as the opening's old setting,
   * which also covers its migration, ADR 0032); `test.use({ sound: 'on' })` lets it play.
   */
  sound: ['off', { option: true }],
  page: async ({ page, tours, sound }, use) => {
    const prefs = { ...(tours ? {} : { tourMap: true, tourRoom: true }), sound };
    await page.addInitScript((p) => localStorage.getItem('knowledge-odyssey:prefs') ?? localStorage.setItem('knowledge-odyssey:prefs', p), JSON.stringify(prefs));
    await use(page);
  },
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
      await use(errors);
      expect(errors, 'errors on the page').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** The journey map's canvas, which takes the keyboard. */
export const mapCanvas = (page: Page) => page.locator('canvas[aria-roledescription="map"]');

/** How many distinct colours a canvas shows on a coarse grid: a blank or failed canvas shows one. */
export function canvasColours(page: Page, selector: string): Promise<number> {
  return page.locator(selector).evaluate((c: HTMLCanvasElement) => {
    const g = c.getContext('2d');
    if (!g || !c.width || !c.height) return 0;
    const { data } = g.getImageData(0, 0, c.width, c.height);
    const seen = new Set<number>();
    const step = Math.max(1, Math.floor((c.width * c.height) / 4000));
    for (let i = 0; i < c.width * c.height; i += step) seen.add((data[i * 4]! << 16) | (data[i * 4 + 1]! << 8) | data[i * 4 + 2]!);
    return seen.size;
  });
}

/** The opening over the map (ADR 0030): the title, then the prologue and the name for a new journey. */
export const opening = (page: Page) => page.locator('.opening');

/** Pass the title: Continue when there is progress, otherwise a new journey under the default name, the prologue skipped. */
export async function passTitle(page: Page) {
  const o = opening(page);
  await expect(o.getByRole('heading', { name: 'The Knowledge Odyssey' })).toBeVisible();
  const resume = o.getByRole('button', { name: /^Continue/ });
  if (await resume.count()) await resume.click();
  else {
    await o.getByRole('button', { name: 'New journey' }).click();
    await o.getByRole('button', { name: 'Skip' }).click();
    await o.getByRole('textbox').press('Enter');
    await o.getByRole('button', { name: 'Skip' }).click();
  }
  await expect(o).toBeHidden();
}

/** A journey that has just opened a world: the demo's "complete the current place", over and over. */
function journeyTo(world: string): Journal {
  let j = EMPTY_JOURNAL;
  for (let i = 0; i < 60 && !worldUnlocked(JOURNEY, fold(JOURNEY, j).progress, world); i++) j = demoCompleteCurrent(JOURNEY, j);
  if (!worldUnlocked(JOURNEY, fold(JOURNEY, j).progress, world)) throw new Error(`Could not reach ${world}`);
  return j;
}

/**
 * Start with a saved journey, saved as the player's own (the demo bar is in
 * development only): a demo's progress, or one that has just opened a world.
 */
export async function seedSave(page: Page, from: DemoScenario | { opened: string }) {
  const items = new Map<string, string>();
  const store = { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v), removeItem: (k: string) => void items.delete(k) };
  const journal = typeof from === 'string' ? demoJournal(JOURNEY, from) : journeyTo(from.opened);
  writeSave(store, { name: 'Tester', journal }, new Date('2026-12-01T12:00:00Z'));
  const save = items.get(KEYS.save)!;
  await page.addInitScript(([k, v]) => localStorage.getItem(k) ?? localStorage.setItem(k, v), [KEYS.save, save] as const);
}

/** Load the app and pass its title. */
export async function enterGame(page: Page, path = '/') {
  await page.goto(path);
  await passTitle(page);
}

/** Open a world (World 01 unless another is named) from the world strip and pick, with the arrow keys, a place whose room can be entered. Returns its Enter button. */
export async function pickFirstRoom(page: Page, world = 1) {
  await page.getByRole('navigation', { name: 'Worlds' }).getByRole('button', { name: new RegExp(`^World ${world}:`) }).click();
  const map = mapCanvas(page);
  await map.focus();
  const enter = page.locator('.panel .enter-interior');
  // A walk that passes a room on World 01 early and on World 02 later (its rooms sit behind its first places).
  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowDown']) {
    await map.press(key);
    // The panel follows the selection within a moment; a place without a room has no Enter button at all.
    if (await enter.isEnabled({ timeout: 400 }).catch(() => false)) break;
  }
  await expect(enter).toBeEnabled();
  return enter;
}

/** Pick a place whose room can be entered (see pickFirstRoom), and enter it. Returns the room. */
export async function openFirstRoom(page: Page) {
  await (await pickFirstRoom(page)).click();
  const room = page.locator('.interior[role="dialog"]');
  await expect(room).toBeVisible();
  await expect(room.locator('#interior-title')).not.toBeEmpty();
  return room;
}

/** What the stand-in AudioContext was asked to do: music loops and effects, started and stopped, and any sound decoded from a file or music dipped low (there should be none). */
export interface AudioLog {
  made: number;
  starts: number;
  stops: number;
  voices: number;
  cuts: number;
  ducks: number;
  /** The effects played, by name ("a|b" when two last exactly as long). */
  effects: string[];
  /** The music loops started, by theme ("overworld" for any version of "The six worlds"). */
  music: string[];
}

/** Each effect's rendered length, to tell them apart in the stand-in context. */
const EFFECT_BY_LENGTH: Record<number, string> = {};
for (const id of EFFECT_IDS) {
  const n = Math.ceil(effectSeconds(SFX[id]) * EFFECTS_RATE);
  EFFECT_BY_LENGTH[n] = EFFECT_BY_LENGTH[n] ? `${EFFECT_BY_LENGTH[n]}|${id}` : id;
}

/**
 * The music's themes, known by their loop's length: each theme's is its own,
 * but a theme's versions (a guardian's fight of its room's) share theirs and
 * are told apart by loudness, the fight's drums making it the louder.
 */
const THEME_BY_LENGTH: Record<number, string[]> = {};
for (const [id, t] of Object.entries(THEMES)) {
  const n = Math.round(loopSeconds(t) * MUSIC_RATE);
  const same = (THEME_BY_LENGTH[n] ??= []);
  if (same.length && !same.some((o) => THEMES[o as keyof typeof THEMES].versionOf === id || t.versionOf === o)) throw new Error(`Themes ${same[0]} and ${id} loop for as long: give one another tempo, or the smoke tests cannot tell them apart`);
  same.push(id);
}

/** A stand-in AudioContext that counts what it is asked to do: the tests need no speakers. */
export async function fakeAudio(page: Page): Promise<() => Promise<AudioLog>> {
  await page.addInitScript(({ rate, names, themes }) => {
    const log = { made: 0, starts: 0, stops: 0, voices: 0, cuts: 0, ducks: 0, effects: [] as string[], music: [] as string[] };
    (window as unknown as { __audio: typeof log }).__audio = log;
    /** The loudness of each loop rendered, by length: of two versions that loop for as long, the quieter is the first (the room), the louder the next (the fight). */
    const rendered: Record<number, number[]> = {};
    const theme = (b: { length: number; loudness: number }) => {
      const ids = themes[b.length];
      if (!ids) return `? ${b.length}`;
      if (ids.length === 1) return ids[0]!;
      const levels = [...new Set(rendered[b.length])].sort((x, y) => x - y);
      // Until both versions were rendered, the one there is cannot be told apart.
      return levels.length === ids.length ? ids[levels.indexOf(b.loudness)]! : ids.join('|');
    };
    const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime: (v: number) => v < 0.05 && v > 0 && log.ducks++ });
    class FakeContext {
      state = 'running';
      currentTime = 0;
      destination = {};
      constructor() {
        log.made++;
      }
      async resume() {
        this.state = 'running';
      }
      async suspend() {
        this.state = 'suspended';
      }
      async decodeAudioData(data: ArrayBuffer) {
        if (data.byteLength < 1000) throw new Error('not audio');
        return { duration: 2, length: 96000, decoded: true };
      }
      createGain() {
        return { gain: param(), connect() {}, context: this };
      }
      createDynamicsCompressor() {
        return { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect() {} };
      }
      createBuffer(_c: number, length: number, sampleRate: number) {
        const b = { length, sampleRate, loudness: 0, copyToChannel(x: Float32Array) {
          let e = 0;
          for (let i = 0; i < x.length; i += 7) e += x[i]! * x[i]!;
          b.loudness = e;
          (rendered[length] ??= []).push(e);
        } };
        return b;
      }
      createBufferSource() {
        // Music loops; a sound decoded from a file (none now); an effect was rendered at the effects' rate.
        const s = {
          buffer: null as null | { length: number; sampleRate?: number; decoded?: boolean; loudness?: number },
          loop: false,
          onended: null,
          playbackRate: param(),
          connect() {},
          start: () => (s.loop ? (log.starts++, log.music.push(theme(s.buffer as { length: number; loudness: number }))) : s.buffer?.decoded ? log.voices++ : s.buffer?.sampleRate === rate && log.effects.push(names[s.buffer.length] ?? `? ${s.buffer.length}`)),
          stop: () => (s.loop ? log.stops++ : log.cuts++),
        };
        return s;
      }
    }
    Object.defineProperty(window, 'AudioContext', { value: FakeContext, configurable: true });
  }, { rate: EFFECTS_RATE, names: EFFECT_BY_LENGTH, themes: THEME_BY_LENGTH });
  return () => page.evaluate(() => (window as unknown as { __audio: AudioLog }).__audio);
}
