import { describe, expect, it } from 'vitest';

import { JOURNEY } from '../content/journey';
import { EMPTY_PROGRESS, nodeStates, type Progress } from '../domain/progress';
import { createSceneCache } from './sceneCache';

const at = (nodes: Progress['nodes']): Progress => ({ nodes });

describe('scene cache', () => {
  it('reuses the scene when a place changes state but nothing new unlocks', () => {
    const c = createSceneCache(JOURNEY);
    const a = c.sceneFor('w1', EMPTY_PROGRESS);
    const before = nodeStates(JOURNEY, EMPTY_PROGRESS);
    // Starting the first place changes its badge only: same locked places, same scene.
    const started = at({ 'w1-camp': 'inProgress' });
    expect(Object.entries(nodeStates(JOURNEY, started)).filter(([id, s]) => (s === 'locked') !== (before[id] === 'locked'))).toEqual([]);
    const b = c.sceneFor('w1', started);
    expect(b.scene).toBe(a.scene);
    expect(b.states['w1-camp']).toBe('inProgress');
    expect(a.states['w1-camp']).not.toBe('inProgress');
    expect(c.builds).toBe(1);
  });

  it('builds a new scene when completing a place unlocks others', () => {
    const c = createSceneCache(JOURNEY);
    const a = c.sceneFor('w1', EMPTY_PROGRESS);
    const done = at({ 'w1-camp': 'completed' });
    expect(c.lookKey('w1', done)).not.toBe(c.lookKey('w1', EMPTY_PROGRESS));
    expect(c.sceneFor('w1', done).scene).not.toBe(a.scene);
    expect(c.builds).toBe(2);
    // Going back to a look already built costs nothing.
    expect(c.sceneFor('w1', EMPTY_PROGRESS).scene).toBe(a.scene);
    expect(c.builds).toBe(2);
  });

  it('keys the overworld by the open worlds only', () => {
    const c = createSceneCache(JOURNEY);
    const a = c.sceneFor('overworld', EMPTY_PROGRESS);
    expect(a.states).toEqual({});
    expect(c.sceneFor('overworld', at({ 'w1-camp': 'completed' })).scene).toBe(a.scene);
    expect(c.has('overworld', EMPTY_PROGRESS)).toBe(true);
    expect(c.has('w2', EMPTY_PROGRESS)).toBe(false);
  });
});
