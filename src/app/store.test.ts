import { afterEach, describe, expect, it } from 'vitest';

import { useApp } from './store';

const initial = useApp.getState();
afterEach(() => useApp.setState(initial, true));

describe('where the learner walked the explorer', () => {
  it('is kept per map and can be cleared', () => {
    const { stand } = useApp.getState();
    stand('w1', 'w1-a');
    stand('overworld', 'w1');
    stand('w1', 'w1-b');
    expect(useApp.getState().standing).toEqual({ w1: 'w1-b', overworld: 'w1' });
    stand('w1', null);
    expect(useApp.getState().standing).toEqual({ overworld: 'w1' });
  });

  it('is cleared (and the map told not to celebrate) when another progress is loaded', () => {
    for (const load of [() => useApp.getState().loadDemo('midJourney'), () => useApp.getState().resetProgress()]) {
      useApp.getState().stand('w1', 'w1-a');
      const before = useApp.getState().epoch;
      load();
      expect(useApp.getState().standing).toEqual({});
      expect(useApp.getState().epoch).toBe(before + 1);
    }
  });

  it('forgets the place the explorer walks to when the map changes or another progress loads', () => {
    useApp.getState().setArriving('w1-library');
    useApp.getState().openWorld('w1');
    expect(useApp.getState().arriving).toBeNull();
    useApp.getState().setArriving('w1-library');
    useApp.getState().loadDemo('midJourney');
    expect(useApp.getState().arriving).toBeNull();
  });

  it('starts with the panel on the right', () => {
    expect(useApp.getState().panelSide).toBe('right');
    useApp.getState().setPanelSide('top');
    expect(useApp.getState().panelSide).toBe('top');
  });
});
