# ADR 0025 — Checking the content's external links

Status: accepted · done · 2026-12-06

## Context

The content sends learners to 86 external pages: the journey's resources,
the kits' references, the UCI datasets and their DOIs, and the three AI
assistants. Those sites move and retire pages, and nothing here would notice.
ADR 0014 already found that claude.ai refuses automated visits (HTTP 403).

## Decision

A link checker, `npm run check:links` (`scripts/check-links.ts`, with its
logic in `scripts/lib/links.ts`):

- **What it checks:** links are collected from the loaded content (`JOURNEY`,
  `STUDY_KITS`, `ASSISTANTS`), not by searching the source. Any string that
  starts with `https://` is a link, and a `doi` field adds its
  `https://doi.org/` address. Each link is checked once and listed with every
  place it appears, with items named by id: `JOURNEY.nodes[w1-camp].resources[0].url`.
- **How it visits:**
  - a GET that follows redirects, with a 20 s timeout;
  - at most six visits at once, and one at a time per site;
  - one more try after no answer or a 5xx.
  The User-Agent is generic and carries nothing about whoever runs it. Node's
  header limit is raised, because Gemini answers with more headers than the
  default allows.
- **How it reads the answers:**
  - **broken:** no answer, or a 4xx or 5xx. The run fails only on broken links.
  - **unverified:** a 401, 403 or 429 from a site listed as refusing robots
    (claude.ai, chatgpt.com, gemini.google.com). Such a link is checked by hand.
  - **redirected:** the page now lives at another address. The link still
    works, and the report suggests updating it. Some redirects don't count:
    - a language parameter the site adds (Google's `?hl=`);
    - a fragment, a trailing slash or `www`;
    - a root that opens on a page under it, such as a course's first chapter;
    - DOIs, which always redirect to the publisher.
  - **ok:** everything else.
- **When it runs:** weekly (Mondays, 06:17 UTC) and on demand, in
  `.github/workflows/links.yml`, with the report in the job summary. It does
  not run on pull requests: it depends on other people's sites, and a site
  down for an hour would block work that has nothing to do with it.

## Consequences

- First run (2026-12-06): 86 links, 81 ok, no broken.
  - **Redirected (4):** the three 3Blue1Brown topic pages (`/topics/x` now
    goes to `/?topic=x`) and Anthropic's "Building effective agents" (now
    under `/research/`). They still worked, and were updated the same day
    (see below).
  - **Unverified (1):** claude.ai, as expected.
- Vitest covers the collection, the reading of answers, the visit limits and
  the report, with no network.
- A site that starts refusing robots shows up as broken. If a check by hand
  shows the page is fine, add the site to `BLOCKERS`.

## Update — redirects fixed (2026-12-06)

The four redirected links now point at their final addresses:

- the 3Blue1Brown pages `?topic=linear-algebra`, `?topic=calculus` and
  `?topic=neural-networks`;
- Anthropic's `/research/building-effective-agents`.

Each is defined once in `src/content/journey.ts` and shared by every place
that cites it. The checker now reports 86 links: 85 ok, 0 redirected,
0 broken, and claude.ai unverified.
