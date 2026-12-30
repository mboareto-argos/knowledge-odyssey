import { useState, type ReactNode } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { Asked } from '../../content/kits/schema';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';

interface Station {
  readonly id: string;
  readonly label: string;
  readonly text: string;
}
interface Props {
  title: string;
  stations: readonly Station[];
  station: Station;
  onStation(id: string): void;
  reference: { readonly title: string; readonly url: string };
  tutor: { readonly summary: string; readonly prompt: string };
  journal?: { label: string; go(): void } | undefined;
  children: ReactNode;
}

/** The frame of the Scriptorium's three widgets: title, stations, reading, the tutor's prompt and the way to the practice. */
export function StationPanel({ title, stations, station, onStation, reference, tutor, journal, children }: Props) {
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  return (
    <>
      <h2 id="ipanel-title">{title}</h2>
      <ol className="loop-stations" aria-label={`${title}, station by station`}>
        {stations.map((x) => (
          <li key={x.id}>
            <button type="button" className={x.id === station.id ? 'on' : ''} aria-pressed={x.id === station.id} onClick={() => onStation(x.id)}>
              {x.label}
            </button>
          </li>
        ))}
      </ol>
      <p className="station-text" aria-live="polite">
        <b>{station.label}:</b> {station.text}
      </p>
      {children}
      <p className="small">
        Further reading:{' '}
        <a href={reference.url} target="_blank" rel="noreferrer noopener">
          {reference.title} ↗
        </a>
      </p>
      <details>
        <summary>{tutor.summary}</summary>
        <p className="muted small">Suggested: ChatGPT, for small problems one step at a time. The prompt works in any of the three.</p>
        <AssistantPicker value={ai} onChange={setAi} />
        <PromptBox prompt={tutor.prompt} assistant={assistantOf(ai)} rows={7} />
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

/** The verdict on an answer, read aloud when it lands. `otherwise` replaces “Not this time.” */
export function Said({ right, otherwise = 'Not this time.', children }: { right: boolean; otherwise?: string; children: ReactNode }) {
  return (
    <p className="small" aria-live="polite">
      <b className={right ? 'ok' : 'error'}>{right ? 'Right.' : otherwise}</b> {children}
    </p>
  );
}

/** A question with one right option; what it hides (`children`) shows once an option is chosen. */
export function Ask({ ask, chosen, onChoose, children }: { ask: Asked; chosen: string | undefined; onChoose(id: string): void; children?: ReactNode }) {
  return (
    <>
      <div className="form-row stacked">
        <span className="small">{ask.q}</span>
        <Segmented label="Your guess" value={chosen ?? ''} options={ask.options.map((o) => [o.id, o.label] as const)} onChange={onChoose} />
      </div>
      {chosen !== undefined && (
        <>
          <Said right={ask.options.find((o) => o.id === chosen)?.right === true}>{ask.because}</Said>
          {children}
        </>
      )}
    </>
  );
}

/** A percentage with one decimal, and two under 0.1%. */
export const percent = (p: number) => `${Number((100 * p).toFixed(p < 0.001 ? 2 : 1))}%`;
