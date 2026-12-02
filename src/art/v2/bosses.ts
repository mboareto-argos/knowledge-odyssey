import type { PixelBuffer } from '../pixel';
import * as W1 from './w1';
import * as W2 from './w2';
import * as W3 from './w3';
import * as W4 from './w4';
import * as W5 from './w5';
import * as W6 from './w6';

/** Each world's boss structure, as drawn on its region map (awake = lit). */
export const BOSS_PORTRAITS: Readonly<Record<string, (awake: boolean) => PixelBuffer>> = {
  w1: (a) => W1.guardianGate(a),
  w2: (a) => W2.hydraLair(a),
  w3: (a) => W3.attentionSpire(a),
  w4: (a) => W4.krakenEngine(a),
  w5: (a) => W5.colossus(a),
  w6: (a) => W6.singularity(a),
};
