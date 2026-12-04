import { useSyncExternalStore } from 'react';

import { useApp } from '../store';

/**
 * Room only (docs/proposals/interior-hud.md §3.1, ADR 0019): the room fills
 * the screen under a HUD. On a short landscape screen, a phone on its side,
 * it is the only layout where the room shows, so it is always on there.
 * Elsewhere it follows the map-only preference: one switch for the map and
 * the rooms.
 */
export const roomOnly = (mapOnly: boolean, shortLandscape: boolean): boolean => shortLandscape || mapOnly;

/** The same screen rule the map uses for its compact HUD row (ADR 0006). */
export const SHORT_LANDSCAPE = '(max-height: 520px) and (orientation: landscape)';

function subscribe(onChange: () => void): () => void {
  const m = matchMedia(SHORT_LANDSCAPE);
  m.addEventListener('change', onChange);
  return () => m.removeEventListener('change', onChange);
}

/** Whether the screen is short and on its side, kept current as the phone turns. */
export function useShortLandscape(): boolean {
  return useSyncExternalStore(subscribe, () => matchMedia(SHORT_LANDSCAPE).matches);
}

export function useRoomOnly(): { on: boolean; forced: boolean } {
  const mapOnly = useApp((s) => s.mapOnly);
  const forced = useShortLandscape();
  return { on: roomOnly(mapOnly, forced), forced };
}
