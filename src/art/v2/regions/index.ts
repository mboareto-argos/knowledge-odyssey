import type { NodeStates, RegionScene } from '../region';
import { buildW1Region } from './w1';
import { buildW2Region } from './w2';
import { buildW3Region } from './w3';
import { buildW4Region } from './w4';
import { buildW5Region } from './w5';
import { buildW6Region } from './w6';

/** Every world's region builder, keyed by world id. Without states, the art-preview demo is drawn. */
export const REGIONS: Readonly<Record<string, (states?: NodeStates) => RegionScene>> = {
  w1: buildW1Region,
  w2: buildW2Region,
  w3: buildW3Region,
  w4: buildW4Region,
  w5: buildW5Region,
  w6: buildW6Region,
};
