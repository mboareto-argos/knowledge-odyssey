/**
 * The Learning Loop at the Trailhead Camp: a model with one knob,
 * `prediction = w · x + b`, its mean squared error, and a simplified
 * optimiser that learns w by trial and comparison (no derivatives). Pure
 * functions, so the panel only draws what these return.
 */
export interface LoopData {
  readonly x: readonly number[];
  readonly y: readonly number[];
  /** The fixed intercept. */
  readonly b: number;
}

export const predict = (w: number, b: number, x: number): number => w * x + b;

/** Mean squared error of the model with this w over the data. */
export function mse(w: number, data: LoopData): number {
  const n = data.x.length;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += (predict(w, data.b, data.x[i]!) - data.y[i]!) ** 2;
  return sum / n;
}

/** The w with the lowest MSE when b is fixed: Σ xᵢ(yᵢ − b) / Σ xᵢ². */
export function bestW(data: LoopData): number {
  let num = 0;
  let den = 0;
  data.x.forEach((x, i) => {
    num += x * (data.y[i]! - data.b);
    den += x * x;
  });
  return num / den;
}

export interface OptimizerState {
  readonly w: number;
  readonly step: number;
  readonly loss: number;
}

/** One try: both neighbours compared, and what the optimiser decided. */
export interface Trial {
  /** The neighbour with the lower loss. */
  readonly tried: number;
  readonly triedLoss: number;
  /** Kept when it lowered the loss; otherwise the step was halved. */
  readonly kept: boolean;
  readonly next: OptimizerState;
}

export const OPTIMIZER = { step: 0.4, minStep: 0.005, maxTries: 60 } as const;

export const startOptimizer = (w: number, data: LoopData, step: number = OPTIMIZER.step): OptimizerState => ({ w, step, loss: mse(w, data) });

/** Try w + step and w − step; keep the better one only if it lowers the loss, otherwise halve the step. */
export function trialStep(s: OptimizerState, data: LoopData): Trial {
  const up = s.w + s.step;
  const down = s.w - s.step;
  const lu = mse(up, data);
  const ld = mse(down, data);
  const [tried, triedLoss] = lu <= ld ? [up, lu] : [down, ld];
  const kept = triedLoss < s.loss;
  return {
    tried,
    triedLoss,
    kept,
    next: kept ? { w: tried, step: s.step, loss: triedLoss } : { ...s, step: s.step / 2 },
  };
}

/** Every try from wStart until the step is below the minimum or the tries run out. */
export function runOptimizer(data: LoopData, wStart: number): Trial[] {
  const trials: Trial[] = [];
  let s = startOptimizer(wStart, data);
  while (s.step >= OPTIMIZER.minStep && trials.length < OPTIMIZER.maxTries) {
    const t = trialStep(s, data);
    trials.push(t);
    s = t.next;
  }
  return trials;
}
