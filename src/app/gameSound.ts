import { useEffect } from 'react';

import { effectFor, effects, type Surface } from '../audio/effects';
import { music, overworldTrack, type TrackId } from '../audio/music';
import type { EffectId } from '../audio/sfx';
import { effectsOn, musicOn } from '../audio/sound';
import { JOURNEY } from '../content/journey';
import { worldUnlocked } from '../domain/progress';
import { hasProgress } from './opening/flow';
import { themeFor } from './opening/Sound';
import { useApp } from './store';

/** The overworld's theme as heard with the worlds open in this progress (a demo's included). */
export const mapTrack = (s: State): TrackId => overworldTrack(JOURNEY.worlds.filter((w) => worldUnlocked(JOURNEY, s.progress, w.id)).map((w) => w.n));

/**
 * The music that will follow the opening: on the title of a journey under
 * way, what continuing it finds; otherwise a new journey's, which begins in
 * World 1.
 */
export function afterOpening(s: State): TrackId | null {
  if (!s.opening) return null;
  const on = { ...s, opening: null };
  const goingOn = s.opening.step === 'title' && hasProgress(s.demo && s.real ? s.real : s);
  return musicTrack(goingOn ? on : { ...on, view: JOURNEY.worlds[0]!.id, interior: null, bossFight: null });
}

/** Each world's map theme, as the stages of docs/proposals/game-audio.md bring them. */
const WORLD_THEME: Readonly<Record<string, TrackId>> = { w1: 'world1', w2: 'world2', w3: 'world3', w4: 'world4', w5: 'world5', w6: 'world6' };
/** Each room's variation of its world's theme. */
const ROOM_THEME: Readonly<Record<string, TrackId>> = {
  'w1-camp': 'camp1',
  'w1-library': 'library1',
  'w1-observatory': 'observatory1',
  'w1-cottage': 'cottage1',
  'w1-stones': 'stones1',
  'w1-yard': 'yard1',
  'w1-guardian': 'guardian1',
  'w2-camp': 'camp2',
  'w2-shrine': 'shrine2',
  'w2-tree': 'tree2',
  'w2-hut': 'hut2',
  'w2-trial': 'trial2',
  'w2-well': 'well2',
  'w2-hydra': 'titan2',
  'w3-camp': 'camp3',
  'w3-scriptorium': 'scriptorium3',
};
/** A boss's fight, wherever it is opened: its room's theme with drums (the guardian's, the Titan's), or its own (a boss with no room yet). */
const FIGHT_THEME: Readonly<Record<string, TrackId>> = { 'w1-guardian': 'guardianFight1', 'w2-hydra': 'hydra2', 'w3-spire': 'devourer3', 'w4-kraken': 'overlord4', 'w5-colossus': 'colossus5', 'w6-singularity': 'singularity6' };
/** What a track may turn into at any moment, rendered ahead so the change is instant: a boss's room, its fight. */
export const NEXT_TRACK: Readonly<Partial<Record<TrackId, TrackId>>> = { guardian1: 'guardianFight1', titan2: 'hydra2' };

/**
 * The music that should play (null: none): the opening's theme for its step;
 * a boss fight, its own; in a room, its own variation, or else its world's
 * theme; on a world's map, the world's theme; on the overworld (and in a
 * world with no theme, which none is now), "The six worlds".
 */
export function musicTrack(s: State): TrackId | null {
  if (!musicOn(s.sound)) return null;
  if (s.opening) return themeFor(s.opening.step);
  if (s.bossFight && FIGHT_THEME[s.bossFight]) return FIGHT_THEME[s.bossFight]!;
  const world = s.interior ? JOURNEY.nodes.find((n) => n.id === s.interior)?.world : s.view;
  return (s.interior && ROOM_THEME[s.interior]) || (world && WORLD_THEME[world]) || mapTrack(s);
}

/**
 * The game's sound, wired once by the app (ADR 0032): the first gesture
 * unlocks it, a hidden page silences it, M mutes and unmutes it anywhere, the
 * preference sets the volume and switches the effects, and the store's
 * changes play their effects. The map and the rooms add footsteps, arrivals,
 * points and reveals themselves.
 */

type State = ReturnType<typeof useApp.getState>;

/** What each room's floor sounds like underfoot; the map is earth. */
const ROOM_FLOOR: Readonly<Record<string, Surface>> = {
  'w1-camp': 'dirt',
  'w1-library': 'wood',
  'w1-observatory': 'stone',
  'w1-cottage': 'wood',
  'w1-yard': 'wood',
  'w1-stones': 'dirt',
  'w1-guardian': 'stone',
  'w2-camp': 'dirt',
  'w2-shrine': 'stone',
  'w2-tree': 'wood',
  'w2-hut': 'dirt',
  'w2-trial': 'stone',
  'w2-well': 'dirt',
  'w2-hydra': 'dirt',
  'w3-camp': 'dirt',
  'w3-scriptorium': 'stone',
};
export const floorOf = (room: string | null): Surface => (room ? (ROOM_FLOOR[room] ?? 'stone') : 'dirt');

/**
 * The effects a change of the store plays, in order: the command's result
 * (refused, or the one effect of its outcome), then the boss fight opening, a
 * room entered or left, a map changed, a dialog opened or closed, the view
 * toggled. A whole other progress loaded (demo, import, reset) plays only its
 * command's result.
 */
export function cuesFor(s: State, prev: State): EffectId[] {
  const out: EffectId[] = [];
  if (s.cue && s.cue !== prev.cue) {
    const e = s.cue.outcome ? effectFor(s.cue.outcome, s.cue.command) : 'denied';
    if (e) out.push(e);
  }
  if (s.epoch !== prev.epoch) return out;
  if (s.bossFight && !prev.bossFight) out.push('bossEnter');
  if (s.interior !== prev.interior) out.push('door');
  else if (s.view !== prev.view) out.push('travel');
  if (s.overlays.length > prev.overlays.length) out.push('open');
  else if (s.overlays.length < prev.overlays.length) out.push('close');
  if (s.mapOnly !== prev.mapOnly) out.push('toggle');
  return out;
}

/** Typing in a field: the M key belongs to the field then. */
export const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** Keys that count as the player's gesture for the browser: not Escape, not a modifier on its own. */
export const gestureKey = (e: KeyboardEvent) => !/^(Escape|Shift|Control|Alt|Meta|CapsLock|Tab|Fn)$/.test(e.key);

/** What a click lands on that ticks: a control. One marked disabled is refused instead. */
const CONTROL = 'button, [role="tab"], [role="switch"], summary, a[href], select, input[type="checkbox"], input[type="radio"]';

export function useGameSound(): void {
  const sound = useApp((s) => s.sound);
  const track = useApp(musicTrack);

  useEffect(() => {
    music.want(track);
    const next = track && NEXT_TRACK[track];
    if (next) music.preload(next);
  }, [track]);

  useEffect(() => {
    music.setVolume(sound.muted ? 0 : sound.volume);
    effects.enable(effectsOn(sound));
  }, [sound]);

  useEffect(() => {
    // Browsers count a tap or click as a gesture when it is released (pointerup, click), not when it lands.
    const unlock = () => {
      music.unlock();
      // Over the opening, the map's music renders ahead, so it is ready when the map appears.
      const s = useApp.getState();
      const next = s.opening && afterOpening(s);
      if (next) music.preload(next);
    };
    const unlockKey = (e: KeyboardEvent) => gestureKey(e) && unlock();
    const onVisible = () => {
      const shown = document.visibilityState !== 'hidden';
      music.visible(shown);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'm' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || typing(e.target)) return;
      useApp.getState().toggleMute();
    };
    const onClick = (e: MouseEvent) => {
      const c = e.target instanceof Element ? e.target.closest(CONTROL) : null;
      if (!c) return;
      if (c.getAttribute('aria-disabled') === 'true') effects.play('denied');
      else if (!(c as HTMLButtonElement).disabled) effects.tick();
    };
    addEventListener('pointerup', unlock, true);
    addEventListener('click', unlock, true);
    addEventListener('keydown', unlockKey, true);
    addEventListener('keydown', onKey);
    addEventListener('click', onClick, true);
    document.addEventListener('visibilitychange', onVisible);
    const unsubscribe = useApp.subscribe((s, prev) => {
      for (const id of cuesFor(s, prev)) effects.play(id);
    });
    if (import.meta.env.DEV) (window as unknown as { __sfx?: typeof effects }).__sfx = effects;
    return () => {
      removeEventListener('pointerup', unlock, true);
      removeEventListener('click', unlock, true);
      removeEventListener('keydown', unlockKey, true);
      removeEventListener('keydown', onKey);
      removeEventListener('click', onClick, true);
      document.removeEventListener('visibilitychange', onVisible);
      unsubscribe();
    };
  }, []);
}
