import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import type { Layer, Vec } from '../../domain/activations';
import { blame, chainGraph, GATES, gateBack, paramName, relError, type Gate } from '../../domain/backprop';
import { rootsOfBlamePrompt } from '../../domain/prompts';
import { num } from './FoldingGlass';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Roots = NonNullable<StudyKit['roots']>;

const vec = (v: Vec) => `(${v.map((x) => num(x + 0)).join(', ')})`;
const mat = (m: readonly Vec[]) => `[${m.map((r) => `[${r.map((x) => num(x + 0)).join(', ')}]`).join(', ')}]`;
const sci = (x: number) => (x === 0 ? '0' : x.toExponential(1).replace('e-', 'e−').replace('e+', 'e'));
/** A power of ten as 1e−3. */
const pow = (h: number) => `1e${Math.round(Math.log10(h))}`.replace('-', '−');
const GATE_NAME: Record<Gate, string> = { add: 'Add', multiply: 'Multiply', max: 'Max' };
const GATE_OUT: Record<Gate, (x: number, y: number) => number> = { add: (x, y) => x + y, multiply: (x, y) => x * y, max: (x, y) => Math.max(x, y) };

/**
 * The Roots of Blame (ADR 0029, proposal §8.1): a small graph sent back
 * knot by knot, the three gates, the shrine's network sent back layer by
 * layer, and a gradient checked against finite differences (made offline by
 * scripts/tree-data.ts). Nothing is trained here, and nothing is kept past the visit.
 */
export function RootsOfBlame({ roots, s, update, journal }: { roots: Roots; s: Visit['roots']; update: Update<'roots'>; journal?: { label: string; go(): void } }) {
  const station = roots.stations.find((x) => x.id === s.station) ?? roots.stations[0]!;
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => rootsOfBlamePrompt(), []);
  return (
    <>
      <h2 id="ipanel-title">The Roots of Blame</h2>
      <ol className="loop-stations" aria-label="The Roots of Blame, station by station">
        {roots.stations.map((x) => (
          <li key={x.id}>
            <button type="button" className={x.id === station.id ? 'on' : ''} aria-pressed={x.id === station.id} onClick={() => update((v) => ({ ...v, station: x.id }))}>
              {x.label}
            </button>
          </li>
        ))}
      </ol>
      <p className="station-text" aria-live="polite">
        <b>{station.label}:</b> {station.text}
      </p>
      {station.id === 'chain' && <Chain roots={roots} shown={s.shown} setShown={(n) => update((v) => ({ ...v, shown: n }))} />}
      {station.id === 'gates' && <Gates roots={roots} gate={s.gate} setGate={(g) => update((v) => ({ ...v, gate: g }))} />}
      {station.id === 'blame' && <Blame roots={roots} guess={s.guess} setGuess={(g) => update((v) => ({ ...v, guess: g }))} />}
      {station.id === 'check' && <Check roots={roots} at={s.h} setAt={(i) => update((v) => ({ ...v, h: i }))} />}
      <p className="small">
        Further reading:{' '}
        <a href={roots.reference.url} target="_blank" rel="noreferrer noopener">
          {roots.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>Backpropagation by hand with an AI tutor</summary>
        <p className="muted small">Suggested: ChatGPT, for small problems one step at a time. The prompt works in any of the three.</p>
        <AssistantPicker value={ai} onChange={setAi} />
        <PromptBox prompt={prompt} assistant={assistantOf(ai)} rows={7} />
      </details>
      {journal && (
        <button type="button" className="ghost" onClick={journal.go}>
          Go to the {journal.label}
        </button>
      )}
      <p className="muted small">Nothing here is recorded: it is a place to try the idea, as often as you like.</p>
    </>
  );
}

function Chain({ roots, shown, setShown }: { roots: Roots; shown: number; setShown(n: number): void }) {
  const { a, b, c } = roots.chain;
  const nodes = chainGraph(a, b, c);
  const next = nodes[shown];
  const [typed, setTyped] = useState('');
  const [last, setLast] = useState<{ id: string; right: boolean } | null>(null);
  const reveal = () => {
    if (!next) return;
    const guess = Number(typed.replace('−', '-'));
    setLast({ id: next.id, right: typed.trim() !== '' && Math.abs(guess - next.grad) < 1e-9 });
    setTyped('');
    setShown(shown + 1);
  };
  return (
    <>
      <p className="small">
        a = {num(a)}, b = {num(b)}, c = {num(c)}: m = a·b, u = m + c, L = u².
      </p>
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">Knot</th>
              <th scope="col">Computes</th>
              <th scope="col">Value</th>
              <th scope="col">∂L/∂knot</th>
            </tr>
          </thead>
          <tbody>
            {nodes.map((n, i) => (
              <tr key={n.id} className={i === shown ? 'on' : ''}>
                <th scope="row">{n.id}</th>
                <td>{n.label}</td>
                <td>{num(n.value)}</td>
                <td>{i < shown ? num(n.grad) : '?'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {last && (
        <p className="small" aria-live="polite">
          <b className={last.right ? 'ok' : 'error'}>{last.right ? 'Right.' : 'Not this time.'}</b> ∂L/∂{last.id} = {num(nodes.find((n) => n.id === last.id)!.grad)}.
        </p>
      )}
      {next ? (
        <div className="form-row">
          <label className="small" htmlFor="roots-guess">
            ∂L/∂{next.id} =
          </label>
          <input id="roots-guess" className="num-input" inputMode="decimal" value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && reveal()} />
          <button type="button" className="small-primary" onClick={reveal}>
            Reveal
          </button>
        </div>
      ) : (
        <>
          <p className="small">{roots.text.chain}</p>
          <button type="button" className="ghost" onClick={() => (setShown(1), setLast(null))}>
            Start again
          </button>
        </>
      )}
    </>
  );
}

function Gates({ roots, gate, setGate }: { roots: Roots; gate: Gate; setGate(g: Gate): void }) {
  const { x, y, g } = roots.gate;
  const [dx, dy] = gateBack(gate, x, y, g);
  return (
    <>
      <div className="form-row stacked">
        <span className="small">Gate:</span>
        <Segmented label="Gate" value={gate} options={GATES.map((k) => [k, GATE_NAME[k]] as const)} onChange={setGate} />
      </div>
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">Inputs</th>
              <th scope="col">Out</th>
              <th scope="col">From above</th>
              <th scope="col">x gets</th>
              <th scope="col">y gets</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                x = {num(x)}, y = {num(y)}
              </td>
              <td>{num(GATE_OUT[gate](x, y))}</td>
              <td>{num(g)}</td>
              <td>{num(dx + 0)}</td>
              <td>{num(dy + 0)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="small">{roots.text.gates}</p>
    </>
  );
}

function Blame({ roots, guess, setGuess }: { roots: Roots; guess: Visit['roots']['guess']; setGuess(g: Visit['roots']['guess']): void }) {
  const net = roots.net as readonly Layer[];
  const b = blame(net, roots.x, roots.target);
  const zero = b.dW1.map((r, i) => (r.every((v) => v === 0) ? i : -1)).filter((i) => i >= 0);
  const answer = zero.length === 1 ? (zero[0] === 0 ? 'row1' : 'row2') : 'neither';
  const rows: [string, string, string][] = [
    ['δ₂ = p − y', '2 × 1', vec(b.d2)],
    ['∂L/∂W₂ = δ₂hᵀ', '2 × 2', mat(b.dW2)],
    ['∂L/∂b₂ = δ₂', '2 × 1', vec(b.db2)],
    ['∂L/∂h = W₂ᵀδ₂', '2 × 1', vec(b.dh)],
    ['δ₁ = ∂L/∂h ⊙ ReLU′(z₁)', '2 × 1', vec(b.d1)],
    ['∂L/∂W₁ = δ₁xᵀ', '2 × 2', mat(b.dW1)],
    ['∂L/∂b₁ = δ₁', '2 × 1', vec(b.db1)],
  ];
  return (
    <>
      <p className="small">
        x = {vec(roots.x)}: z₁ = {vec(b.z1)}, h = {vec(b.h)}, out = {vec(b.out)}, p = {vec(b.p)}, L = −ln p₀ = {b.loss.toFixed(3)}.
      </p>
      <div className="form-row stacked">
        <span className="small">Which row of W₁ gets no blame?</span>
        <Segmented
          label="Which row of W₁ gets no blame?"
          value={guess ?? ''}
          options={[
            ['row1', 'Row 1 (h₁)'],
            ['row2', 'Row 2 (h₂)'],
            ['neither', 'Neither'],
          ]}
          onChange={(g) => g && setGuess(g)}
        />
      </div>
      {guess ? (
        <>
          <p className="small" aria-live="polite">
            <b className={guess === answer ? 'ok' : 'error'}>{guess === answer ? 'Right.' : 'Not this time.'}</b> {answer === 'row1' ? 'Row 1, the dark unit’s.' : answer === 'row2' ? 'Row 2.' : 'Neither row.'}
          </p>
          <div className="table-scroll">
            <table className="loop-table">
              <thead>
                <tr>
                  <th scope="col">From the output back</th>
                  <th scope="col">Shape</th>
                  <th scope="col">Value</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([what, shape, value]) => (
                  <tr key={what}>
                    <td>{what}</td>
                    <td>{shape}</td>
                    <td>{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small">{roots.text.blame}</p>
        </>
      ) : (
        <p className="muted small">Guess first: the gradients appear after.</p>
      )}
    </>
  );
}

const PW = 300;
const PH = 150;

function Check({ roots, at, setAt }: { roots: Roots; at: number; setAt(i: number): void }) {
  const { rows, grad, param, kink, x } = roots.check;
  const i = Math.min(at, rows.length - 1);
  const errs = rows.map((r) => ({ h: r.h, central: Math.max(relError(grad, r.central), 1e-16), forward: Math.max(relError(grad, r.forward), 1e-16) }));
  const lx = (h: number) => Math.log10(h);
  const [hx0, hx1] = [lx(rows.at(-1)!.h), lx(rows[0]!.h)];
  const [ey0, ey1] = [-16, 0];
  const X = (h: number) => 30 + ((lx(h) - hx0) / (hx1 - hx0)) * (PW - 40);
  const Y = (e: number) => 10 + ((ey1 - Math.log10(e)) / (ey1 - ey0)) * (PH - 30);
  const line = (k: 'central' | 'forward') => errs.map((e) => `${X(e.h).toFixed(1)},${Y(e[k]).toFixed(1)}`).join(' ');
  return (
    <>
      <p className="small">
        {paramName(param)} at x = {vec(x)}, where both hidden units light: backpropagation gives {grad.toFixed(8)}.
      </p>
      <div className="form-row stacked">
        <span className="small">The nudge h:</span>
        <Segmented label="The nudge h" value={String(i)} options={rows.map((r, k) => [String(k), pow(r.h)] as const)} onChange={(k) => setAt(Number(k))} />
      </div>
      <p className="small" aria-live="polite">
        <b>
          h = {pow(rows[i]!.h)}: central {rows[i]!.central.toFixed(8)} (error {sci(errs[i]!.central)}), forward {rows[i]!.forward.toFixed(8)} (error {sci(errs[i]!.forward)}).
        </b>
      </p>
      <svg className="loop-plot roots-plot" viewBox={`0 0 ${PW} ${PH}`} role="img" aria-label="Relative error of the central and forward differences against h, on log scales">
        {[0, -4, -8, -12, -16].map((e) => (
          <g key={e}>
            <line className="grid" x1={30} y1={Y(10 ** e)} x2={PW - 10} y2={Y(10 ** e)} />
            <text className="tick" x={26} y={Y(10 ** e) + 3} textAnchor="end">
              {e === 0 ? '1' : `1e${e}`.replace('-', '−')}
            </text>
          </g>
        ))}
        {rows.map((r, k) => (
          <text key={k} className="tick" x={X(r.h)} y={PH - 4} textAnchor="middle">
            {k % 2 === 0 ? pow(r.h) : ''}
          </text>
        ))}
        <line className="z-mark" x1={X(rows[i]!.h)} y1={10} x2={X(rows[i]!.h)} y2={PH - 20} />
        <polyline className="err-central" points={line('central')} />
        <polyline className="err-forward" points={line('forward')} />
      </svg>
      <p className="muted small roots-legend">
        <span className="swatch err-central">central</span> <span className="swatch err-forward">forward</span> · relative error, |a − n| / max(|a|, |n|)
      </p>
      <p className="small">{roots.text.check}</p>
      <p className="small">
        <b>
          The kink: {paramName(kink.param)} at x = (1, 2), where h₁ is dark (z = −1). Its gradient is {num(kink.grad)}; the central difference with h = {num(kink.h)} reads {kink.central.toFixed(3).replace('-', '−')}.
        </b>{' '}
        {roots.text.kink}
      </p>
    </>
  );
}
