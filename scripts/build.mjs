#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  loadContent, resolveSiteUrl, DIST_DIR, ASSETS_DIR, ensureDir, writeFile,
  SECTIONS, SECTION_ORDER, editionDateOf, sortByDate, articleHref, sectionLabel,
  escapeHtml, formatShortDate
} from './lib/common.mjs';
import {
  renderHome, renderSection, renderArticle, renderEditionPage, renderEditionsIndex,
  renderSearch, renderWeather, renderAbout, render404, searchIndexFor
} from './lib/templates.mjs';

function buildRss(ctx, items) {
  const { config, siteUrl } = ctx;
  const feedUrl = `${siteUrl}rss.xml`;
  const entries = items.map(a => {
    const link = `${siteUrl}${articleHref(a)}`;
    return `    <item>
      <title>${escapeHtml(a.headline)}</title>
      <link>${escapeHtml(link)}</link>
      <guid isPermaLink="true">${escapeHtml(link)}</guid>
      <pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate>
      <category>${escapeHtml(sectionLabel(a.section))}</category>
      <dc:creator>${escapeHtml(a.byline || 'The Meridian Newsroom')}</dc:creator>
      <description>${escapeHtml(a.summary || a.dek || '')}</description>
    </item>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${escapeHtml(config.name)}</title>
    <link>${escapeHtml(siteUrl)}</link>
    <atom:link href="${escapeHtml(feedUrl)}" rel="self" type="application/rss+xml" />
    <description>${escapeHtml(config.description)}</description>
    <language>en-us</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <generator>The New York Meridian static generator</generator>
${entries}
  </channel>
</rss>
`;
}

function buildSitemap(ctx, all, dates) {
  const { siteUrl } = ctx;
  const urls = [];
  const add = (loc, priority = '0.6', lastmod = '') => {
    urls.push(`  <url><loc>${escapeHtml(siteUrl + loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}<priority>${priority}</priority></url>`);
  };
  const latest = ctx.editionDate;
  add('', '1.0', latest);
  add('edition/', '0.9', latest);
  add('editions/', '0.5', latest);
  add('weather/', '0.6', latest);
  add('about/', '0.4', latest);
  add('search/', '0.3', latest);
  for (const s of SECTION_ORDER) add(`section/${s}/`, '0.7', latest);
  for (const a of all) add(articleHref(a), a.isBrief ? '0.4' : '0.8', editionDateOf(a.publishedAt));
  for (const d of dates) add(`editions/${d}/`, '0.4', d);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

function main() {
  const content = loadContent();
  const siteUrl = resolveSiteUrl(content.config);
  const all = [...content.articles, ...content.briefs];
  const dates = [...new Set(all.map(a => editionDateOf(a.publishedAt)).filter(Boolean))].sort().reverse();
  const editionDate = dates[0] || new Date().toISOString().slice(0, 10);
  const ctx = { ...content, siteUrl, editionDate, root: '' };

  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  ensureDir(DIST_DIR);

  let pageCount = 0;
  const emit = (relPath, html) => {
    writeFile(path.join(DIST_DIR, relPath), html);
    pageCount += 1;
  };

  // Front page
  emit('index.html', renderHome(ctx));

  // Desks
  for (const section of SECTION_ORDER) {
    emit(`section/${section}/index.html`, renderSection(ctx, section));
  }

  // Every article and brief
  for (const article of all) {
    emit(`article/${article.slug}/index.html`, renderArticle(ctx, article));
  }

  // Latest edition + permanent archive copies
  emit('edition/index.html', renderEditionPage(ctx, editionDate, { root: '../', isCurrent: true }));
  for (const d of dates) {
    emit(`editions/${d}/index.html`, renderEditionPage(ctx, d, { root: '../../', isCurrent: false }));
  }
  emit('editions/index.html', renderEditionsIndex(ctx, dates));

  // Search, weather, about, 404
  emit('search/index.html', renderSearch(ctx));
  emit('weather/index.html', renderWeather(ctx));
  emit('about/index.html', renderAbout(ctx));
  const basePath = new URL(siteUrl).pathname.endsWith('/') ? new URL(siteUrl).pathname : `${new URL(siteUrl).pathname}/`;
  emit('404.html', render404(ctx, basePath));

  // Data
  writeFile(path.join(DIST_DIR, 'search-index.json'), JSON.stringify(searchIndexFor(ctx), null, 2));
  writeFile(path.join(DIST_DIR, 'rss.xml'), buildRss(ctx, sortByDate(all).slice(0, 50)));
  writeFile(path.join(DIST_DIR, 'sitemap.xml'), buildSitemap(ctx, all, dates));

  // Static assets (styles, scripts, locally stored photos, favicon)
  fs.cpSync(ASSETS_DIR, path.join(DIST_DIR, 'assets'), { recursive: true });

  const counts = SECTION_ORDER.map(s => `${s}:${content.articles.filter(a => a.section === s).length}`).join(' ');
  console.log(`Built ${pageCount} HTML pages into dist/`);
  console.log(`  Edition: ${editionDate} · ${content.articles.length} articles · ${content.briefs.length} briefs · ${Object.keys(content.images).length} photos`);
  console.log(`  Site URL: ${siteUrl}`);
  console.log(`  Desk counts: ${counts}`);
  console.log(`  Extras: search-index.json, rss.xml, sitemap.xml, 404.html`);
}

main();
