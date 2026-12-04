import { useEffect, useId, useState, type ReactNode } from 'react';

import { ASSISTANTS, type Assistant, type AssistantId } from '../../content/assistants';
import type { Resource } from '../../content/schema';

/** Pieces several interior panels share: copying, prompts, a segmented choice and a link card. */

export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange(v: T): void }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map(([id, name]) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} className={value === id ? 'on' : ''} onClick={() => onChange(id)}>
          {name}
        </button>
      ))}
    </div>
  );
}

export function AssistantPicker({ value, onChange }: { value: AssistantId; onChange(id: AssistantId): void }) {
  return <Segmented label="AI assistant" value={value} options={ASSISTANTS.map((a) => [a.id, a.name] as const)} onChange={onChange} />;
}

export const assistantOf = (id: AssistantId): Assistant => ASSISTANTS.find((a) => a.id === id)!;

/** Copy text: the Clipboard API, or a selected text area where it is unavailable (plain http on a phone). */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = document.createElement('textarea');
    t.value = text;
    t.setAttribute('readonly', '');
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.append(t);
    t.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    t.remove();
    return ok;
  }
}

/** A copy button that says whether it worked. */
export function CopyButton({ text, label = 'Copy', className = 'ghost small-btn' }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  useEffect(() => setCopied(null), [text]);
  return (
    <>
      <button type="button" className={className} onClick={async () => setCopied((await copyText(text)) ? 'yes' : 'no')}>
        {label}
      </button>
      <span className={`small ${copied === 'yes' ? 'ok' : 'muted'}`} role="status">
        {copied === 'yes' ? 'Copied.' : copied === 'no' ? 'Could not copy: select the text and copy it.' : ''}
      </span>
    </>
  );
}

/** A command or code block with its copy button. */
export function Code({ text, label }: { text: string; label: string }) {
  return (
    <div className="code">
      <pre aria-label={label}>
        <code>{text}</code>
      </pre>
      <div className="form-row">
        <CopyButton text={text} />
      </div>
    </div>
  );
}

export function PromptBox({ prompt, assistant, rows = 9, title }: { prompt: string; assistant: Assistant; rows?: number; title?: ReactNode }) {
  const id = useId();
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  useEffect(() => setCopied(null), [prompt]);
  return (
    <div className="prompt-box">
      <label className="muted small" htmlFor={id}>
        {title ?? <>Prompt for {assistant.name}</>}
      </label>
      <textarea id={id} readOnly value={prompt} rows={rows} onFocus={(e) => e.currentTarget.select()} />
      <div className="form-row">
        <button type="button" className="small-primary" onClick={async () => setCopied((await copyText(prompt)) ? 'yes' : 'no')}>
          Copy prompt
        </button>
        <a className="ghost" href={assistant.url} target="_blank" rel="noreferrer noopener">
          Open {assistant.name} ↗
        </a>
        <span className={`small ${copied === 'yes' ? 'ok' : 'muted'}`} role="status">
          {copied === 'yes' ? 'Copied — paste it in a new chat.' : copied === 'no' ? 'Could not copy: select the text and copy it.' : ''}
        </span>
      </div>
      <p className="muted small">Nothing is sent from here: you paste and send the prompt yourself, signed in to {assistant.name}.</p>
    </div>
  );
}

const RESOURCE_KIND: Record<string, string> = { video: 'Video', book: 'Book', course: 'Course', docs: 'Documentation', paper: 'Paper', code: 'Code', site: 'Website' };

export function ResourceCard({ r }: { r: Resource }) {
  return (
    <li>
      <span className="kicker">{r.kind ? RESOURCE_KIND[r.kind] : 'Resource'}</span>
      <b>{r.title}</b>
      {r.note && <p className="small">{r.note}</p>}
      {r.url ? (
        <a className="small-primary" href={r.url} target="_blank" rel="noreferrer noopener">
          Open {new URL(r.url).hostname.replace(/^www\./, '')} ↗
        </a>
      ) : (
        <span className="muted small">Link pending — no official address checked yet.</span>
      )}
    </li>
  );
}
