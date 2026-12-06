/**
 * The link checker's logic (ADR 0025), with no network of its own: what to
 * check, how a response is read, and the report. scripts/check-links.ts does
 * the fetching.
 */

/** Where each link appears, by url. */
export type Links = Map<string, string[]>;

/**
 * Every https link in the content, with where it appears. A value is a link
 * if it is a string that starts with https://; a `doi` field adds its
 * https://doi.org/ address. Paths name array items by their `id` when they
 * have one, so a broken link points at the place, not at an index.
 */
export function collectLinks(roots: Readonly<Record<string, unknown>>): Links {
  const links: Links = new Map();
  const seen = new WeakSet<object>();
  const add = (url: string, path: string) => {
    const at = links.get(url);
    if (at) at.push(path);
    else links.set(url, [path]);
  };
  const walk = (v: unknown, path: string) => {
    if (typeof v === 'string') {
      if (v.startsWith('https://')) add(v, path);
      return;
    }
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    if (Array.isArray(v)) {
      v.forEach((x, i) => {
        const id = x && typeof x === 'object' && typeof (x as { id?: unknown }).id === 'string' ? (x as { id: string }).id : String(i);
        walk(x, `${path}[${id}]`);
      });
      return;
    }
    for (const [k, x] of Object.entries(v)) {
      if (k === 'doi' && typeof x === 'string' && x) add(`https://doi.org/${x}`, `${path}.doi`);
      else walk(x, `${path}.${k}`);
    }
  };
  for (const [name, v] of Object.entries(roots)) walk(v, name);
  return links;
}

/** What a visit to a link came to. `status` is the last response's; `error` is set when there was none. */
export interface Visit {
  readonly url: string;
  readonly status?: number;
  readonly finalUrl?: string;
  readonly error?: string;
}

export type Verdict = 'ok' | 'redirected' | 'unverified' | 'broken';

/** Sites that refuse automated visits (a 401, 403 or 429 to any robot): such an answer says nothing about the link. */
export const BLOCKERS: readonly string[] = ['claude.ai', 'chatgpt.com', 'gemini.google.com'];
/** Hosts whose links are meant to redirect: a DOI always sends you to the publisher. */
export const REDIRECTORS: readonly string[] = ['doi.org'];

const hostOf = (u: string): string => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};
const inList = (host: string, list: readonly string[]) => list.some((h) => host === h || host.endsWith(`.${h}`));
/** Query parameters a site adds on its own (Google picks a page language), which say nothing about the link. */
const NOISE_PARAMS = ['hl'];

/**
 * Whether a redirect leaves the link as good as it was: the same page once a
 * fragment, a trailing slash, www and a language parameter are set aside, or
 * a page under the one linked (a site's or a course's root opening on its
 * first page).
 */
const sameOrUnder = (from: string, to: string): boolean => {
  const parse = (u: string) => {
    try {
      const x = new URL(u);
      for (const p of NOISE_PARAMS) x.searchParams.delete(p);
      return { host: x.hostname.replace(/^www\./, ''), path: x.pathname.replace(/\/+$/, ''), search: x.searchParams.toString() };
    } catch {
      return null;
    }
  };
  const a = parse(from);
  const b = parse(to);
  if (!a || !b || a.host !== b.host) return false;
  if (a.path === b.path) return a.search === b.search;
  return !a.search && b.path.startsWith(`${a.path}/`);
};

/** Read a visit. Only `broken` fails the run; a redirect is worth updating, an unverified link is checked by hand. */
export function verdict(v: Visit, blockers: readonly string[] = BLOCKERS, redirectors: readonly string[] = REDIRECTORS): Verdict {
  const host = hostOf(v.url);
  if (v.status === undefined) return 'broken';
  if ([401, 403, 429, 999].includes(v.status) && inList(host, blockers)) return 'unverified';
  if (v.status >= 400) return 'broken';
  if (v.finalUrl && !sameOrUnder(v.url, v.finalUrl) && !inList(host, redirectors)) return 'redirected';
  return 'ok';
}

/** Whether a visit is worth one more try: no answer at all, or a server error. */
export const worthRetry = (v: Visit): boolean => v.status === undefined || v.status >= 500;

export interface Checked extends Visit {
  readonly verdict: Verdict;
  readonly at: readonly string[];
}

/** The report, in Markdown: broken first, then redirected and unverified, then a count of the rest. */
export function report(checked: readonly Checked[]): string {
  const of = (k: Verdict) => checked.filter((c) => c.verdict === k);
  const broken = of('broken');
  const redirected = of('redirected');
  const unverified = of('unverified');
  const where = (c: Checked) => c.at.map((p) => `\`${p}\``).join(', ');
  const lines = [
    `# Link check`,
    '',
    `${checked.length} links: ${of('ok').length} ok, ${redirected.length} redirected, ${unverified.length} unverified, ${broken.length} broken.`,
  ];
  if (broken.length) {
    lines.push('', '## Broken', '');
    for (const c of broken) lines.push(`- ${c.url} — ${c.status ?? c.error ?? 'no answer'} — ${where(c)}`);
  }
  if (redirected.length) {
    lines.push('', '## Redirected (worth updating)', '');
    for (const c of redirected) lines.push(`- ${c.url} → ${c.finalUrl} — ${where(c)}`);
  }
  if (unverified.length) {
    lines.push('', '## Unverified (the site refuses automated visits: check by hand)', '');
    for (const c of unverified) lines.push(`- ${c.url} — ${c.status} — ${where(c)}`);
  }
  return lines.join('\n') + '\n';
}

/**
 * Run `visit` over every url: at most `limit` at once and one at a time per
 * host, so no site gets a burst. Results come back in the urls' order.
 */
export async function visitAll(urls: readonly string[], visit: (url: string) => Promise<Visit>, limit = 6): Promise<Visit[]> {
  const results: Visit[] = new Array(urls.length);
  const hostBusy = new Map<string, Promise<unknown>>();
  let next = 0;
  const worker = async () => {
    while (next < urls.length) {
      const i = next++;
      const url = urls[i]!;
      const host = hostOf(url);
      const before = hostBusy.get(host) ?? Promise.resolve();
      const mine = before.then(() => visit(url));
      hostBusy.set(host, mine.catch(() => undefined));
      results[i] = await mine;
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, urls.length) }, worker));
  return results;
}
