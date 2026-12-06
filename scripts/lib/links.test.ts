import { describe, expect, it } from 'vitest';

import { ASSISTANTS } from '../../src/content/assistants';
import { JOURNEY } from '../../src/content/journey';
import { STUDY_KITS } from '../../src/content/studyKits';
import { collectLinks, report, verdict, visitAll, worthRetry, type Checked, type Visit } from './links';

describe('collecting links', () => {
  it('finds nested links and DOIs once each, with every place they appear, naming items by id', () => {
    const links = collectLinks({
      A: { nodes: [{ id: 'w1-camp', resources: [{ url: 'https://a.test/x' }, { url: 'https://b.test/' }] }, { id: 'w1-library', more: { url: 'https://a.test/x' } }] },
      B: { datasets: [{ doi: '10.1/abc', url: 'http://insecure.test/', note: 'see https://inline.test in prose' }] },
    });
    expect([...links.keys()]).toEqual(['https://a.test/x', 'https://b.test/', 'https://doi.org/10.1/abc']);
    expect(links.get('https://a.test/x')).toEqual(['A.nodes[w1-camp].resources[0].url', 'A.nodes[w1-library].more.url']);
    expect(links.get('https://doi.org/10.1/abc')).toEqual(['B.datasets[0].doi']);
  });

  it('survives a shared object and a cycle', () => {
    const shared = { url: 'https://s.test/' };
    const loop: Record<string, unknown> = { shared };
    loop.self = loop;
    expect(collectLinks({ loop, again: shared }).get('https://s.test/')).toEqual(['loop.shared.url']);
  });

  it('finds the content’s links: resources, kit references, datasets and their DOIs, and the assistants', () => {
    const links = collectLinks({ JOURNEY, STUDY_KITS, ASSISTANTS });
    const urls = [...links.keys()];
    expect(urls.length).toBeGreaterThan(50);
    expect(urls.every((u) => u.startsWith('https://'))).toBe(true);
    expect(urls).toContain('https://claude.ai/new');
    expect(urls.some((u) => u.startsWith('https://doi.org/10.24432/'))).toBe(true);
    expect(urls.some((u) => u.startsWith('https://archive.ics.uci.edu/'))).toBe(true);
    // Places are named, not numbered.
    expect([...links.values()].flat().some((p) => p.startsWith('JOURNEY.nodes[w1-'))).toBe(true);
  });
});

describe('reading a visit', () => {
  const v = (status: number | undefined, url = 'https://docs.test/page', finalUrl = url): Visit => ({ url, status, finalUrl, ...(status === undefined ? { error: 'ENOTFOUND' } : {}) });

  it('calls a 2xx at the same address ok, ignoring a fragment, a trailing slash and www', () => {
    expect(verdict(v(200))).toBe('ok');
    expect(verdict(v(200, 'https://docs.test/page#part', 'https://www.docs.test/page/'))).toBe('ok');
  });

  it('sets aside a language the site picks, and a root opening on a page under it', () => {
    expect(verdict(v(200, 'https://docs.test/guide', 'https://docs.test/guide?hl=pt-br'))).toBe('ok');
    expect(verdict(v(200, 'https://docs.test/learn/course', 'https://docs.test/learn/course/chapter1/1'))).toBe('ok');
    expect(verdict(v(200, 'https://docs.test', 'https://docs.test/en/latest/'))).toBe('ok');
    // Under another page, or on another site, is a move.
    expect(verdict(v(200, 'https://docs.test/topics/x', 'https://docs.test/?topic=x'))).toBe('redirected');
    expect(verdict(v(200, 'https://docs.test/a', 'https://other.test/a'))).toBe('redirected');
    expect(verdict(v(200, 'https://docs.test/engineering/post', 'https://docs.test/research/post'))).toBe('redirected');
  });

  it('calls a 2xx somewhere else redirected, except on hosts meant to redirect', () => {
    expect(verdict(v(200, 'https://docs.test/old', 'https://docs.test/new'))).toBe('redirected');
    expect(verdict(v(200, 'https://doi.org/10.1/abc', 'https://publisher.test/article'))).toBe('ok');
  });

  it('calls a robot refusal unverified only on sites known to refuse robots', () => {
    expect(verdict(v(403, 'https://claude.ai/new'))).toBe('unverified');
    expect(verdict(v(429, 'https://gemini.google.com/app'))).toBe('unverified');
    expect(verdict(v(403))).toBe('broken');
  });

  it('calls a 4xx, a 5xx and no answer broken', () => {
    expect(verdict(v(404))).toBe('broken');
    expect(verdict(v(500))).toBe('broken');
    expect(verdict(v(undefined))).toBe('broken');
    expect(verdict(v(404, 'https://claude.ai/missing'))).toBe('broken');
  });

  it('tries again only after no answer or a server error', () => {
    expect(worthRetry(v(undefined))).toBe(true);
    expect(worthRetry(v(503))).toBe(true);
    expect(worthRetry(v(404))).toBe(false);
    expect(worthRetry(v(200))).toBe(false);
  });
});

describe('visiting', () => {
  it('keeps the order, never runs two visits to one host at once, and stays under the limit', async () => {
    const urls = ['https://a.test/1', 'https://a.test/2', 'https://b.test/1', 'https://c.test/1', 'https://a.test/3', 'https://b.test/2'];
    const busy = new Map<string, number>();
    let running = 0;
    let peak = 0;
    const out = await visitAll(
      urls,
      async (url) => {
        const host = new URL(url).hostname;
        expect(busy.get(host) ?? 0).toBe(0);
        busy.set(host, 1);
        peak = Math.max(peak, ++running);
        await new Promise((r) => setTimeout(r, 5));
        busy.set(host, 0);
        running--;
        return { url, status: 200, finalUrl: url };
      },
      3,
    );
    expect(out.map((o) => o.url)).toEqual(urls);
    expect(peak).toBeLessThanOrEqual(3);
  });
});

describe('the report', () => {
  it('lists broken links first with where they appear, then redirects and unverified ones', () => {
    const c = (url: string, verdict: Checked['verdict'], extra: Partial<Checked> = {}): Checked => ({ url, verdict, status: 200, finalUrl: url, at: ['X.y'], ...extra });
    const text = report([c('https://ok.test/', 'ok'), c('https://gone.test/', 'broken', { status: 404 }), c('https://old.test/', 'redirected', { finalUrl: 'https://new.test/' }), c('https://claude.ai/new', 'unverified', { status: 403 })]);
    expect(text).toContain('4 links: 1 ok, 1 redirected, 1 unverified, 1 broken.');
    expect(text.indexOf('## Broken')).toBeLessThan(text.indexOf('## Redirected'));
    expect(text).toContain('- https://gone.test/ — 404 — `X.y`');
    expect(text).toContain('- https://old.test/ → https://new.test/');
  });
});
