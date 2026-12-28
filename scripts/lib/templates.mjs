import {
  SECTIONS, SECTION_ORDER, sectionLabel, escapeHtml as e, truncate, readingTime,
  formatEditionDate, formatEditionDateShort, formatDate, formatShortDate, formatAnyDate,
  formatTime, articleHref, sectionHref, sortByRank, sortByDate, editionDateOf
} from './common.mjs';

const INITIALS = {
  world: 'W', us: 'US', politics: 'P', 'new-york': 'NY', business: 'B', technology: 'T',
  science: 'S', health: 'H', climate: 'C', sports: 'SP', arts: 'A', culture: 'C',
  food: 'F', travel: 'TR', opinion: 'O'
};

const searchIcon = `<svg class="icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.5" y2="16.5"></line></svg>`;

const arrow = `<span aria-hidden="true">→</span>`;

export function imageCredit(image) {
  if (!image) return '';
  const credit = e(image.credit || '');
  const license = image.license ? ` · ${e(image.license)}` : '';
  if (image.sourcePage) {
    return `<a href="${e(image.sourcePage)}" target="_blank" rel="noopener noreferrer">${credit}</a>${license}`;
  }
  return `${credit}${license}`;
}

function noArt(article) {
  const label = sectionLabel(article.section);
  return `<span class="no-art" data-section="${e(article.section)}" aria-hidden="true">
    <span class="no-art-frame"></span>
    <span class="no-art-initial">${INITIALS[article.section] || 'M'}</span>
    <span class="no-art-label">${e(label)}</span>
  </span>`;
}

function weatherMini(weather, root) {
  if (!weather || !weather.current) {
    return `<a class="weather-mini" href="${root}weather/"><span class="weather-mini-text"><strong>New York</strong><span>Weather forecast</span></span></a>`;
  }
  return `<a class="weather-mini" href="${root}weather/" aria-label="Weather: ${e(weather.current.shortForecast)}, ${weather.current.temperature} degrees. Open forecast.">
    <span class="weather-mini-temp">${e(weather.current.temperature)}°</span>
    <span class="weather-mini-text"><strong>New York</strong><span>${e(weather.current.shortForecast)}</span></span>
  </a>`;
}

function siteHeader(ctx, root, active, editionDate) {
  const { config, weather } = ctx;
  const nav = SECTION_ORDER.map(s => {
    const isActive = active === s || active === `section:${s}`;
    return `<a href="${root}${sectionHref(s)}"${isActive ? ' class="is-active" aria-current="page"' : ''}>${e(SECTIONS[s].label)}</a>`;
  }).join('');
  return `<header class="site-header" id="site-header">
  <div class="topbar">
    <div class="container topbar-inner">
      <span class="topbar-date">${formatEditionDate(editionDate)}</span>
      <div class="topbar-links">
        <a href="${root}edition/"${active === 'edition' ? ' aria-current="page"' : ''}>Today’s Paper</a>
        <span class="dot" aria-hidden="true">•</span>
        <a href="${root}weather/"${active === 'weather' ? ' aria-current="page"' : ''}>Weather</a>
        <span class="dot" aria-hidden="true">•</span>
        <a href="${root}about/"${active === 'about' ? ' aria-current="page"' : ''}>About &amp; Standards</a>
      </div>
    </div>
  </div>
  <div class="masthead container">
    <div class="masthead-side masthead-left">${weatherMini(weather, root)}</div>
    <div class="masthead-center">
      <a class="logo" href="${root}" aria-label="${e(config.name)} — home">The New York Meridian</a>
      <p class="tagline">${e(config.tagline)}</p>
    </div>
    <div class="masthead-side masthead-right">
      <button type="button" class="header-search-btn" data-search-open aria-label="Search The New York Meridian">${searchIcon}<span>Search</span></button>
      <a class="header-edition-btn" href="${root}edition/">Today’s Paper</a>
    </div>
  </div>
  <nav class="main-nav" aria-label="News desks">
    <div class="container nav-scroll">${nav}</div>
  </nav>
</header>`;
}

function searchOverlay(root) {
  return `<div class="search-overlay" id="search-overlay" hidden>
  <div class="search-panel" role="dialog" aria-modal="true" aria-label="Search">
    <button type="button" class="search-close" data-search-close aria-label="Close search">×</button>
    <span class="search-eyebrow">Search The Meridian</span>
    <form class="search-form" action="${root}search/" method="get" role="search">
      <label class="sr-only" for="overlay-search-input">Search terms</label>
      <input id="overlay-search-input" data-search-input type="search" name="q" placeholder="Search articles, topics and names…" autocomplete="off">
      <button type="submit">Search</button>
    </form>
    <p class="search-hint">Try <a href="${root}search/?q=nor%E2%80%99easter">nor’easter</a>, <a href="${root}search/?q=Spurs">Spurs</a>, <a href="${root}search/?q=Serbia">Serbia</a> or <a href="${root}search/?q=Opinion">Opinion</a>.</p>
  </div>
</div>`;
}

function siteFooter(ctx, root, editionDate) {
  const { config } = ctx;
  return `<footer class="site-footer">
  <div class="container">
    <div class="footer-top">
      <a class="footer-logo" href="${root}">${e(config.name)}</a>
      <p class="footer-tagline">${e(config.tagline)}</p>
    </div>
    <div class="footer-grid">
      <div>
        <h3>Explore</h3>
        <ul class="footer-list">
          <li><a href="${root}edition/">Today’s Paper</a></li>
          <li><a href="${root}weather/">Weather</a></li>
          <li><a href="${root}search/">Search</a></li>
          <li><a href="${root}about/">About &amp; Standards</a></li>
          <li><a href="${root}rss.xml">RSS feed</a></li>
        </ul>
      </div>
      <div>
        <h3>Desks</h3>
        <p class="footer-desks">${SECTION_ORDER.map(s => `<a href="${root}${sectionHref(s)}">${e(SECTIONS[s].label)}</a>`).join(' · ')}</p>
      </div>
      <div>
        <h3>Our standards</h3>
        <p>Every story links to the sources used to report it. AI-assisted reporting is clearly labeled. Errors are corrected openly. <a href="${root}about/#standards">Read our standards</a>.</p>
      </div>
    </div>
    <p class="footer-disclaimer">The New York Meridian is an independent publication and is not affiliated with The New York Times. All trademarks belong to their respective owners.</p>
    <p class="footer-fine">© ${editionDate.slice(0, 4)} ${e(config.name)}. Photographs are used under the licenses listed with each image and on the <a href="${root}about/#photo-credits">photo credits</a> page. <a href="${root}rss.xml">Subscribe via RSS</a>.</p>
  </div>
</footer>`;
}

export function layout(ctx, opts) {
  const {
    title = '', description = '', root = '', canonicalPath = '', bodyClass = '', active = '',
    content = '', scripts = [], editionDate = ctx.editionDate
  } = opts;
  const fullTitle = title ? `${title} — ${ctx.config.name}` : `${ctx.config.name} — ${ctx.config.tagline}`;
  const desc = description || ctx.config.description;
  const canonical = `${ctx.siteUrl}${String(canonicalPath).replace(/^\/+/, '')}`;
  const scriptTags = scripts.map(s => `<script src="${root}${s}" defer></script>`).join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(fullTitle)}</title>
<meta name="description" content="${e(desc)}">
<link rel="canonical" href="${e(canonical)}">
<meta name="theme-color" content="#fffdf8">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${e(ctx.config.name)}">
<meta property="og:title" content="${e(fullTitle)}">
<meta property="og:description" content="${e(desc)}">
<meta property="og:url" content="${e(canonical)}">
<meta name="twitter:card" content="summary">
<link rel="icon" href="${root}assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Libre+Franklin:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;0,8..60,700;1,8..60,400&family=UnifrakturCook:wght@700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${root}assets/css/style.css">
</head>
<body id="top" class="${e(bodyClass)}" data-root="${root.replace(/&/g, '&amp;')}">
<a class="skip-link" href="#main">Skip to content</a>
<div class="progress-track" aria-hidden="true"><div class="progress-fill" id="read-progress"></div></div>
${siteHeader(ctx, root, active, editionDate)}
${content}
${siteFooter(ctx, root, editionDate)}
${searchOverlay(root)}
<script src="${root}assets/js/app.js" defer></script>
${scriptTags}
</body>
</html>
`;
}

function storyCard(ctx, article, opts = {}) {
  const root = opts.root ?? '';
  const variant = opts.variant || '';
  const image = article.imageKey ? ctx.images[article.imageKey] : null;
  const href = `${root}${articleHref(article)}`;
  const showMedia = opts.media !== false;
  const media = showMedia ? `<a class="card-media" href="${href}" tabindex="-1" aria-hidden="true">${image
    ? `<img src="${root}${e(image.src)}" alt="" loading="lazy" decoding="async">`
    : noArt(article)}</a>` : '';
  const kicker = `<span class="kicker${article.section === 'opinion' ? ' kicker--opinion' : ''}">${e(sectionLabel(article.section))}</span>`;
  const flags = `${article.section === 'opinion' ? '<span class="flag flag--opinion">Editorial</span>' : ''}${article.isBrief ? '<span class="flag">Brief</span>' : ''}${article.origin === 'fallback' ? '<span class="flag">Automated brief</span>' : ''}`;
  return `<article class="story-card ${variant}${article.section === 'opinion' ? ' story-card--opinion' : ''}">
    ${media}
    <div class="story-card-body">
      <div class="kicker-row">${opts.showSection === false ? '' : kicker}${flags}</div>
      <h3 class="story-card-title"><a href="${href}">${e(article.headline)}</a></h3>
      ${opts.showDek !== false && article.dek ? `<p class="story-card-dek">${e(article.dek)}</p>` : ''}
      ${opts.excerpt && article.body && article.body[0] ? `<p class="story-card-excerpt">${e(truncate(article.body[0], opts.excerptLength || 190))}</p>` : ''}
      ${opts.showMeta ? `<p class="story-meta">${e(article.byline)} · ${readingTime(article)} min read</p>` : ''}
    </div>
  </article>`;
}

function relatedItem(ctx, article, root) {
  const image = article.imageKey ? ctx.images[article.imageKey] : null;
  const href = `${root}${articleHref(article)}`;
  return `<li class="related-item">
    <a class="related-thumb" href="${href}" tabindex="-1" aria-hidden="true">${image ? `<img src="${root}${e(image.src)}" alt="" loading="lazy" decoding="async">` : noArt(article)}</a>
    <div class="related-text">
      <span class="kicker">${e(sectionLabel(article.section))}</span>
      <a class="related-title" href="${href}">${e(article.headline)}</a>
    </div>
  </li>`;
}

/* ---------------------------------- Home ---------------------------------- */

export function renderHome(ctx) {
  const root = '';
  const { weather, briefs, images } = ctx;
  const opinion = sortByRank(ctx.articles.filter(a => a.section === 'opinion'));
  const news = sortByRank(ctx.articles.filter(a => a.section !== 'opinion'));
  const lead = news[0];
  const topRest = news.slice(1, 5);
  const picks = news.slice(5, 9);
  const briefing = sortByDate(briefs).slice(0, 3);
  const leadImage = lead?.imageKey ? images[lead.imageKey] : null;
  const dateLabel = formatEditionDate(ctx.editionDate);

  if (!lead) {
    const content = `<main id="main" class="container"><div class="empty-state"><h1>No stories yet</h1><p>The newsroom has not published an edition. Run the daily agent or add articles to <code>content/articles</code>.</p></div></main>`;
    return layout(ctx, { root, active: 'home', bodyClass: 'home-page', content });
  }

  const leadHref = `${root}${articleHref(lead)}`;

  const briefingStrip = briefing.length ? `<section class="briefing-strip" aria-label="Morning briefing">
    <div class="container briefing-inner">
      <span class="briefing-label">The Morning Briefing</span>
      <ol class="briefing-items">
        ${briefing.map(b => `<li><a href="${root}${articleHref(b)}">${e(b.headline)}</a></li>`).join('')}
      </ol>
      <span class="briefing-date">${dateLabel}</span>
    </div>
  </section>` : '';

  const front = `<div class="container">
    <section class="front-grid" aria-label="Top stories">
      <article class="lead-story">
        <a class="lead-media" href="${leadHref}" tabindex="-1" aria-hidden="true">
          ${leadImage
            ? `<img src="${root}${e(leadImage.src)}" alt="${e(leadImage.alt || lead.headline)}" fetchpriority="high" decoding="async">`
            : noArt(lead)}
        </a>
        <div class="kicker-row"><span class="kicker">${e(sectionLabel(lead.section))}</span><span class="flag flag--top">Top Story</span></div>
        <h1 class="lead-headline"><a href="${leadHref}">${e(lead.headline)}</a></h1>
        <p class="lead-dek">${e(lead.dek)}</p>
        <p class="lead-byline">${e(lead.byline)} <span class="meta-sep">·</span> ${e(formatDate(lead.publishedAt))}</p>
        <p class="lead-excerpt">${e(truncate(lead.body?.[0] || lead.summary || '', 290))}</p>
        <a class="read-more" href="${leadHref}">Read the full story ${arrow}</a>
        ${leadImage?.caption ? `<p class="lead-credit">${e(leadImage.caption)} <span>${imageCredit(leadImage)}</span></p>` : ''}
      </article>

      <div class="front-more">
        <div class="block-head"><h2 class="block-title">More Top Stories</h2><span class="block-rule"></span></div>
        ${topRest.map(a => storyCard(ctx, a, { root, variant: 'story-card--compact', showDek: false })).join('')}
      </div>

      <aside class="front-rail" aria-label="Briefing, weather and opinion">
        ${briefing.length ? `<section class="rail-card briefing-card">
          <div class="rail-head"><h2>Morning Briefing</h2><span>${briefing.length} things to know</span></div>
          <ol class="brief-list">
            ${briefing.map((b, i) => `<li>
              <span class="brief-num">${String(i + 1).padStart(2, '0')}</span>
              <div>
                <a href="${root}${articleHref(b)}">${e(b.headline)}</a>
                <p>${e(truncate(b.summary, 150))}</p>
              </div>
            </li>`).join('')}
          </ol>
          <a class="rail-link" href="${root}edition/">Read the full edition ${arrow}</a>
        </section>` : ''}

        ${weather?.current ? `<section class="rail-card weather-card">
          <div class="rail-head"><h2>Weather</h2><a href="${root}weather/">Full forecast ${arrow}</a></div>
          <div class="weather-card-main">
            <span class="weather-temp">${e(weather.current.temperature)}°</span>
            <div><strong>${e(weather.current.shortForecast)}</strong><span>${e(weather.current.windSpeed)}</span></div>
          </div>
          <p class="weather-card-detail">${e(weather.current.detail)}</p>
          <div class="alert-pills">${(weather.alerts || []).slice(0, 3).map(a => `<span class="alert-pill">${e(a.event)}</span>`).join('')}</div>
        </section>` : ''}

        ${opinion.length ? `<section class="rail-card opinion-rail">
          <div class="rail-head"><h2>The Opinion Pages</h2><span>Editorial Board</span></div>
          ${opinion.map(o => `<article class="opinion-teaser">
            <a href="${root}${articleHref(o)}">${e(o.headline)}</a>
            <p>${e(o.dek)}</p>
          </article>`).join('')}
          <a class="rail-link" href="${root}${sectionHref('opinion')}">More opinion ${arrow}</a>
        </section>` : ''}
      </aside>
    </section>

    ${picks.length ? `<section class="picks-block" aria-label="Editors’ picks">
      <div class="section-heading">
        <div><span class="section-eyebrow">From the Editors</span><h2>Editors’ Picks</h2></div>
      </div>
      <div class="picks-grid">${picks.map(a => storyCard(ctx, a, { root, variant: 'story-card--pick', showSection: true })).join('')}</div>
    </section>` : ''}

    ${opinion.length ? `<section class="opinion-block" aria-label="Opinion">
      <div class="section-heading">
        <div><span class="section-eyebrow">The Opinion Pages</span><h2><a href="${root}${sectionHref('opinion')}">Opinion</a></h2></div>
        <a class="section-more" href="${root}${sectionHref('opinion')}">All editorials ${arrow}</a>
      </div>
      <div class="opinion-grid">
        ${opinion.map(o => `<article class="opinion-card">
          <span class="opinion-label">Editorial</span>
          <h3><a href="${root}${articleHref(o)}">${e(o.headline)}</a></h3>
          <p class="opinion-dek">${e(o.dek)}</p>
          <p class="opinion-byline">${e(o.byline)}</p>
          <a class="read-more" href="${root}${articleHref(o)}">Read the editorial ${arrow}</a>
        </article>`).join('')}
      </div>
    </section>` : ''}
  </div>

  <div class="container home-sections">
    ${SECTION_ORDER.filter(s => s !== 'opinion').map(s => {
      const items = sortByRank(ctx.articles.filter(a => a.section === s));
      if (!items.length) return '';
      const shown = items.slice(0, 4);
      const cls = shown.length === 1 ? 'section-grid--1' : shown.length === 2 ? 'section-grid--2' : shown.length === 3 ? 'section-grid--3' : 'section-grid--4';
      return `<section class="section-block" id="section-${s}">
        <div class="section-heading">
          <div><span class="section-eyebrow">The Report</span><h2><a href="${root}${sectionHref(s)}">${e(SECTIONS[s].label)}</a></h2></div>
          <a class="section-more" href="${root}${sectionHref(s)}">More in ${e(SECTIONS[s].label)} ${arrow}</a>
        </div>
        <div class="section-grid ${cls}">
          ${shown.map(a => storyCard(ctx, a, { root, variant: shown.length === 1 ? 'story-card--wide' : '', showDek: true })).join('')}
        </div>
      </section>`;
    }).join('')}
  </div>

  <div class="container">
    <section class="front-briefs" aria-label="All briefs">
      <div class="block-head"><h2 class="block-title">Briefs From Around the World</h2><span class="block-rule"></span></div>
      <div class="briefs-grid">
        ${sortByDate(briefs).map(b => `<article class="brief-card">
          <div class="kicker-row"><span class="kicker">${e(sectionLabel(b.section))}</span><span class="flag">Brief</span></div>
          <h3><a href="${root}${articleHref(b)}">${e(b.headline)}</a></h3>
          <p>${e(b.summary)}</p>
        </article>`).join('')}
      </div>
    </section>
  </div>`;

  const content = `<main id="main">
    ${briefingStrip}
    ${front}
  </main>`;
  return layout(ctx, {
    root,
    canonicalPath: '',
    active: 'home',
    bodyClass: 'home-page',
    description: ctx.config.description,
    content
  });
}

/* --------------------------------- Section -------------------------------- */

export function renderSection(ctx, sectionId) {
  const root = '../../';
  const meta = SECTIONS[sectionId];
  if (!meta) throw new Error(`Unknown section: ${sectionId}`);
  const items = sortByRank(ctx.articles.filter(a => a.section === sectionId));
  const briefs = sortByDate(ctx.briefs.filter(b => b.section === sectionId));
  const lead = items[0];
  const rest = items.slice(1);
  const allCount = items.length + briefs.length;

  let bodyMain = '';
  if (!allCount) {
    bodyMain = `<div class="empty-state"><h2>No stories in this desk yet</h2><p>New coverage will appear here as the daily report is published.</p><a class="btn-dark" href="${root}">Return to the front page</a></div>`;
  } else if (lead) {
    const image = lead.imageKey ? ctx.images[lead.imageKey] : null;
    const href = `${root}${articleHref(lead)}`;
    bodyMain += `<article class="section-lead">
      <a class="section-lead-media" href="${href}" tabindex="-1" aria-hidden="true">
        ${image ? `<img src="${root}${e(image.src)}" alt="${e(image.alt || lead.headline)}" fetchpriority="high" decoding="async">` : noArt(lead)}
      </a>
      <div class="section-lead-text">
        <div class="kicker-row"><span class="kicker">${e(meta.label)}</span><span class="flag flag--top">Lead Story</span></div>
        <h2><a href="${href}">${e(lead.headline)}</a></h2>
        <p class="section-lead-dek">${e(lead.dek)}</p>
        <p class="story-meta">${e(lead.byline)} · ${e(formatShortDate(lead.publishedAt))} · ${readingTime(lead)} min read</p>
        <p class="section-lead-excerpt">${e(truncate(lead.body?.[0] || lead.summary || '', 260))}</p>
        <a class="read-more" href="${href}">Read the full story ${arrow}</a>
        ${image ? `<p class="lead-credit">${imageCredit(image)}</p>` : ''}
      </div>
    </article>`;
    if (rest.length) {
      const cls = rest.length === 1 ? 'section-grid--1' : rest.length === 2 ? 'section-grid--2' : rest.length === 3 ? 'section-grid--3' : 'section-grid--4';
      bodyMain += `<div class="section-grid section-grid--rest ${cls}">
        ${rest.map(a => storyCard(ctx, a, { root, variant: rest.length === 1 ? 'story-card--wide' : '', showDek: true })).join('')}
      </div>`;
    }
  }

  const briefsHtml = briefs.length ? `<section class="section-briefs">
    <div class="section-heading"><div><span class="section-eyebrow">Quick reads</span><h2>Briefs</h2></div></div>
    <div class="briefs-grid">
      ${briefs.map(b => `<article class="brief-card">
        <div class="kicker-row"><span class="kicker">${e(meta.label)}</span><span class="flag">Brief</span></div>
        <h3><a href="${root}${articleHref(b)}">${e(b.headline)}</a></h3>
        <p>${e(b.summary)}</p>
      </article>`).join('')}
    </div>
  </section>` : '';

  const content = `<main id="main">
    <div class="container section-page">
      <header class="section-hero">
        <span class="section-eyebrow">The New York Meridian · Desk</span>
        <h1>${e(meta.label)}</h1>
        <p>${e(meta.description)}</p>
        <span class="section-count">${allCount} ${allCount === 1 ? 'story' : 'stories'}</span>
      </header>
      ${sectionId === 'opinion' ? `<p class="section-note">Editorials represent the views of The New York Meridian Editorial Board. They are separate from the newsroom’s factual reporting.</p>` : ''}
      ${bodyMain}
      ${briefsHtml}
      <div class="section-back"><a class="btn-outline" href="${root}">${arrow.replace('→', '←')} Back to the front page</a></div>
    </div>
  </main>`;

  return layout(ctx, {
    root,
    canonicalPath: `section/${sectionId}/`,
    active: `section:${sectionId}`,
    bodyClass: 'section-page-body',
    title: `${meta.label}`,
    description: meta.description,
    content
  });
}

/* --------------------------------- Article -------------------------------- */

function disclosureText(article) {
  if (article.origin === 'fallback') {
    return 'This is an automated brief drawn directly from the source listed below while the newsroom’s AI writing service was unavailable. It adds no reporting beyond that source.';
  }
  if (article.aiAssisted === false) {
    return 'This article was reported, written and edited by the newsroom without the use of generative AI.';
  }
  return 'This article was produced with AI assistance. Our newsroom uses AI to draft stories from public sources; the result is checked against those sources and edited before publication. Facts, figures and quotations are linked to the reporting below.';
}

export function renderArticle(ctx, article) {
  const root = '../../';
  const meta = SECTIONS[article.section] || { label: article.section, kicker: article.section };
  const image = article.imageKey ? ctx.images[article.imageKey] : null;
  const isOpinion = article.section === 'opinion';
  const href = `${root}${articleHref(article)}`;

  const relatedPool = sortByRank(ctx.articles.filter(a => a.slug !== article.slug && a.section === article.section));
  const fallbackPool = sortByRank(ctx.articles.filter(a => a.slug !== article.slug && a.section !== article.section && a.section !== 'opinion'));
  const related = [...relatedPool, ...fallbackPool].slice(0, 4);

  const hero = image ? `<figure class="article-hero">
      <img src="${root}${e(image.src)}" alt="${e(image.alt || article.headline)}" ${article.homeRank >= 80 ? 'fetchpriority="high"' : ''} decoding="async">
      <figcaption><span class="caption-text">${e(article.imageCaption || image.caption || '')}</span><span class="caption-credit">${imageCredit(image)}</span></figcaption>
    </figure>` : '';

  const facts = (article.keyFacts || []).length ? `<aside class="key-facts" aria-label="Key facts">
      <h2><span class="key-facts-mark" aria-hidden="true"></span>Key Facts</h2>
      <ul>${article.keyFacts.map(f => `<li>${e(f)}</li>`).join('')}</ul>
    </aside>` : '';

  const bodyHtml = (article.body || []).map((p, i) => `<p${i === 0 ? ' class="dropcap"' : ''}>${e(p)}</p>`).join('\n');

  const tags = (article.tags || []).length ? `<div class="tag-list" aria-label="Topics">
      ${article.tags.map(t => `<a class="tag-chip" href="${root}search/?q=${encodeURIComponent(t)}">${e(t)}</a>`).join('')}
    </div>` : '';

  const sources = (article.sources || []).length ? `<section class="sources-block" aria-labelledby="sources-title">
      <h2 id="sources-title">Sources</h2>
      <p class="sources-note">The reporting below was used to verify the facts in this story. Links open the original publisher in a new tab.</p>
      <ol class="source-list">
        ${article.sources.map(s => `<li>
          <a href="${e(s.url)}" target="_blank" rel="noopener noreferrer">${e(s.title)}</a>
          <span class="source-meta">${e(s.publisher || 'Source')}${s.date ? ` · ${e(formatAnyDate(s.date))}` : ''}</span>
        </li>`).join('')}
      </ol>
    </section>` : '';

  const disclosure = `<aside class="ai-disclosure">
      <span class="ai-badge">How this story was made</span>
      <p>${e(disclosureText(article))}</p>
      <a href="${root}about/#standards">Read our standards ${arrow}</a>
    </aside>`;

  const flags = `${isOpinion ? '<span class="flag flag--opinion">Editorial</span>' : ''}${article.isBrief ? '<span class="flag">Brief</span>' : ''}${article.origin === 'fallback' ? '<span class="flag">Automated brief</span>' : ''}${article.origin === 'agent' ? '<span class="flag">Daily report</span>' : ''}`;

  const side = `<aside class="article-side">
      ${related.length ? `<section class="side-block">
        <h2 class="side-title">More From ${e(meta.label)}</h2>
        <ul class="related-list">${related.map(r => relatedItem(ctx, r, root)).join('')}</ul>
        <a class="side-more" href="${root}${sectionHref(article.section)}">See all ${e(meta.label)} coverage ${arrow}</a>
      </section>` : ''}
      <section class="side-block side-block--edition">
        <span class="section-eyebrow">Today’s Paper</span>
        <h2 class="side-title">Read the full edition</h2>
        <p>Every story from ${formatEditionDateShort(ctx.editionDate)}, organized by desk.</p>
        <a class="btn-dark" href="${root}edition/">Open the edition</a>
      </section>
      <section class="side-block side-block--weather">
        ${ctx.weather?.current ? `<span class="section-eyebrow">Weather</span>
        <h2 class="side-title">New York: ${e(ctx.weather.current.temperature)}°</h2>
        <p>${e(ctx.weather.current.shortForecast)}. ${e(ctx.weather.current.windSpeed)}.</p>
        <a class="side-more" href="${root}weather/">See the forecast ${arrow}</a>` : ''}
      </section>
    </aside>`;

  const content = `<main id="main" class="article-page">
    <div class="container">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="${root}">Home</a><span aria-hidden="true">/</span>
        <a href="${root}${sectionHref(article.section)}">${e(meta.label)}</a>
        ${article.isBrief ? `<span aria-hidden="true">/</span><span>Brief</span>` : ''}
      </nav>
      <div class="article-layout">
        <article class="article-main" data-article-slug="${e(article.slug)}">
          <header class="article-header">
            <div class="kicker-row">
              <span class="kicker${isOpinion ? ' kicker--opinion' : ''}">${e(meta.label)}</span>
              ${flags}
            </div>
            <h1 class="article-headline">${e(article.headline)}</h1>
            <p class="article-dek">${e(article.dek || article.summary || '')}</p>
            ${isOpinion ? '<p class="opinion-disclaimer">This editorial represents the view of The New York Meridian Editorial Board.</p>' : ''}
            <div class="article-meta">
              <span class="byline">${e(article.byline)}</span>
              <span class="meta-sep">·</span>
              <time datetime="${e(article.publishedAt)}">${e(formatDate(article.publishedAt))} at ${e(formatTime(article.publishedAt))} ET</time>
              <span class="meta-sep">·</span>
              <span>${readingTime(article)} min read</span>
            </div>
            <div class="article-tools" role="group" aria-label="Reading tools">
              <button type="button" class="tool-btn" data-font-dec aria-label="Decrease text size">A−</button>
              <button type="button" class="tool-btn" data-font-inc aria-label="Increase text size">A+</button>
              <span class="tool-divider" aria-hidden="true"></span>
              <button type="button" class="tool-btn" data-copy-link>Copy link</button>
              <button type="button" class="tool-btn" data-bookmark aria-pressed="false">Save</button>
              <button type="button" class="tool-btn" data-print>Print</button>
            </div>
          </header>
          ${hero}
          ${facts}
          <div class="article-body" id="article-body">${bodyHtml}</div>
          ${tags}
          ${sources}
          ${disclosure}
        </article>
        ${side}
      </div>
    </div>
    <div class="article-bottom-cta"><div class="container"><span>Enjoyed this story?</span><a href="${href}#top" data-back-top>Back to top ${arrow.replace('→', '↑')}</a></div></div>
  </main>`;

  return layout(ctx, {
    root,
    canonicalPath: `article/${article.slug}/`,
    active: `section:${article.section}`,
    bodyClass: 'article-page-body',
    title: article.headline,
    description: truncate(article.dek || article.summary || '', 220),
    content
  });
}

/* --------------------------------- Edition -------------------------------- */

function itemsForEdition(ctx, dateStr) {
  const articles = sortByDate(ctx.articles.filter(a => editionDateOf(a.publishedAt) === dateStr));
  const briefs = sortByDate(ctx.briefs.filter(b => editionDateOf(b.publishedAt) === dateStr));
  return { articles, briefs };
}

export function renderEditionPage(ctx, dateStr, opts = {}) {
  const root = opts.root ?? '../';
  const isLatest = dateStr === ctx.editionDate;
  const { articles, briefs } = itemsForEdition(ctx, dateStr);
  const desks = SECTION_ORDER.filter(s => articles.some(a => a.section === s));
  const { weather } = ctx;
  const total = articles.length + briefs.length;

  const sectionsHtml = SECTION_ORDER.map(s => {
    const items = articles.filter(a => a.section === s);
    if (!items.length) return '';
    return `<section class="edition-section" id="edition-${s}">
      <div class="edition-section-head">
        <h2><a href="${root}${sectionHref(s)}">${e(SECTIONS[s].label)}</a></h2>
        <span>${items.length} ${items.length === 1 ? 'story' : 'stories'}</span>
      </div>
      <ol class="edition-list">
        ${items.map((a, i) => `<li class="edition-item">
          <span class="edition-num">${String(i + 1).padStart(2, '0')}</span>
          <div class="edition-item-body">
            <h3><a href="${root}${articleHref(a)}">${e(a.headline)}</a></h3>
            <p class="edition-dek">${e(a.dek || a.summary || '')}</p>
            <p class="edition-meta">${e(a.byline)} · ${readingTime(a)} min read${a.keyFacts?.length ? ` · ${a.keyFacts.length} key facts` : ''}</p>
          </div>
        </li>`).join('')}
      </ol>
    </section>`;
  }).join('');

  const briefsHtml = briefs.length ? `<section class="edition-section edition-section--briefs">
    <div class="edition-section-head"><h2>Briefing</h2><span>${briefs.length} ${briefs.length === 1 ? 'brief' : 'briefs'}</span></div>
    <ol class="edition-list">
      ${briefs.map((b, i) => `<li class="edition-item">
        <span class="edition-num">${String(i + 1).padStart(2, '0')}</span>
        <div class="edition-item-body">
          <h3><a href="${root}${articleHref(b)}">${e(b.headline)}</a></h3>
          <p class="edition-dek">${e(b.summary || b.dek || '')}</p>
          <p class="edition-meta">${e(b.byline || 'By The Meridian Newsroom')} · ${e(sectionLabel(b.section))}</p>
        </div>
      </li>`).join('')}
    </ol>
  </section>` : '';

  const content = `<main id="main" class="edition-page">
    <div class="container">
      <header class="edition-hero">
        <span class="section-eyebrow">${isLatest ? 'Today’s Paper' : 'From the Archive'}</span>
        <h1>${formatEditionDate(dateStr)}</h1>
        <p>The complete Meridian edition: ${total} ${total === 1 ? 'item' : 'items'} across ${desks.length} ${desks.length === 1 ? 'desk' : 'desks'}, arranged as a single broadsheet.</p>
        <div class="edition-hero-actions">
          <a class="btn-outline" href="${root}editions/">Browse all editions</a>
          <a class="btn-outline" href="${root}rss.xml">RSS</a>
        </div>
      </header>
      <div class="edition-layout">
        <div class="edition-main">
          ${sectionsHtml || '<p class="empty-state">No stories were filed for this date.</p>'}
          ${briefsHtml}
        </div>
        <aside class="edition-rail">
          ${weather?.current ? `<section class="rail-card weather-card">
            <div class="rail-head"><h2>Weather</h2><a href="${root}weather/">Full forecast ${arrow}</a></div>
            <div class="weather-card-main"><span class="weather-temp">${e(weather.current.temperature)}°</span><div><strong>${e(weather.current.shortForecast)}</strong><span>${e(weather.current.windSpeed)}</span></div></div>
            <div class="alert-pills">${(weather.alerts || []).map(a => `<span class="alert-pill">${e(a.event)}</span>`).join('')}</div>
          </section>` : ''}
          <section class="rail-card">
            <div class="rail-head"><h2>In this edition</h2><span>${desks.length} desks</span></div>
            <ul class="edition-toc">${desks.map(s => `<li><a href="#edition-${s}">${e(SECTIONS[s].label)}</a><span>${articles.filter(a => a.section === s).length}</span></li>`).join('')}</ul>
          </section>
          <section class="rail-card rail-card--note">
            <span class="section-eyebrow">About the edition</span>
            <p>Each day’s report is assembled automatically from the newsroom’s published stories. Articles link to their sources and carry an AI disclosure.</p>
            <a class="side-more" href="${root}about/">About &amp; standards ${arrow}</a>
          </section>
        </aside>
      </div>
    </div>
  </main>`;

  return layout(ctx, {
    root,
    canonicalPath: isLatest && opts.isCurrent ? 'edition/' : `editions/${dateStr}/`,
    active: 'edition',
    bodyClass: 'edition-page-body',
    title: isLatest && opts.isCurrent ? 'Today’s Paper' : `Edition of ${formatEditionDateShort(dateStr)}`,
    description: `The complete edition of The New York Meridian for ${formatEditionDate(dateStr)}.`,
    content
  });
}

export function renderEditionsIndex(ctx, dates) {
  const root = '../';
  const content = `<main id="main" class="editions-page">
    <div class="container narrow">
      <header class="page-hero">
        <span class="section-eyebrow">Archive</span>
        <h1>Editions</h1>
        <p>Every daily edition of The New York Meridian, newest first. Each edition gathers the day’s stories by desk in a single broadsheet view.</p>
      </header>
      <ol class="archive-list">
        ${dates.map(d => {
          const { articles, briefs } = itemsForEdition(ctx, d);
          const n = articles.length + briefs.length;
          return `<li class="archive-item">
            <div class="archive-date">
              <span class="archive-year">${d.slice(0, 4)}</span>
              <span class="archive-day">${formatEditionDateShort(d)}</span>
            </div>
            <div class="archive-info">
              <a class="archive-link" href="${root}editions/${d}/">${formatEditionDate(d)}</a>
              <span>${n} ${n === 1 ? 'item' : 'items'} · ${articles.length} ${articles.length === 1 ? 'story' : 'stories'}${briefs.length ? ` · ${briefs.length} ${briefs.length === 1 ? 'brief' : 'briefs'}` : ''}</span>
            </div>
            <a class="btn-outline archive-open" href="${root}editions/${d}/">Open edition ${arrow}</a>
          </li>`;
        }).join('')}
      </ol>
      <p class="archive-note">The latest edition is always available at <a href="${root}edition/">Today’s Paper</a>.</p>
    </div>
  </main>`;
  return layout(ctx, {
    root,
    canonicalPath: 'editions/',
    active: 'edition',
    bodyClass: 'editions-page-body',
    title: 'Editions',
    description: 'Archive of daily editions of The New York Meridian.',
    content
  });
}

/* --------------------------------- Search --------------------------------- */

export function renderSearch(ctx) {
  const root = '../';
  const content = `<main id="main" class="search-page">
    <div class="container narrow">
      <header class="page-hero">
        <span class="section-eyebrow">Search</span>
        <h1>Find a story</h1>
        <p>Search every article, brief and editorial in The New York Meridian’s archive by headline, topic, desk or name.</p>
      </header>
      <form class="search-page-form" id="search-page-form" action="${root}search/" method="get" role="search">
        <label class="sr-only" for="search-q">Search terms</label>
        <input id="search-q" name="q" type="search" placeholder="Search by topic, name or phrase…" autocomplete="off">
        <button type="submit">Search</button>
      </form>
      <p class="search-status" id="search-status" aria-live="polite"></p>
      <div id="search-results" class="search-results"></div>
      <noscript><p class="noscript-note">Search needs JavaScript. You can browse by desk from the navigation menu instead.</p></noscript>
    </div>
  </main>`;
  return layout(ctx, {
    root,
    canonicalPath: 'search/',
    active: 'search',
    bodyClass: 'search-page-body',
    title: 'Search',
    description: 'Search The New York Meridian archive.',
    content,
    scripts: []
  });
}

/* --------------------------------- Weather -------------------------------- */

function weatherFallbackMarkup(weather) {
  if (!weather) return '<p class="empty-state">No forecast data is available.</p>';
  const c = weather.current || {};
  const periods = weather.periods || [];
  const alerts = weather.alerts || [];
  return `<section class="weather-current">
    <div class="weather-now">
      <span class="section-eyebrow">Right now</span>
      <div class="weather-now-temp">${e(c.temperature)}<span>°F</span></div>
      <p class="weather-now-forecast">${e(c.shortForecast || '')}</p>
      <p class="weather-now-wind">${e(c.windSpeed || '')}</p>
    </div>
    <div class="weather-now-detail">
      <h2>Forecast detail</h2>
      <p>${e(c.detail || '')}</p>
      <span class="weather-updated">Updated ${e(formatDate(weather.updatedAt))} at ${e(formatTime(weather.updatedAt))} ET · ${e(weather.source || 'National Weather Service')}</span>
    </div>
  </section>
  ${alerts.length ? `<section class="weather-alerts">
    <h2>Active alerts</h2>
    <div class="weather-alert-grid">
      ${alerts.map(a => `<article class="weather-alert">
        <span class="alert-pill">${e(a.event)}</span>
        <h3>${e(a.headline || a.event)}</h3>
        <p>${e(a.description || '')}</p>
      </article>`).join('')}
    </div>
  </section>` : ''}
  <section class="weather-forecast">
    <h2>7-day outlook</h2>
    <div class="weather-periods">
      ${periods.map(p => `<article class="weather-period${p.isDaytime ? '' : ' is-night'}">
        <span class="weather-period-name">${e(p.name)}</span>
        <span class="weather-period-temp">${e(p.temperature)}°</span>
        <span class="weather-period-icon" aria-hidden="true">${p.shortForecast && /rain/i.test(p.shortForecast) ? '☂' : p.shortForecast && /sun|clear/i.test(p.shortForecast) ? '☼' : '☁'}</span>
        <strong>${e(p.shortForecast || '')}</strong>
        <span class="weather-period-wind">${e(p.windDirection || '')} ${e(p.windSpeed || '')}</span>
        <p>${e(p.detailedForecast || '')}</p>
      </article>`).join('')}
    </div>
  </section>`;
}

export function renderWeather(ctx) {
  const root = '../';
  const weather = ctx.weather;
  const updated = weather?.updatedAt ? `${formatDate(weather.updatedAt)} at ${formatTime(weather.updatedAt)} ET` : '';
  const inlineJson = JSON.stringify(weather || {}).replace(/</g, '\\u003c');
  const content = `<main id="main" class="weather-page">
    <div class="container narrow">
      <header class="page-hero">
        <span class="section-eyebrow">Weather</span>
        <h1>New York City</h1>
        <p>Forecast for Manhattan and the five boroughs from the National Weather Service office in Upton, N.Y. The live feed is refreshed each time you load this page.</p>
      </header>
      <div id="weather-status" class="weather-status" role="status">Showing the latest saved forecast${updated ? ` from ${e(updated)}` : ''}. Trying to load live conditions…</div>
      <div id="weather-app" class="weather-app">${weatherFallbackMarkup(weather)}</div>
      <section class="weather-notes">
        <h2>About this forecast</h2>
        <p>Live data comes from the National Weather Service’s forecast and active-alert services for New York City. If the live service cannot be reached, this page shows the last forecast saved by the newsroom, along with its update time.</p>
        <p><a href="${e(weather?.sourceUrl || 'https://forecast.weather.gov/MapClick.php?lat=40.7128&lon=-74.006')}" target="_blank" rel="noopener noreferrer">Open the National Weather Service forecast ${arrow}</a></p>
      </section>
    </div>
  </main>
  <script id="weather-data" type="application/json">${inlineJson}</script>`;
  return layout(ctx, {
    root,
    canonicalPath: 'weather/',
    active: 'weather',
    bodyClass: 'weather-page-body',
    title: 'Weather — New York City',
    description: 'Live New York City weather forecast, active alerts and seven-day outlook from the National Weather Service.',
    content,
    scripts: ['assets/js/weather.js']
  });
}

/* ---------------------------------- About --------------------------------- */

export function renderAbout(ctx) {
  const root = '../';
  const creditEntries = Object.entries(ctx.images);
  const content = `<main id="main" class="about-page">
    <div class="container narrow">
      <header class="page-hero page-hero--about">
        <span class="section-eyebrow">About</span>
        <h1>The New York Meridian</h1>
        <p class="about-lede">An independent daily newspaper for a world that changes every hour — built with a small, transparent newsroom of journalists, editors and artificial intelligence.</p>
      </header>

      <section class="about-section">
        <h2>What we are</h2>
        <p>The New York Meridian is a daily general-interest newspaper covering the world, the United States, New York City, politics, business, technology, science, health, climate, sports, arts, culture, food, travel and opinion. It is published as a static website on GitHub Pages and designed in the broadsheet tradition: a dense front page, clear desks, confident headlines and reporting that shows its work.</p>
        <p>The name is a homage to the newspapers that shaped New York. <strong>The Meridian is not affiliated with The New York Times</strong>, and its journalism is independent.</p>
      </section>

      <section class="about-section">
        <h2>What we cover</h2>
        <div class="desk-grid">
          ${SECTION_ORDER.map(s => `<a class="desk-card" href="${root}${sectionHref(s)}"><strong>${e(SECTIONS[s].label)}</strong><span>${e(SECTIONS[s].description)}</span></a>`).join('')}
        </div>
      </section>

      <section class="about-section" id="daily-report">
        <h2>How the daily report is made</h2>
        <ol class="process-list">
          <li><strong>A scheduled workflow starts.</strong> A GitHub Actions job runs every morning at 11:00 UTC, 6 a.m. Eastern Time, and can also be started by hand.</li>
          <li><strong>The newsroom reads the wires.</strong> The agent fetches the latest public RSS feeds from established newsrooms — The New York Times, BBC, NPR and Gothamist — and builds a dated source packet. Each item keeps its headline, summary, link and publisher.</li>
          <li><strong>A free AI model writes the draft.</strong> The packet is sent to a free model through OpenRouter. The agent asks for up to eight stories across rotating desks, with a headline, dek, summary, article body, key facts and source list. The prompt forbids facts that are not in the packet.</li>
          <li><strong>A fact guard checks the numbers.</strong> Every number in an AI-written story must appear in the source packet it was given. A story that fails the check is rejected and replaced with a source-linked brief.</li>
          <li><strong>The site is rebuilt and published.</strong> The generator turns the day’s stories into article pages, an edition, an updated archive, search and RSS, then deploys the static files to GitHub Pages.</li>
        </ol>
        <div class="about-callout">
          <strong>When the model is unavailable</strong>
          <p>If no API key is configured or the model fails, the daily job does not invent anything. It publishes automated briefs drawn directly from the RSS item, clearly labeled, so the daily edition still reflects the day’s verified headlines. Full AI-assisted reporting resumes when the service is available.</p>
        </div>
      </section>

      <section class="about-section" id="standards">
        <h2>Our AI standards</h2>
        <ul class="standards-list">
          <li><strong>Labeling.</strong> Every article produced with AI carries a “How this story was made” disclosure and a note on the day’s edition. Automated briefs are labeled as such.</li>
          <li><strong>Sources on the page.</strong> Each article lists the reporting used to verify it, with links to the publisher. Seeded stories link directly to the original reporting and official documents.</li>
          <li><strong>No invented quotations or figures.</strong> Daily AI stories are restricted to the source packet. Automated briefs quote only the feed item’s title and summary.</li>
          <li><strong>A human in the loop.</strong> The newsroom’s editors set the standards, review the output, and correct errors when they are found. A byline of “The Meridian Newsroom” describes the paper’s news operation, not a single named reporter.</li>
          <li><strong>Opinion is separate.</strong> Editorials are labeled Opinion and represent the view of The Meridian Editorial Board. They are not presented as news reporting.</li>
          <li><strong>Corrections.</strong> Errors are corrected promptly in the article and noted in the edition. Contact the maintainer through the repository where this site is hosted.</li>
        </ul>
      </section>

      <section class="about-section">
        <h2>Independence</h2>
        <p>The New York Meridian is an independent project. It has no financial relationship with The New York Times, the BBC, NPR, Gothamist or any other newsroom whose public feeds it reads. Headlines and summaries remain the property of their publishers, and every daily brief links to the original source.</p>
      </section>

      <section class="about-section" id="photo-credits">
        <h2>Photo credits</h2>
        <p>Photographs are downloaded from Wikimedia Commons and stored with the site; they are not hotlinked at runtime. Each image is shown under the license listed below. Click a credit to open the original file page.</p>
        <div class="credits-grid">
          ${creditEntries.map(([key, img]) => `<figure class="credit-card">
            <img src="${root}${e(img.src)}" alt="${e(img.alt || '')}" loading="lazy" decoding="async">
            <figcaption>
              <strong>${e(sectionLabelByKey(key, ctx))}</strong>
              <span>${imageCredit(img)}</span>
            </figcaption>
          </figure>`).join('')}
        </div>
      </section>

      <section class="about-section">
        <h2>Technology</h2>
        <p>The site is generated by a zero-dependency Node.js script and served as static files. There is no tracking, no advertising, no comment system and no database. Search runs entirely in your browser. Bookmark and reading-preference settings are stored only on your device.</p>
      </section>
    </div>
  </main>`;
  return layout(ctx, {
    root,
    canonicalPath: 'about/',
    active: 'about',
    bodyClass: 'about-page-body',
    title: 'About & Standards',
    description: 'How The New York Meridian reports the news, uses AI, checks facts and credits its sources.',
    content
  });
}

function sectionLabelByKey(key, ctx) {
  const article = ctx.articles.find(a => a.imageKey === key);
  return article ? sectionLabel(article.section) : key;
}

/* ---------------------------------- 404 ----------------------------------- */

export function render404(ctx, root) {
  const content = `<main id="main" class="error-page">
    <div class="container narrow">
      <span class="error-code">404</span>
      <h1>This page could not be found.</h1>
      <p>The story may have moved, or the address may be mistyped. Try the front page, the latest edition or search.</p>
      <div class="error-actions">
        <a class="btn-dark" href="${root}">Front page</a>
        <a class="btn-outline" href="${root}edition/">Today’s Paper</a>
        <a class="btn-outline" href="${root}search/">Search</a>
      </div>
    </div>
  </main>`;
  return layout(ctx, {
    root,
    canonicalPath: '404.html',
    active: '',
    bodyClass: 'error-page-body',
    title: 'Page not found',
    description: 'The requested page could not be found.',
    content
  });
}

/* ------------------------------- Shared bits ------------------------------ */

export function searchIndexFor(ctx) {
  const all = [...ctx.articles, ...ctx.briefs];
  return sortByDate(all).map(a => ({
    slug: a.slug,
    title: a.headline,
    dek: a.dek || '',
    summary: a.summary || '',
    section: a.section,
    sectionLabel: sectionLabel(a.section),
    url: articleHref(a),
    publishedAt: a.publishedAt,
    date: formatShortDate(a.publishedAt),
    byline: a.byline || '',
    tags: a.tags || [],
    isBrief: !!a.isBrief,
    isOpinion: a.section === 'opinion',
    image: a.imageKey && ctx.images[a.imageKey] ? ctx.images[a.imageKey].src : null,
    text: truncate([a.dek || '', a.summary || '', ...(a.body || [])].join(' '), 900)
  }));
}
