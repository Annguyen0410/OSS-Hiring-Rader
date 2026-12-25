# OSS Hiring Radar

**Find a starter issue at a tech company near you.**

OSS Hiring Radar is an in-browser agent over a snapshot of **75 Los Angeles and Orange County employers**, **4,273 public repos** and **250 labeled starter issues**. It matches them to your stack and drive time, then builds a **7-day open-source contribution plan**.

Built for **GenHacks 2026**, track: **AI, Agentic Systems, Cybersecurity, and Dev Tools**.

- **Live demo:** [https://annguyen0410.github.io/OSS-Hiring-Rader/](https://annguyen0410.github.io/OSS-Hiring-Rader/)
- **Demo video:** [https://youtu.be/bVenTXykcQ8](https://youtu.be/bVenTXykcQ8)
- **Full research dossier (Tiếng Việt):** [report.html](report.html)
- **Cost to run:** $0. Static hosting is free and browsing needs no API key. Chat uses the visitor's own LLM key: Google AI Studio (default, free tier) is tested; the settings panel also lists Groq (free tier), OpenRouter (free models), Otari, OpenAI and Anthropic.

## What it does

1. **Ask the Radar.** A two-agent network runs fully in the browser tab:
   - `radar_guide` (front agent) answers with the site's six tools. It can look up the snapshot, search companies, list starter issues, find self-serve repos, compute a 7-day plan, and filter the visible directory.
   - `outreach_coach` (specialist, no tools) turns facts from the guide into a short GitHub issue comment, bug report, pull request description or recruiter message, with `[bracketed]` placeholders for what only the visitor knows.
2. **Browse without a key.** The Explore section is a working directory: filter by stack, drive time from Anaheim, company size and "only companies with labeled starter issues". It calls the same functions as the agent's `website_show_matches` action, so asking "show me TypeScript companies within 40 minutes on the page" changes the directory.
3. **A computed 7-day plan.** `website_get_week_plan` runs in code over the snapshot: 2–3 companies that fit the stack and drive limit, a primary issue or repo, a backup, and seven daily steps with links and minutes for the visitor's weekly hours.
4. **Clear limits.** The agent cannot apply to jobs, send messages, post comments or open pull requests. When asked, it says so and gives the match list, GitHub links, the plan and the dossier. Every issue and repo link comes from the 21 Dec 2026 snapshot, and the page says to check GitHub before acting.

## How it works

```
index.html + styles.css      landing page, filter directory, how-it-works, limits
radar-app.js                 App.page: directory state, rendering, showMatches()
radar-core.js                pure data logic: filters, refusals, 7-day plan, overview
data/radar-data.js           generated ES module with the snapshot (no fetch, no server)
site-actions.js              registers the six website actions with the runtime
site.js                      AssistantMount: boots the runtime, greeting, quick questions
oss_hiring_radar.hocon       source of the two-agent network (built to .network.json)
agent-manifest.json          manifest: network, default router (Google AI Studio), six local-only agent tools
runtime/                     reference browser runtime (unchanged, Apache-2.0)
report.html                  original research dossier (Tiếng Việt)
tests/radar.test.mjs         11 integration tests: registry, schema, page DOM, agent runs
```

- **One set of rules.** The page, the actions and the tests all call `RadarCore` / `App.page` in `radar-core.js` and `radar-app.js`. Tool handlers in `site-actions.js` only wrap page methods; no business rule is copied there.
- **Typed actions, validated twice.** `agent-manifest.json` lists six `agentTools`; the runtime validates every call against its JSON schema before the action runs, and the action itself returns `{ok: false, reason, field}` on bad input without changing anything.
- **The plan is computed in code.** `get_week_plan` uses only snapshot rows (issue URLs, self-serve repos, company repos) and is deterministic. The instructions tell the agent not to write a plan from memory.
- **One write action, easy to undo.** `show_matches` changes only what the page displays; the visitor can reset it with the form. That is why there are no confirmation dialogs and no irreversible actions (`DIALOGS = {}`).
- **Rendering is DOM-safe.** All dynamic content is built with `createElement` and `textContent`; nothing from the data or the visitor goes through `innerHTML`.
- **The page works without the assistant.** If the runtime or network fails, the directory and dossier still load.
- **Reference runtime.** The chat UI, settings panel, BYOK handling and MCP bridge come from the `agentify-website` runtime of the Open Agentic Web project, copied unchanged. The site-specific work is the network file, manifest, actions, page code and tests.

### Agent tools (called as `website_<name>`)

| Action | Kind | What it does |
| --- | --- | --- |
| `get_radar_overview` | read | Counts, top-10 shortlist with plain-text reasons, valid stacks, snapshot limits. |
| `search_companies` | read | Filters by stack, `max_drive_min` (10–90), `tier` (big/mid/startup), `starter_only`; returns fit-sorted companies with counts, self-serve repos, best repo and links. |
| `list_starter_issues` | read | Labeled starter issues by language, `company_id`, `kind`, tier and drive limit; best rank first. |
| `find_self_serve_repos` | read | Small, active repos to hunt for a bug without a labeled issue, by language and drive limit. |
| `get_week_plan` | read | Rule-based 7-day plan for a stack, drive limit, weekly hours and goal (`starter_issue`, `self_serve`, `mixed`), with fallbacks when the snapshot has no issues. |
| `show_matches` | write | Filters the visible directory and issue list; returns the new version, counts and top names. |

## The data

- `data/companies.json` is the research snapshot from **21 Dec 2026** (generated 2026-12-21T02:21:47Z), origin Anaheim, CA.
- 75 employers: 30 big, 23 mid-size, 22 startups. 80 GitHub orgs, 4,273 public repos scanned, 250 labeled starter issues (`good first issue` / `help wanted`), 36 self-serve repos, 32 companies with no usable open-source surface.
- `data/radar-data.js` is generated from it by `scripts/build_data_module.py`, which keeps only the fields the site reads (the browser and the tests import it as an ES module, so no server or API key is needed for data).
- **Drive minutes** are free-flow OSRM estimates from Anaheim; `peak_min` is an estimate of about 1.4 times longer. Confirm with a maps app at commute time.
- **Starter issues** live mostly at big companies; `search_companies` matches a company to a stack only through the repos listed for it in the snapshot. `list_starter_issues` searches all 250 issues across all companies.
- The dossier [report.html](report.html) holds the full Vietnamese analysis (method, shortlist, no-OSS list, self-serve list). Its outreach templates use `[placeholders]` in place of personal details, and neither the dossier nor the data contains a phone number, email, personal handle, real name or resume notes.

## Limits

- This is a **snapshot**, not a live GitHub connection. Issues and repos change daily; open the link and check before you comment.
- Open source is **not a hiring pipeline**. A merged pull request shows your work in public; it does not guarantee an interview or a job. Never ask for a job in a repo.
- The site **cannot apply, send or post**. It drafts text; the visitor sends it.
- The list covers 75 surveyed employers within about 54 minutes of Anaheim. It is not every employer in the region.
- **No accounts and no tracking.** There is no backend. After the page loads, the only network requests go to the LLM provider the visitor configures, when they chat. The visitor's key stays in their browser.

## Run it locally

Needs Node.js 22 or newer. No install step, no dependencies.

```bash
node serve.mjs
# OSS Hiring Radar preview: http://127.0.0.1:8080/
```

Open the URL. Browsing and the filter directory work immediately. To chat:

1. Open **⚙ AI model settings** in the assistant.
2. Select **Google AI Studio** (free tier) to open its key page, create a key, and paste it into the API key field. The panel fills in `https://generativelanguage.googleapis.com/v1beta/openai` and `models/gemini-3.8-flash`. The panel also lists **Groq** (free tier), **OpenRouter** (Connect with OpenRouter uses a free model), **Otari**, **OpenAI** and **Anthropic**.
3. Select **Save and start**. The page reloads with your key saved in this browser.
4. For recording, or if the provider says the model is busy or has reached its limit, open **Advanced settings (optional)**, set Model to `models/gemini-3.5-flash-lite` (it replies in a few seconds and has its own free quota), and select **Save and start** again. The free tier of `models/gemini-3.8-flash` allows 20 requests per day per project, and the model is often busy. The network's own default model, used when the Model field is empty, is `models/gemini-3.5-flash-lite`.

The key stays in this browser and is sent only to the provider you chose. On `localhost` and `127.0.0.1` the runtime also mirrors saved setups to a local cookie for 180 days; after testing, select **Delete setup** under Advanced settings and close the tab.

Run the tests (real runtime + real page code + a scripted model, no LLM calls):

```bash
node --test tests/radar.test.mjs
```

Run the Open Agentic Web conformance check (Chrome needed). With a Google AI Studio key in `CONFORMANCE_GEMINI_API_KEY` it also makes one real model request to `models/gemini-3.8-flash`; without the variable it skips that request and still reports PASS. The check's real request uses that model, not the lite fallback: if the model is busy or its free daily quota is used up, run the command without the variable or retry after the daily reset:

```bash
CONFORMANCE_GEMINI_API_KEY="<your Gemini key>" node <path-to-agentify-website>/conformance/check_site.mjs http://127.0.0.1:8080/ --local-site --chrome "<path-to-chrome>"
```

Rebuild the data module after changing the snapshot:

```bash
python scripts/build_data_module.py
```

The agent network files (`oss_hiring_radar.network.json`, `agent-mcp.json`, `.well-known/`, `bridge/`) are checked in. They are generated from `oss_hiring_radar.hocon` and `agent-manifest.json` by the agentify-website skill script, so do not edit them by hand:

```bash
node <path-to-agentify-website>/scripts/build_network.mjs oss_hiring_radar.hocon --manifest agent-manifest.json
node <path-to-agentify-website>/scripts/build_network.mjs oss_hiring_radar.hocon --manifest agent-manifest.json --check
```

## Deploy

Everything is static: no build step and no environment variables.

- **GitHub Pages (recommended, free):** the repo is already on GitHub at `Annguyen0410/OSS-Hiring-Rader`; enable Pages under Settings → Pages → Deploy from a branch → `main` / `/ (root)`. `.nojekyll` is included so `.well-known/` is served as-is. The site works under a subpath such as `https://annguyen0410.github.io/OSS-Hiring-Rader/`.
- **Netlify Drop:** drag this folder onto Netlify Drop. `_headers` adds CORS for the manifest, network and `.well-known` files.
- **Any static host:** upload the whole folder; keep the file names and folder structure.

Step-by-step commands and the GenHacks submission text are in [SUBMISSION.md](SUBMISSION.md).

## Credits and license

- Page code, network design and tests: MIT (see [LICENSE](LICENSE)).
- `runtime/` is the reference browser runtime from the `agentify-website` skill of the Open Agentic Web project, copied unchanged under its Apache-2.0 license.
- Data: public GitHub information and OSRM route estimates, compiled in the OSS Hiring Radar snapshot (21 Dec 2026). Not affiliated with or endorsed by any company listed.
