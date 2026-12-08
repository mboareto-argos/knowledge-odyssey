import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { EffectId } from '../audio/sfx';
import { cuesFor, floorOf, musicTrack } from './gameSound';
import { useApp } from './store';

const EVIDENCE = 'Recalled the plan for all six worlds and set up a notebook with numpy.';
const initial = useApp.getState();
let heard: EffectId[] = [];
let stop = () => {};
beforeEach(() => {
  heard = [];
  stop = useApp.subscribe((s, prev) => heard.push(...cuesFor(s, prev)));
});
afterEach(() => {
  stop();
  useApp.setState(initial, true);
});

describe('the sounds of the game’s changes', () => {
  it('plays one effect per command: its outcome’s, a stamp for a check, a refusal for an error', () => {
    const app = useApp.getState();
    app.startMission('w1-camp');
    expect(heard).toEqual([]);
    expect(app.recordActivity('w1-camp', 'activeReview', 'too short')).not.toBeNull();
    expect(heard).toEqual(['denied']);
    app.recordActivity('w1-camp', 'activeReview', EVIDENCE);
    expect(heard).toHaveLength(2);
    expect(['evidence', 'levelUp', 'complete', 'unlock']).toContain(heard[1]);
  });

  it('travels between maps, opens doors, opens the boss fight, dialogs and the view', () => {
    const app = useApp.getState();
    app.openWorld('w1');
    app.enterInterior('w1-camp');
    app.leaveInterior();
    app.setOverlay('menu', true);
    app.setOverlay('menu', false);
    app.setMapOnly(true);
    app.openBossFight('w1-guardian');
    app.backToOverworld();
    expect(heard).toEqual(['travel', 'door', 'door', 'open', 'close', 'toggle', 'bossEnter', 'travel']);
  });

  it('stays quiet when a whole other progress loads (a demo, an import, a reset)', () => {
    useApp.getState().openWorld('w1');
    heard = [];
    useApp.getState().loadDemo('midJourney');
    useApp.getState().resetProgress();
    expect(heard).toEqual([]);
  });

  it('walks on earth on the map and on each room’s floor', () => {
    expect([floorOf(null), floorOf('w1-library'), floorOf('w1-guardian'), floorOf('w1-camp'), floorOf('w9-new')]).toEqual(['dirt', 'wood', 'stone', 'dirt', 'stone']);
  });
});

describe('the music', () => {
  it('plays the opening’s theme for its step, then the overworld’s as heard with the worlds open; none with music off', () => {
    const s = () => useApp.getState();
    expect(musicTrack(s())).toBe('title');
    useApp.setState({ opening: { step: 'prologue', replay: false } });
    expect(musicTrack(s())).toBe('prologue');
    useApp.setState({ opening: null });
    // A new journey: only World 01 is open.
    expect(musicTrack(s())).toBe('overworld:1');
    s().loadDemo('midJourney');
    expect(musicTrack(s())).toMatch(/^overworld(:1\d*)?$/);
    expect(musicTrack(s())).not.toBe('overworld:1');
    s().setSound({ music: false });
    expect(musicTrack(s())).toBeNull();
    s().setSound({ music: true });
    s().toggleMute();
    expect(musicTrack(s())).toBeNull();
  });
});
