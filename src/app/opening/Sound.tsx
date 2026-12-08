import { useEffect } from 'react';

import { soundIcon } from '../../art/v2/opening/icons';
import { music, type ThemeId } from '../../audio/music';
import { narrator } from '../../audio/narrator';
import { musicOn, nextSound, SOUND_LABEL } from '../../audio/sound';
import { PixelCanvas } from '../PixelArt';
import { useApp } from '../store';
import type { Opening } from './flow';

/** The theme under each step of the opening: the journal's for the Chronicler's pages, the title's elsewhere. */
export const themeFor = (step: Opening['step']): ThemeId => (step === 'prologue' || step === 'written' ? 'prologue' : 'title');

/** Typing in a field: the M key belongs to the field then. */
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** Inside a dialog over the opening (Import a save): the opening's keys wait. */
const inDialog = (t: EventTarget | null) => t instanceof Element && !!t.closest('[role="dialog"]:not(.opening)');

/** Keys that count as the player's gesture for the browser: not Escape, not a modifier on its own. */
const gestureKey = (e: KeyboardEvent) => !/^(Escape|Shift|Control|Alt|Meta|CapsLock|Tab|Fn)$/.test(e.key);

/**
 * The opening's music (ADR 0031): the theme of the step while the sound is on,
 * cross-faded between steps and faded out when the opening gives way to the
 * map. It waits for the player's first click or key, and while the page is
 * hidden. M changes the sound setting.
 */
export function useOpeningMusic(step: Opening['step']): void {
  const sound = useApp((s) => s.sound);

  useEffect(() => {
    music.want(musicOn(sound) ? themeFor(step) : null);
  }, [step, sound]);
  useEffect(() => () => music.want(null), []);

  useEffect(() => {
    // Browsers count a tap or click as a gesture when it is released (pointerup, click), not when it lands.
    const unlock = () => music.unlock();
    const unlockKey = (e: KeyboardEvent) => gestureKey(e) && music.unlock();
    const onVisible = () => {
      const shown = document.visibilityState !== 'hidden';
      // Hidden, the voice stops rather than wait: the text would run on without it.
      if (!shown) narrator.stop();
      music.visible(shown);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'm' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || typing(e.target) || inDialog(e.target)) return;
      if (useApp.getState().overlays.length) return;
      const s = useApp.getState();
      s.setSound(nextSound(s.sound));
    };
    addEventListener('pointerup', unlock, true);
    addEventListener('click', unlock, true);
    addEventListener('keydown', unlockKey, true);
    addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      removeEventListener('pointerup', unlock, true);
      removeEventListener('click', unlock, true);
      removeEventListener('keydown', unlockKey, true);
      removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
}

/** The sound button: Sound on → Voice only → Muted, shown by its icon and named for screen readers. */
export function SoundButton({ className }: { className?: string }) {
  const sound = useApp((s) => s.sound);
  const setSound = useApp((s) => s.setSound);
  const label = SOUND_LABEL[sound];
  return (
    <button
      type="button"
      className={`sound-button ${className ?? ''}`}
      aria-label={`Sound: ${label}. Press to change (M)`}
      title={`${label} (M)`}
      onClick={(e) => {
        e.stopPropagation();
        music.unlock();
        setSound(nextSound(sound));
      }}
    >
      <PixelCanvas buf={soundIcon(sound)} scale={2} />
      <span className="sound-label">{label}</span>
    </button>
  );
}
