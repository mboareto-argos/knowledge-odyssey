import { useEffect } from 'react';

import { music, type ThemeId } from '../../audio/music';
import { musicOn } from '../../audio/sound';
import { useApp } from '../store';
import type { Opening } from './flow';

/** The theme under each step of the opening: the journal's for the Chronicler's pages, the title's elsewhere. */
export const themeFor = (step: Opening['step']): ThemeId => (step === 'prologue' || step === 'written' ? 'prologue' : 'title');

/**
 * The opening's music (ADR 0031): the theme of the step while music is heard,
 * cross-faded between steps and faded out when the opening gives way to the
 * map. The gesture, the hidden page and M are the game's (gameSound.ts).
 */
export function useOpeningMusic(step: Opening['step']): void {
  const on = useApp((s) => musicOn(s.sound));
  useEffect(() => {
    music.want(on ? themeFor(step) : null);
  }, [step, on]);
  useEffect(() => () => music.want(null), []);
}
