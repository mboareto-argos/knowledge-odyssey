import { afterEach, describe, expect, it } from 'vitest';

import { GUIDE } from '../../content/opening';
import { interiorOf } from '../../content/interiors';
import { JOURNEY } from '../../content/journey';
import { ITEMS } from '../../content/items';
import { SKILLS } from '../../content/skills';
import { useApp } from '../store';
import { placeBubble } from './Tour';
import { mapTour, roomTour } from './tourSteps';

const initial = useApp.getState();
afterEach(() => useApp.setState(initial, true));

const EVIDENCE = 'Recalled the plan for all six worlds and set up a notebook with numpy.';

describe('the tours’ steps', () => {
  it('the map: six steps on the real HUD and the first camp, the last one centred', () => {
    const steps = mapTour(JOURNEY, 3);
    expect(steps).toHaveLength(6);
    expect(steps[1]!.text).toBe(`${JOURNEY.nodes.length} places in ${JOURNEY.worlds.length} worlds. Each world ends at a boss; this one needs 3 places first.`);
    expect(steps[2]!.target).toEqual({ place: 'w1-camp' });
    expect(steps[2]!.text).toContain('the Trailhead Camp');
    expect(steps[5]!.target).toBeNull();
  });

  it('a room: named after its own points, lighting them in the bar', () => {
    const steps = roomTour(interiorOf('w1-camp')!);
    expect(steps).toHaveLength(3);
    expect(steps[0]!.text).toContain('here, the Trail Guide');
    expect(steps[1]!.text).toBe('Read and watch at the Study Tent, learn with an AI tutor at the Study Bench and record your evidence at the Field Journal. Here, the Outfitter’s Table sets up your tools first.');
    expect(steps[1]!.lit).toEqual(['resources', 'lesson', 'practice', 'kit']);
    // A room without a kit point says so in general.
    expect(roomTour(interiorOf('w1-library')!)[1]!.text).toMatch(/Some places set up your tools first\.$/);
  });
});

describe('where the bubble stands', () => {
  const view = { w: 400, h: 800 };
  const bubble = { w: 300, h: 150 };
  it('below the target when it fits, its arrow on the target', () => {
    const p = placeBubble({ x: 20, y: 10, w: 40, h: 30 }, bubble, view);
    expect(p).toEqual({ x: 12, y: 52, arrow: { side: 'top', x: 28 } });
  });
  it('above it near the bottom, and centred with no arrow when nothing fits or there is no target', () => {
    expect(placeBubble({ x: 300, y: 700, w: 60, h: 40 }, bubble, view).arrow?.side).toBe('bottom');
    expect(placeBubble({ x: 0, y: 100, w: 400, h: 600 }, bubble, view)).toEqual({ x: 50, y: 325, arrow: null });
    expect(placeBubble(null, bubble, view)).toEqual({ x: 50, y: 325, arrow: null });
  });
});

describe('the tours in the store', () => {
  const newJourney = () => ['newJourney', 'prologueDone', 'named', 'begin'].forEach((a) => useApp.getState().openingDo(a as never));

  it('a new journey begins in World 01 with the map tour; ending it marks it seen', () => {
    newJourney();
    expect(useApp.getState()).toMatchObject({ view: 'w1', tour: 'map' });
    useApp.getState().endTour();
    expect(useApp.getState()).toMatchObject({ tour: null, toursSeen: { map: true, room: false } });
  });

  it('the first room entered gets its tour, once; never during a demo; nothing is recorded', () => {
    useApp.getState().enterInterior('w1-camp');
    expect(useApp.getState().tour).toBe('room');
    useApp.getState().endTour();
    useApp.getState().leaveInterior();
    useApp.getState().enterInterior('w1-camp');
    expect(useApp.getState().tour).toBeNull();
    expect(useApp.getState().journal.events).toEqual([]);
    useApp.setState(initial, true);
    useApp.getState().loadDemo('midJourney');
    useApp.getState().enterInterior('w1-camp');
    expect(useApp.getState().tour).toBeNull();
  });

  it('leaving the room drops its tour, unseen', () => {
    useApp.getState().enterInterior('w1-camp');
    useApp.getState().leaveInterior();
    expect(useApp.getState()).toMatchObject({ tour: null, toursSeen: { room: false } });
  });

  it('Continue with progress shows no tour on its own; New journey over progress offers them again', () => {
    useApp.getState().recordActivity('w1-camp', 'activeReview', EVIDENCE);
    useApp.getState().openingDo('continue');
    expect(useApp.getState()).toMatchObject({ tour: null, toursSeen: { map: true, room: true } });
    useApp.setState({ opening: { step: 'title' } });
    ['newJourney', 'confirmReset'].forEach((a) => useApp.getState().openingDo(a as never));
    expect(useApp.getState().toursSeen).toEqual({ map: false, room: false });
  });

  it('a name without evidence: Continue skips the map tour but keeps the room’s', () => {
    useApp.getState().rename('Ana');
    useApp.getState().openingDo('continue');
    expect(useApp.getState().toursSeen).toEqual({ map: true, room: false });
  });
});

describe('the guide', () => {
  it('has nine pages, with the numbers of the content', () => {
    expect(GUIDE.map((p) => p.id)).toEqual(['journey', 'place', 'skills', 'bosses', 'items', 'tutor', 'english', 'save', 'day']);
    const text = (id: string) => GUIDE.find((p) => p.id === id)!.lines.join(' ');
    expect(text('journey')).toContain(`${JOURNEY.worlds.length} worlds and ${JOURNEY.nodes.length} places`);
    expect(text('skills')).toContain(`${SKILLS.length} skills`);
    expect(text('items')).toContain(`${ITEMS.filter((i) => i.kind === 'relic').length} relics`);
    expect(text('bosses')).toContain(`show ${JOURNEY.nodes.find((n) => n.kind === 'boss')!.rubric!.length} things`);
  });
});
