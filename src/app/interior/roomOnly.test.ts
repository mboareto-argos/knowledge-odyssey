import { describe, expect, it } from 'vitest';

import { roomOnly, SHORT_LANDSCAPE } from './roomOnly';

describe('room only', () => {
  it('is always on for a phone on its side, and follows the map-only preference elsewhere', () => {
    expect(roomOnly(false, true)).toBe(true);
    expect(roomOnly(true, true)).toBe(true);
    expect(roomOnly(true, false)).toBe(true);
    expect(roomOnly(false, false)).toBe(false);
  });

  it('uses the same screen rule as the map’s compact HUD row', () => {
    expect(SHORT_LANDSCAPE).toBe('(max-height: 520px) and (orientation: landscape)');
  });
});
