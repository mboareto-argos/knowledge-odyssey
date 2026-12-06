/**
 * Check every external link in the content (ADR 0025).
 *
 *   npm run check:links                report on the console (and in the
 *                                      GitHub job summary when there is one)
 *
 * Exits with 1 only if a link is broken. Redirected links are listed to be
 * updated, and links on sites that refuse robots to be checked by hand.
 * It needs the network, so it runs weekly and on demand, not on every PR.
 * The npm script raises Node's header limit: some sites (Gemini) answer with
 * more headers than Node accepts by default.
 */
import { appendFileSync } from 'node:fs';
import { ASSISTANTS } from '../src/content/assistants';
import { JOURNEY } from '../src/content/journey';
import { STUDY_KITS } from '../src/content/studyKits';
import { collectLinks, report, verdict, visitAll, worthRetry, type Checked, type Visit } from './lib/links';

const TIMEOUT_MS = 20_000;
// A generic browser-like client: no name, address or anything else about whoever runs it.
const HEADERS = { 'user-agent': 'Mozilla/5.0 (compatible; link-check/1.0)', accept: 'text/html,application/xhtml+xml,*/*;q=0.8' };

async function once(url: string): Promise<Visit> {
  try {
    const res = await fetch(url, { redirect: 'follow', headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
    await res.body?.cancel();
    return { url, status: res.status, finalUrl: res.url };
  } catch (e) {
    const err = e as Error & { cause?: { code?: string } };
    return { url, error: err.cause?.code ?? err.name ?? String(e) };
  }
}

async function visit(url: string): Promise<Visit> {
  const first = await once(url);
  if (!worthRetry(first)) return first;
  await new Promise((r) => setTimeout(r, 2000));
  return once(url);
}

const links = collectLinks({ JOURNEY, STUDY_KITS, ASSISTANTS });
const urls = [...links.keys()];
console.log(`Checking ${urls.length} links…`);
const visits = await visitAll(urls, visit);
const checked: Checked[] = visits.map((v) => ({ ...v, verdict: verdict(v), at: links.get(v.url)! }));
const text = report(checked);
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
process.exit(checked.some((c) => c.verdict === 'broken') ? 1 : 0);
