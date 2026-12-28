#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  loadContent, ROOT_DIR, SECTIONS, SECTION_ORDER, wordCount, slugify
} from './lib/common.mjs';

const errors = [];
const warnings = [];
const err = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

const PLACEHOLDERS = /\b(TODO|TBD|TK|lorem ipsum|citation needed|placeholder text)\b/i;

function checkUrl(url, where) {
  if (typeof url !== 'string' || !/^https?:\/\/[^\s]+$/i.test(url)) {
    err(`${where}: invalid source URL "${url}"`);
  }
}

function checkText(value, where, { required = true, min = 1 } = {}) {
  if (typeof value !== 'string' || !value.trim()) {
    if (required) err(`${where}: missing or empty`);
    return;
  }
  if (value.trim().length < min) err(`${where}: shorter than ${min} characters`);
  if (PLACEHOLDERS.test(value)) err(`${where}: contains placeholder text`);
  if (/&lt;|&gt;/.test(value)) err(`${where}: contains raw HTML entities`);
}

function validateArticle(a, index, label, opts = {}) {
  const w = `${label}[${index}]${a?.slug ? ` (${a.slug})` : ''}`;
  if (!a || typeof a !== 'object') { err(`${w}: not an object`); return; }
  const isBrief = opts.isBrief === true;
  const isFallback = a.origin === 'fallback';

  if (typeof a.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.slug)) err(`${w}: slug must be lowercase kebab-case`);
  if (slugify(a.headline || '') && a.slug !== slugify(a.slug)) err(`${w}: slug is not normalized`);
  if (!SECTIONS[a.section]) err(`${w}: unknown section "${a.section}"`);
  checkText(a.headline, `${w}.headline`, { min: 18 });
  checkText(a.dek, `${w}.dek`, { min: 30, required: !isBrief && !isFallback });
  checkText(a.summary, `${w}.summary`, { min: 40, required: !isFallback });
  checkText(a.byline, `${w}.byline`, { min: 3, required: !isFallback });
  if (a.section === 'opinion' && !isBrief && !/Editorial Board/i.test(a.byline || '')) {
    err(`${w}: opinion pieces must carry the Editorial Board byline`);
  }

  const ts = Date.parse(a.publishedAt);
  if (!a.publishedAt || Number.isNaN(ts)) err(`${w}: invalid publishedAt "${a.publishedAt}"`);
  if (!isBrief && typeof a.homeRank !== 'number') err(`${w}: homeRank must be a number`);
  if (!isBrief && !isFallback && (typeof a.homeRank !== 'number' || a.homeRank < 1 || a.homeRank > 100)) err(`${w}: homeRank should be between 1 and 100`);

  if (!Array.isArray(a.body) || a.body.length === 0) err(`${w}: body must be a non-empty array`);
  else {
    a.body.forEach((p, i) => checkText(p, `${w}.body[${i}]`, { min: 40 }));
    const minParas = isBrief ? 1 : isFallback ? 2 : 4;
    if (a.body.length < minParas) err(`${w}: body needs at least ${minParas} paragraphs (has ${a.body.length})`);
    if (!isBrief && !isFallback && wordCount(a) < 250) err(`${w}: article too short (${wordCount(a)} words)`);
  }

  if (!isBrief && !isFallback) {
    if (!Array.isArray(a.keyFacts) || a.keyFacts.length < 1) err(`${w}: keyFacts must contain at least one item`);
    else a.keyFacts.forEach((f, i) => checkText(f, `${w}.keyFacts[${i}]`, { min: 25 }));
    if (typeof a.imageKey === 'string' && a.imageKey && !opts.imageKeys?.has(a.imageKey)) err(`${w}: imageKey "${a.imageKey}" not found in images.json`);
  }
  if (a.imageCaption) checkText(a.imageCaption, `${w}.imageCaption`, { required: false });

  if (!Array.isArray(a.sources) || a.sources.length < 1) err(`${w}: at least one source is required`);
  else a.sources.forEach((s, i) => {
    checkText(s?.title, `${w}.sources[${i}].title`, { min: 4 });
    checkText(s?.publisher, `${w}.sources[${i}].publisher`, { min: 2 });
    checkUrl(s?.url, `${w}.sources[${i}]`);
    if (!s?.date) warn(`${w}.sources[${i}]: source has no date`);
  });

  if (!Array.isArray(a.tags) || a.tags.length < 1) err(`${w}: tags must be a non-empty array`);
  if (!isBrief && !isFallback) {
    const tagline = a.imageKey ? 'image credited' : 'no image';
  }
  return a;
}

function main() {
  let content;
  try {
    content = loadContent();
  } catch (e) {
    console.error(`Cannot load content: ${e.message}`);
    process.exit(1);
  }
  const { config, articles, briefs, images, weather } = content;

  if (!config.name) err('site.config.json: missing name');
  if (!config.siteUrl) err('site.config.json: missing siteUrl');

  // Images
  const imageKeys = new Set(Object.keys(images));
  for (const [key, img] of Object.entries(images)) {
    const w = `images.json.${key}`;
    if (!img || typeof img !== 'object') { err(`${w}: not an object`); continue; }
    if (!img.src || !fs.existsSync(path.join(ROOT_DIR, img.src))) err(`${w}: image file missing at ${img.src}`);
    checkText(img.alt, `${w}.alt`, { min: 8 });
    checkText(img.caption, `${w}.caption`, { min: 15 });
    checkText(img.credit, `${w}.credit`, { min: 3 });
    checkText(img.license, `${w}.license`, { min: 2 });
    if (img.credit && !/Wikimedia Commons/.test(img.credit)) err(`${w}: credit should name Wikimedia Commons`);
  }
  const usedImages = new Set(articles.filter(a => a.imageKey).map(a => a.imageKey));
  for (const k of imageKeys) if (!usedImages.has(k)) warn(`images.json.${k}: image is not used by any article`);

  // Articles
  articles.forEach((a, i) => validateArticle(a, i, 'articles', { imageKeys }));
  briefs.forEach((b, i) => validateArticle(b, i, 'briefs', { isBrief: true, imageKeys }));

  // Slug uniqueness
  const slugs = new Map();
  for (const a of [...articles, ...briefs]) {
    if (!a.slug) continue;
    if (slugs.has(a.slug)) err(`Duplicate slug "${a.slug}" in ${slugs.get(a.slug)} and ${a.origin || 'unknown'}`);
    slugs.set(a.slug, a.origin || 'unknown');
  }

  // Edition / date sanity
  const today = new Date();
  for (const a of [...articles, ...briefs]) {
    const d = new Date(a.publishedAt);
    if (!Number.isNaN(d.getTime()) && d.getTime() > Date.now() + 36 * 3600 * 1000) {
      warn(`${a.slug}: publishedAt is in the future (${a.publishedAt})`);
    }
  }
  const dates = [...new Set([...articles, ...briefs].map(a => a.publishedAt?.slice(0, 10)))];
  if (dates.length === 0) err('No content dates found');

  // Weather
  if (!weather) err('content/weather.json: missing');
  else {
    if (!weather.location?.name) err('weather.json: missing location.name');
    if (!weather.current || typeof weather.current.temperature !== 'number') err('weather.json: missing current temperature');
    if (!Array.isArray(weather.periods) || weather.periods.length < 5) err('weather.json: needs at least 5 forecast periods');
    if (!Array.isArray(weather.alerts)) err('weather.json: alerts must be an array');
    for (const p of weather.periods || []) {
      if (!p.name || typeof p.temperature !== 'number') err(`weather.json: malformed period ${JSON.stringify(p?.name)}`);
    }
  }

  // Section coverage
  for (const s of SECTION_ORDER) {
    const n = articles.filter(a => a.section === s).length;
    if (n === 0) warn(`No articles in section "${s}"`);
  }

  // Summary
  console.log('The New York Meridian — content validation');
  console.log(`  Articles: ${articles.length} · Briefs: ${briefs.length} · Images: ${Object.keys(images).length}`);
  for (const s of SECTION_ORDER) {
    const items = articles.filter(a => a.section === s);
    const words = items.reduce((sum, a) => sum + wordCount(a), 0);
    console.log(`  ${s.padEnd(11)} ${String(items.length).padStart(2)} stories  ${String(words).padStart(5)} words`);
  }
  const totalWords = articles.reduce((sum, a) => sum + wordCount(a), 0);
  console.log(`  Total article words: ${totalWords}`);
  if (warnings.length) {
    console.log(`\n${warnings.length} warning(s):`);
    warnings.forEach(w => console.log(`  ! ${w}`));
  }
  if (errors.length) {
    console.error(`\n${errors.length} error(s):`);
    errors.forEach(e => console.error(`  ✗ ${e}`));
    process.exit(1);
  }
  console.log('\nContent OK.');
}

main();
