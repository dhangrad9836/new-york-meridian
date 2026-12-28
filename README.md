# The New York Meridian

An independent, AI-assisted daily newspaper, built as a static site for GitHub Pages. It has the breadth of a big-city broadsheet: world and national news, politics, New York, business, technology, science, health, climate, sports, arts, culture, food, travel and opinion.

The seeded edition of **Dec. 28, 2026** contains **33 full articles**, **3 news briefs**, **19 credited photographs** and a live weather page — about 14,000 words across 15 desks. Each story carries key facts, a source list, and an AI disclosure. The site is not affiliated with The New York Times.

## What is in the box

- **A broadsheet-style front page** with a lead story, top-story column, Morning Briefing, weather, editors' picks, opinion and a section-by-section report.
- **Generated pages**: article pages (drop cap, key facts, source list, share/save/font-size tools), 15 desk pages, today's edition, an editions archive, search, weather, about/standards, 404, RSS and a sitemap.
- **A daily agent** (`scripts/daily-agent.mjs`) that reads public RSS feeds, asks a free OpenRouter model to write up to eight stories a day, checks every number and quotation against the source packet, and publishes clearly labeled automated briefs when the model is unavailable.
- **A zero-dependency Node.js generator**. No build tools, no framework, no database, no npm packages.

## Quick start (local)

Requires Node.js 20 or newer.

```bash
npm run validate     # check the content files
npm run check        # validate + build into dist/
npm run serve        # preview at http://localhost:3000
```

`npm run daily:dry` fetches the latest feeds and runs the fallback path without writing files or calling the model.

## Publishing to GitHub Pages

1. Create a new GitHub repository and push this folder to the `main` branch.
2. In the repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
3. Open **Settings → Actions → General → Workflow permissions** and choose **Read and write permissions** (the daily job commits each new edition back to the repository).
4. Add the model key as a repository secret named `OPENROUTER_API_KEY` (see below). Optionally add `OPENROUTER_MODEL`.
5. Push to `main` to run **Build and deploy site**. Run **Daily edition** once by hand from the **Actions** tab to test the full daily workflow.

The build detects `owner/repo` from GitHub Actions and sets the site URL automatically, so all links work on a project page such as `https://owner.github.io/repo/`. For a custom domain or a different base URL, set the `SITE_URL` environment variable for the build step (with a trailing slash). Locally, `site.config.json` provides the default `http://localhost:3000/`.

## The daily agent

`.github/workflows/daily.yml` runs every day at **11:00 UTC (6 a.m. Eastern)** and can be started by hand.

1. It fetches public RSS feeds from The New York Times, BBC News, NPR and Gothamist, keeps items from the last week and builds a dated source packet (two items per desk for the day's chosen desks).
2. It rotates through 12 desks, choosing up to eight per day so the mix changes.
3. It sends the packet to OpenRouter's free model (`openrouter/free` by default; override with `OPENROUTER_MODEL`) and asks for one article per desk in strict JSON.
4. **Fact guard.** Before accepting an AI draft, the agent checks that:
   - every source cited is a packet ID from that desk and is mapped to the real feed URL;
   - every number in the headline, dek, summary, body and key facts appears in the cited packet text (it adds another packet item if the figure is there, otherwise rejects the draft);
   - any quotation longer than 24 characters appears verbatim in the packet;
   - the article meets length, paragraph and structure rules and contains no placeholders or meta text.
5. Rejected or missing stories are replaced with **source-linked automated briefs** built directly from the RSS item. If `OPENROUTER_API_KEY` is missing or the model fails, the whole edition falls back to these briefs. Nothing is invented.
6. The agent refreshes `content/weather.json` from the National Weather Service, writes `content/articles/daily-YYYY-MM-DD.json`, then the workflow validates, builds, commits the new content and deploys Pages.

### Getting a free OpenRouter key

Create an account at [openrouter.ai](https://openrouter.ai/), open **Keys**, and generate a key. Free models are available on the free tier (rate-limited; the current free tier is about 20 requests per minute and 50 requests per day without purchased credits). Add the key in GitHub under **Settings → Secrets and variables → Actions → New repository secret** as `OPENROUTER_API_KEY`. Do not put keys in a file or commit them.

If you prefer not to use a model, leave the secret unset. The daily job will still publish a fresh edition of source-linked briefs each morning.

## Content format

```
content/
  articles/*.json        batches of full articles (one JSON array per file)
  briefs.json            short briefs
  images.json            local images, captions, credits and licenses
  image-credits.json     raw Commons metadata from the one-time image fetch script
  weather.json           saved National Weather Service forecast used as fallback
  ../assets/images/      downloaded Wikimedia Commons photographs
```

An article looks like this:

```json
{
  "slug": "kebab-case-unique-slug",
  "section": "world",
  "headline": "…",
  "dek": "…",
  "summary": "…",
  "byline": "By The Meridian Newsroom",
  "publishedAt": "2026-12-28T06:45:00-05:00",
  "homeRank": 100,
  "imageKey": "capitol",
  "body": ["Paragraph one.", "Paragraph two."],
  "keyFacts": ["…"],
  "sources": [{ "title": "…", "publisher": "…", "url": "https://…", "date": "2026-12-27" }],
  "tags": ["…"],
  "origin": "seed",
  "aiAssisted": true
}
```

Valid sections: `world`, `us`, `politics`, `new-york`, `business`, `technology`, `science`, `health`, `climate`, `sports`, `arts`, `culture`, `food`, `travel`, `opinion`. Opinion pieces must use the Editorial Board byline. Run `npm run validate` after any manual edit.

Daily AI stories use `origin: "agent"` and include `homeRank` from 100 downward, so the newest edition leads the front page. Fallback stories use `origin: "fallback"` and are labeled "Automated brief".

## Design and technology

- Fonts: UnifrakturCook for the masthead, Source Serif 4 for headlines and body, Libre Franklin for labels and controls (loaded from Google Fonts, with system fallbacks).
- Palette: warm paper, ink black, deep crimson accents.
- All internal links are relative, so the site works from any GitHub Pages subpath.
- Photographs are stored locally; the site never hotlinks them. Credits and licenses are on each image and on the About page.
- Search runs entirely in the browser from `search-index.json`.
- Weather uses the National Weather Service public API from the browser, with the saved forecast as fallback.

## Honest limits

- This repository was prepared without a GitHub remote, so the Pages deploy itself was not run here. The workflows follow GitHub's current Pages Actions pattern.
- No `OPENROUTER_API_KEY` was available in the build environment. The RSS fetch, fallback brief generation, weather refresh, number/quote/source guards and full site build were tested locally; a live OpenRouter response has not been verified here. Availability and output quality of free models can vary, which is why the fallback path exists.
- Daily AI stories are limited to facts in the feed packet. That keeps them grounded, but they are shorter and less deeply reported than the seeded articles, which were written against original reporting and official documents.
- Seeded photographs are illustrative file photos from Wikimedia Commons, credited as such. Some stories have no photograph and use a typographic desk card instead.

## Credits

Photographs: Wikimedia Commons contributors, used under the licenses listed in `content/images.json`. Source reporting and official documents are linked at the bottom of each article. Built with Node.js and published with GitHub Actions and GitHub Pages.
