import type { CSSProperties } from 'react';

import type { Row } from '../../domain/attention';
import { num } from './FoldingGlass';

/** A number of the Trial's widgets: whole numbers as they are, the rest with three decimals. */
export const fix = (x: number) => (Number.isInteger(x) ? num(x) : x.toFixed(3).replace('-', '−'));
export const vec = (v: Row) => `(${v.map(fix).join(', ')})`;

/** One weight of attention, its cell brighter the larger it is; a masked stone shows no number. */
export function Gaze({ w, masked = false }: { w: number; masked?: boolean }) {
  return (
    <td className={`gaze-cell${masked ? ' masked' : ''}`} style={{ '--w': w } as CSSProperties}>
      {masked ? 'masked' : fix(w)}
    </td>
  );
}

/** Which token asks: the same picker at every station that has one. */
export function AskingToken({ id, tokens, value, onChange }: { id: string; tokens: readonly string[]; value: number; onChange(i: number): void }) {
  return (
    <div className="form-row">
      <label className="small" htmlFor={id}>
        Asking token
      </label>
      <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {tokens.map((t, i) => (
          <option key={t} value={i}>
            {t}
          </option>
        ))}
      </select>
    </div>
  );
}
