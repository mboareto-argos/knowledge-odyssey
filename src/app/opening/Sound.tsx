import type { ThemeId } from '../../audio/music';
import type { Opening } from './flow';

/** The theme under each step of the opening (ADR 0031): the journal's for the Chronicler's pages, the title's elsewhere. The game's music is directed by gameSound.ts. */
export const themeFor = (step: Opening['step']): ThemeId => (step === 'prologue' || step === 'written' ? 'prologue' : 'title');
