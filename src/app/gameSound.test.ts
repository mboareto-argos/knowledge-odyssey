import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { EffectId } from '../audio/sfx';
import { JOURNEY } from '../content/journey';
import { afterOpening, cuesFor, floorOf, musicTrack, NEXT_TRACK } from './gameSound';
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
    expect(['w2-hut', 'w2-trial', 'w2-well', 'w2-hydra'].map(floorOf)).toEqual(['dirt', 'stone', 'dirt', 'dirt']);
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

  it('plays each world’s theme on its map, each room’s variation, each boss’s fight, and "The six worlds" elsewhere', () => {
    const s = () => useApp.getState();
    useApp.setState({ opening: null });
    s().openWorld('w1');
    expect(musicTrack(s())).toBe('world1');
    s().enterInterior('w1-camp');
    expect(s().interior).toBe('w1-camp');
    expect(musicTrack(s())).toBe('camp1');
    s().leaveInterior();
    expect(musicTrack(s())).toBe('world1');
    // Every room of World 1 has its variation; the guardian's fight its own, over the room or on the map.
    const rooms = { 'w1-library': 'library1', 'w1-observatory': 'observatory1', 'w1-cottage': 'cottage1', 'w1-stones': 'stones1', 'w1-yard': 'yard1', 'w1-guardian': 'guardian1' };
    for (const [room, theme] of Object.entries(rooms)) {
      useApp.setState({ interior: room });
      expect(musicTrack(s())).toBe(theme);
    }
    useApp.setState({ bossFight: 'w1-guardian' });
    expect(musicTrack(s())).toBe('guardianFight1');
    useApp.setState({ interior: null });
    expect(musicTrack(s())).toBe('guardianFight1');
    // World 2: its map, its seven rooms, the Titan's fight, over its room or on the map.
    useApp.setState({ bossFight: null, interior: null, view: 'w2' });
    expect(musicTrack(s())).toBe('world2');
    for (const [room, theme] of Object.entries({ 'w2-camp': 'camp2', 'w2-shrine': 'shrine2', 'w2-tree': 'tree2', 'w2-hut': 'hut2', 'w2-trial': 'trial2', 'w2-well': 'well2', 'w2-hydra': 'titan2' })) {
      useApp.setState({ interior: room });
      expect(musicTrack(s())).toBe(theme);
    }
    useApp.setState({ bossFight: 'w2-hydra' });
    expect(musicTrack(s())).toBe('hydra2');
    useApp.setState({ interior: null });
    expect(musicTrack(s())).toBe('hydra2');
    useApp.setState({ bossFight: null });
    // World 3: its map, its first room, a place with no room yet, and the Devourer's fight.
    useApp.setState({ view: 'w3' });
    expect(musicTrack(s())).toBe('world3');
    useApp.setState({ interior: 'w3-camp' });
    expect(musicTrack(s())).toBe('camp3');
    expect(floorOf('w3-camp')).toBe('dirt');
    useApp.setState({ interior: 'w3-scriptorium' });
    expect(musicTrack(s())).toBe('scriptorium3');
    expect(floorOf('w3-scriptorium')).toBe('stone');
    useApp.setState({ interior: 'w3-spire' });
    expect(musicTrack(s())).toBe('world3');
    useApp.setState({ interior: null, bossFight: 'w3-spire' });
    expect(musicTrack(s())).toBe('devourer3');
    // World 4: its map and its places (none has a room yet), and the Overlord's fight.
    useApp.setState({ bossFight: null, view: 'w4' });
    expect(musicTrack(s())).toBe('world4');
    useApp.setState({ interior: 'w4-kraken' });
    expect(musicTrack(s())).toBe('world4');
    useApp.setState({ interior: null, bossFight: 'w4-kraken' });
    expect(musicTrack(s())).toBe('overlord4');
    // World 5: its map and its places (none has a room yet), and the Colossus's fight.
    useApp.setState({ bossFight: null, view: 'w5' });
    expect(musicTrack(s())).toBe('world5');
    useApp.setState({ interior: 'w5-colossus' });
    expect(musicTrack(s())).toBe('world5');
    useApp.setState({ interior: null, bossFight: 'w5-colossus' });
    expect(musicTrack(s())).toBe('colossus5');
    // World 6: its map and its places (none has a room yet), and the Final Intelligence's fight.
    useApp.setState({ bossFight: null, view: 'w6' });
    expect(musicTrack(s())).toBe('world6');
    useApp.setState({ interior: 'w6-singularity' });
    expect(musicTrack(s())).toBe('world6');
    useApp.setState({ interior: null, bossFight: 'w6-singularity' });
    expect(musicTrack(s())).toBe('singularity6');
    // The overworld: "The six worlds".
    useApp.setState({ bossFight: null });
    s().backToOverworld();
    expect(musicTrack(s())).toBe('overworld:1');
  });

  it('gives every world its theme and every boss its fight', () => {
    const s = () => useApp.getState();
    useApp.setState({ opening: null });
    for (const w of JOURNEY.worlds) {
      useApp.setState({ view: w.id, interior: null, bossFight: null });
      expect(musicTrack(s())).toBe(`world${w.id.slice(1)}`);
    }
    for (const boss of JOURNEY.nodes.filter((n) => n.kind === 'boss')) {
      useApp.setState({ bossFight: boss.id });
      expect(musicTrack(s())).not.toMatch(/^(world|overworld)/);
    }
  });

  it('renders ahead, over the opening, the music that follows it: a new journey’s World 1, or the map of one under way', () => {
    const s = () => useApp.getState();
    expect(s().opening?.step).toBe('title');
    expect(afterOpening(s())).toBe('world1');
    useApp.setState({ opening: { step: 'prologue', replay: false } });
    expect(afterOpening(s())).toBe('world1');
    // A journey under way, left on the overworld: its map's music.
    s().startMission('w1-camp');
    s().recordActivity('w1-camp', 'activeReview', EVIDENCE);
    useApp.setState({ opening: { step: 'title' }, view: 'overworld', interior: null });
    expect(afterOpening(s())).toMatch(/^overworld/);
    useApp.setState({ opening: null });
    expect(afterOpening(s())).toBeNull();
  });

  it('renders a boss’s fight ahead while its room plays, so the drums come in at once', () => {
    expect(NEXT_TRACK.guardian1).toBe('guardianFight1');
    expect(NEXT_TRACK.titan2).toBe('hydra2');
    expect(NEXT_TRACK.world1).toBeUndefined();
  });
});
