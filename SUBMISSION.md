# GenHacks 2026 submission pack

**Deadline:** 26 Dec 2026, 5:00 PM EST = 2:00 PM PST = **27 Dec 2026, 05:00 giờ Việt Nam**.

**Track:** AI, Agentic Systems, Cybersecurity, and Dev Tools.

**Project:** OSS Hiring Radar, an in-browser agent over a snapshot of 75 Los Angeles and Orange County employers, their public repos, labeled starter issues and a computed 7-day contribution plan.

## 1. What you must submit

| Item | Status | Where |
| --- | --- | --- |
| Project page on Devpost (name, what it does, how it was built, tools used) | Copy from section 4 | Devpost |
| Demo video, 3 minutes or less, on YouTube or Vimeo with embedding turned on | Record with section 5 | Devpost |
| Public GitHub repo link | Already pushed: https://github.com/Annguyen0410/OSS-Hiring-Rader | Devpost |
| Track selected | AI, Agentic Systems, Cybersecurity, and Dev Tools | Devpost |
| Live site link (strongly recommended, free) | Deploy with section 2 | Devpost + README |

## 2. Publish the site and the repo

### GitHub repo (already pushed)

The project folder is a git repo on `main`. Remote `origin` points to https://github.com/Annguyen0410/OSS-Hiring-Rader, and commits are authored as `Huynh Thien An Nguyen <62314413+Annguyen0410@users.noreply.github.com>` (your GitHub account). All commits are already on GitHub. Check the author with:

```bash
cd "D:\Code folder\GenHack"
git log -1 --format="%an <%ae>"
```

For later edits, commit and push:

```bash
cd "D:\Code folder\GenHack"
git add .
git commit -m "what changed"
git push
```

### GitHub Pages (free, static, works under a subpath)

On GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → main → / (root) → Save**.

Wait a minute or two. The site is at `https://annguyen0410.github.io/OSS-Hiring-Rader/`.

Notes:
- `.nojekyll` is already in the repo, so `.well-known/` and every other file are served unchanged.
- All paths in the page are relative, so the site works from the subpath.
- Do not commit a `.env` file or any API key. `.gitignore` already excludes them.
- The repo name is spelled `Rader`. If you rename it on GitHub, update the remote: `git remote set-url origin https://github.com/Annguyen0410/<new-name>.git`.

### Optional: Netlify Drop

Drag the whole `GenHack` folder onto Netlify Drop. `_headers` adds CORS headers for the manifest, network and `.well-known` files and the sandbox-worker CSP.

### After deploying

- In `README.md`, put the live URL on the **Live demo** line, then commit and push.
- Open the live URL in a private window and check: the directory shows 6 cards, the filter buttons work, and the assistant panel loads (the **⚙ AI model settings** panel is visible under the chat). You do not need a key just to load the page.

## 3. Before you record: set up the chat

The site is free to browse without a key, but the chat needs an LLM key that **you** enter in the browser. Google AI Studio has a free tier and is the default provider:

1. Open the live site (or `http://127.0.0.1:8080/` if you run `node serve.mjs`).
2. Scroll to **Ask the Radar** and open **⚙ AI model settings** below the chat panel.
3. Select **Google AI Studio** (free tier) to open its key page, sign in, and create a key. Its keys start with `AIza` or `AQ.`. Paste the key into the API key field. The panel fills in `https://generativelanguage.googleapis.com/v1beta/openai` and `models/gemini-3.8-flash`.
4. Recommended for recording: before you save, open **Advanced settings (optional)** and change Model from `models/gemini-3.8-flash` to `models/gemini-3.5-flash-lite`. It answers in a few seconds and has its own free quota. The free tier of `models/gemini-3.8-flash` allows 20 requests per day per project, and the model is often busy.
5. Select **Save and start**. The page reloads with your key saved in this browser only.
6. Send one test message: `Which companies have Python starter issues?`
7. If the provider still says the model is busy or that the limit is reached, wait a minute, or pick another model from the list (for example `models/gemini-3.1-flash-lite`) under Advanced settings, then select **Save and start** again.
8. Keep the key off screen while recording. Do not show the settings panel with the key visible.
9. After testing on your own computer, select **Delete setup** under Advanced settings and close the tab. The runtime keeps saved setups in the browser, and on localhost it also mirrors them to a local cookie for 180 days.

Other providers in the panel: **Groq** (free tier), **OpenRouter** (Connect with OpenRouter uses a free model), **Otari**, **OpenAI** and **Anthropic** (billing may be required). Google AI Studio is the provider tested with a real key for this submission.

## 4. Devpost copy

You can paste this text into the Devpost form and adjust it to your voice.

### Name

OSS Hiring Radar

### Tagline

Find a starter issue at a tech company near you.

### Inspiration

Los Angeles and Orange County have many tech companies with public GitHub repos, and some of their issues are labeled `good first issue` or `help wanted`. For a new grad, the hard part is choosing one. We started from a snapshot of 75 local employers, 80 GitHub orgs, 4,273 public repos and 250 labeled starter issues, with drive times from Anaheim, and built an agent that turns it into a shortlist and a week plan.

### What it does

OSS Hiring Radar is a static website with a two-agent network that runs in the browser tab.

- **Ask the Radar:** the front agent (`radar_guide`) uses six typed site actions: read the snapshot overview and top-10 shortlist, search companies by stack, drive time, company size and starter-issue count, list labeled starter issues, find self-serve repos for bug hunting, and compute a rule-based 7-day contribution plan. For outreach drafts it calls `outreach_coach`, a specialist with no tools that writes short GitHub issue comments, bug reports, pull request descriptions or recruiter notes from fixed templates, with bracketed placeholders and rules like "contribute first, ask about jobs later".
- **Browse without a key:** the Explore section is a working directory. Its filters call the same `showMatches()` function as the agent's `website_show_matches` action, so a request like "show me TypeScript companies within 40 minutes on the page" changes the visible list and issue rows.
- **Computed plan:** the 7-day plan comes from snapshot records, not from the model. Each refusal comes back as a plain reason. The agent cannot apply to jobs, send emails, post comments or open pull requests; when asked, it says so and offers the match list, GitHub links, the plan and the research dossier.
- **Free and private:** hosting is free. Browsing needs no API key. Chat uses the visitor's own key; Google AI Studio (default, free tier) is tested, and the settings panel also lists Groq, OpenRouter free models, Otari, OpenAI and Anthropic. The key stays in the browser and is sent only to the chosen provider. There are no accounts, no backend and no tracking.

### How we built it

- **Data:** a 21 Dec 2026 snapshot of 75 employers (30 big, 23 mid-size, 22 startups), 80 GitHub orgs, 4,273 public repos scanned, 250 labeled starter issues, 36 self-serve repos, and free-flow OSRM drive times from Anaheim. It is bundled as a generated ES module, so the page and the agent read the same data offline.
- **One set of rules:** `radar-core.js` holds the data logic and refusals; `radar-app.js` holds the page object and DOM-safe rendering (createElement and textContent only); `site-actions.js` registers six actions that wrap those page methods. The visible form and the agent call the same functions.
- **Agent network:** `oss_hiring_radar.hocon` defines `radar_guide` and the `outreach_coach` specialist, with grounding rules, site limits and CRUSE presentation rules. `agent-manifest.json` lists the six local-only agent tools and keeps the peer policy closed. A build script produces the network JSON, MCP descriptors, bridge page and `.well-known` files.
- **Runtime:** the unchanged reference browser runtime from the Open Agentic Web `agentify-website` skill (Apache-2.0): chat UI, BYOK settings, MCP bridge and tool sandbox. The site's own code is plain ES modules with no dependencies.
- **Verification:** 11 `node:test` integration tests drive the real runtime, the real page code and a scripted model: network validation, manifest and action wiring, schema refusal, company/issue/repo filters, plan determinism and fallbacks, page DOM state, form and reset behaviour, focus safety, call budget and specialist delegation. They make no LLM calls. During development the same runtime and network also ran on a real Google AI Studio key with `models/gemini-3.8-flash` and `models/gemini-3.5-flash-lite`: the guide called the site tools, returned snapshot issues, built the computed 7-day plan and delegated an outreach draft to `outreach_coach`. The Open Agentic Web conformance check (`check_site.mjs`) passes on the local site; its optional real-model request is skipped when no key is set, and when `CONFORMANCE_GEMINI_API_KEY` is set it always uses `models/gemini-3.8-flash`.

### Challenges we ran into

- **Keeping the plan trustworthy:** a model writing a weekly plan can invent repos and links. Moving the plan into a deterministic function over the snapshot, with explicit fallbacks when a stack has no labeled issues, keeps every URL in the snapshot.
- **Keeping the page and the agent in sync:** the filter form and the write action share one `showMatches()` method and one state object, so whichever side changes the directory, the other sees it.
- **Data edges:** a company can have a starter issue in a repo that is not in its listed repos, such as a Kotlin issue at Netflix. The plan and the issue list use the same issue pool, and the plan says when it falls back.
- **Static-only limits:** no backend, no database, no secrets. Data, validation and the agent all run in the browser tab.

### Accomplishments we are proud of

- A working agentic site on a free static host, with no install, account or server.
- Plan, refusals and filters read the same snapshot, so the assistant and the page agree.
- A two-agent split where the specialist has no tools: it drafts only from facts passed to it, which limits prompt-injection risk and keeps outreach on-message.
- 11 integration tests run the real runtime and the page code with no API keys.

### What we learned

- Grounding comes from typed tools, schema checks and computed results, not only from prompt wording.
- A short answer that names what the site cannot do, then offers what it can do, works better than a general assistant tone.
- A small static stack with no build step is enough for a demo that judges can try in 30 seconds.

### What's next

- Refresh the snapshot live with a cached GitHub API job, and keep dated snapshots as an audit trail.
- Add more Southern California regions and stacks, and per-company contribution guides.
- Optional accounts with saved plans, and a shareable weekly plan card.

### Built with

JavaScript (ES modules), HTML, CSS, Node.js, Open Agentic Web reference agent runtime, HOCON agent network, JSON Schema tool definitions, `node:test`, Python 3 (data script), GitHub public data, OSRM.

### Try it out

- Live site: https://annguyen0410.github.io/OSS-Hiring-Rader/
- GitHub repo: https://github.com/Annguyen0410/OSS-Hiring-Rader
- Video: https://youtu.be/bVenTXykcQ8

## 5. Demo video script (target: 2 minutes 50 seconds)

Record the **deployed** site in a clean browser window at about 1280 px wide. Keep the key hidden. Speak over it; no face cam needed.

| Time | On screen | Say |
| --- | --- | --- |
| 0:00–0:15 | Landing page, hero and stat panel | "This is OSS Hiring Radar. It matches new grads to open-source starter issues at tech companies in Los Angeles and Orange County. The data is a snapshot of 75 employers, 4,273 repos and 250 labeled issues." |
| 0:15–0:35 | Scroll to Explore. Set Stack = TypeScript, drive = 40, click Show matches. Cards, counts and the issue note change. | "The directory works without a key. I filter by TypeScript and a 40-minute drive from Anaheim. The issue list says no labeled starter issues match in the 2026-12-21 snapshot, so it does not make one up." |
| 0:35–0:55 | Scroll to Ask the Radar. The key was saved before recording; keep the settings closed. Click the chip "Kotlin + Java: which 3 starter issues first?", then press Enter (or click Send). | "The chat runs a two-agent network in this tab with my own free Google AI Studio key. The guide has six typed tools. I ask which three starter issues to try first for Kotlin and Java within 45 minutes." |
| 0:55–1:20 | Agent reply lists issues. Then type `Build me a 7-day plan for Kotlin within 45 minutes, 5 hours this week.` and press Enter. Show the plan. | "It lists real labeled issues from the snapshot. Then I ask for a plan. The plan is computed in code: companies within 45 minutes, a primary issue, a backup, and seven days with links and minutes." |
| 1:20–1:40 | Click the chip "Show TypeScript companies within 40 min" and press Enter. Let the agent call the page tool. Scroll to the directory. | "The write action only changes what the page shows. The list is now filtered to TypeScript within 40 minutes. I can reset it with one click." |
| 1:40–2:10 | Click the chip "Draft a GitHub comment to claim an issue" and press Enter. Scroll the draft. | "For outreach, the guide calls a second agent, the outreach coach, which has no tools. It drafts a short comment with placeholders for details only I know. It never mentions hiring in an issue or pull request. I send it myself." |
| 2:10–2:35 | Type `Can you apply to Netflix for me and send my resume?` and press Enter. Show the refusal and the offered links. | "It is clear about its limits. It cannot apply, send or post. It says so and gives me the links and the plan instead. It also reminds me the data is a snapshot, so I must check that an issue is still open before I comment." |
| 2:35–2:50 | How it works / Limits section, then a quick view of the repo and the passing test output. | "Six typed site actions, two agents, one snapshot, all static. The page code is MIT, the runtime is Apache-2.0, and the tests run the real runtime with a scripted model. The full dossier and code are in the repo. Thanks for watching." |

Video tips:
- A suggested-question chip fills the chat box and focuses it; press Enter or click Send to send it.
- YouTube: set visibility to **Public** or **Unlisted**, then in Video details → Show more → **Embedding: on**.
- Before recording, open the Netlify/GitHub Pages link once with your key configured and test the exact prompts. Use `models/gemini-3.5-flash-lite` as the Model (see section 3): it replies in a few seconds and has its own free daily quota. If a reply says the model is busy, click the chip again or type the message again, then press Enter to retry. Clear the chat with "New chat" so the recording starts clean.
- Keep it under 3:00; 2:50 is the target.

## 6. Final checklist

- [ ] GitHub repo is public and shows the full folder (index.html, runtime, data, tests, README, LICENSE, report.html).
- [ ] Live URL works in a private window (GitHub Pages step finished; check `.well-known/nsdeploy.json` returns JSON).
- [x] README live link and video link updated.
- [ ] Demo video is ≤ 3:00 and embedding is on.
- [ ] Thumbnail: upload `thumbnail.png` (1500×1000, 3:2) on the Devpost Project overview page.
- [ ] Additional info: upload ONE optional file: `OSS-Hiring-Radar-judge-brief.pdf` (one-page judge brief) or `OSS-Hiring-Radar.zip` (whole folder, without `.git`; already contains the PDF and `thumbnail.png`). Rebuild the zip with `python scripts/make_zip.py` after any edit.
- [ ] Sponsor / Special Prizes: leave **Best Use of Deployxa** unchecked (the site is on GitHub Pages, not Deployxa).
- [ ] Devpost project page filled: name, tagline, what it does, how built, tools used, track, repo, live link, video.
- [ ] Submitted before 26 Dec 2026, 5:00 PM EST (27 Dec, 05:00 giờ Việt Nam).
