#!/usr/bin/env node
/**
 * The New York Meridian — daily newsroom agent
 *
 * 1. Fetches fresh public RSS items from established newsrooms.
 * 2. Sends a dated source packet to a free model through OpenRouter.
 * 3. Checks every AI story against the packet (citations, numbers, quotations).
 * 4. Fills any gaps with source-linked automated briefs.
 * 5. Writes content/articles/daily-YYYY-MM-DD.json and refreshes the weather fallback.
 *
 * Usage:
 *   node scripts/daily-agent.mjs [--dry-run] [--no-ai] [--date YYYY-MM-DD] [--count 8] [--out path]
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  ARTICLES_DIR, CONTENT_DIR, ROOT_DIR, SECTIONS, sectionLabel, slugify,
  stripHtml, truncate, readJson, writeFile, ensureDir, wordCount, loadConfig, resolveSiteUrl
} from './lib/common.mjs';

const FEEDS = [
  { section: 'world', publisher: 'The New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml' },
  { section: 'world', publisher: 'BBC News', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
  { section: 'world', publisher: 'NPR', url: 'https://feeds.npr.org/1004/rss.xml' },

  { section: 'us', publisher: 'The New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/US.xml' },
  { section: 'us', publisher: 'NPR', url: 'https://feeds.npr.org/1003/rss.xml' },

  { section: 'politics', publisher: 'The New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/Politics.xml' },
  { section: 'politics', publisher: 'NPR', url: 'https://feeds.npr.org/1014/rss.xml' },

  { section: 'new-york', publisher: 'Gothamist', url: 'https://gothamist.com/feed' },
  { section: 'new-york', publisher: 'The New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/NYRegion.xml' },

  { section: 'business', publisher: 'The New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/Business.xml' },
  { section: 'business', publisher: 'BBC News', url: 'https://feeds.bbci.co.uk/news/business/rss.xml' },
  { section: 'business', publisher: 'NPR', url: 'https://feeds.npr.org/1006/rss.xml' },

  { section: 'technology', publisher: 'The New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml' },
  { section: 'technology', publisher: 'BBC News', url: 'https://feeds.bbci.co.uk/news/technology/rss.xml' },

  { section: 'science', publisher: 'The New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/Science.xml' },
  { section: 'science', publisher: 'BBC News', url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml' },
  { section: 'science', publisher: 'NPR', url: 'https://feeds.npr.org/1007/rss.xml' },

  { section: 'health', publisher: 'The New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/Health.xml' },
  { section: 'health', publisher: 'BBC News', url: 'https://feeds.bbci.co.uk/news/health/rss.xml' },

  { section: 'climate', publisher: 'The New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/Climate.xml' },

  { section: 'sports', publisher: 'BBC News', url: 'https://feeds.bbci.co.uk/sport/rss.xml' },

  { section: 'arts', publisher: 'The New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/Arts.xml' },
  { section: 'arts', publisher: 'BBC News', url: 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml' },
  { section: 'arts', publisher: 'NPR', url: 'https://feeds.npr.org/1008/rss.xml' },

  { section: 'travel', publisher: 'The New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/Travel.xml' }
];

const POOL = ['world', 'us', 'politics', 'new-york', 'business', 'technology', 'science', 'health', 'climate', 'sports', 'arts', 'travel'];
const USER_AGENT = 'NewYorkMeridian/1.0 (daily newspaper build; contact via repository)';
const MAX_AGE_MS = 7 * 24 * 3600 * 1000;
const NWS_FORECAST = 'https://api.weather.gov/gridpoints/OKX/33,42/forecast';
const NWS_ALERTS = 'https://api.weather.gov/alerts/active?point=40.7128,-74.0060';

/* --------------------------------- helpers -------------------------------- */

function parseArgs(argv) {
  const args = { dryRun: false, noAi: false, date: null, count: 8, out: null, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') args.dryRun = true;
    else if (a === '--no-ai') args.noAi = true;
    else if (a === '--help' || a === '-h') args.help = true;
    else if (a === '--date') args.date = argv[++i];
    else if (a === '--count') args.count = Math.max(1, Math.min(10, parseInt(argv[++i], 10) || 8));
    else if (a === '--out') args.out = argv[++i];
    else if (a.startsWith('--date=')) args.date = a.slice(7);
    else if (a.startsWith('--count=')) args.count = Math.max(1, Math.min(10, parseInt(a.slice(8), 10) || 8));
    else if (a.startsWith('--out=')) args.out = a.slice(6);
  }
  return args;
}

function todayInNewYork() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

function etOffset(dateStr) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'shortOffset' })
      .formatToParts(new Date(`${dateStr}T12:00:00Z`));
    const tz = (parts.find(p => p.type === 'timeZoneName') || {}).value || 'GMT-5';
    const m = tz.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    if (!m) return '-05:00';
    return `${m[1]}${m[2].padStart(2, '0')}:${m[3] || '00'}`;
  } catch {
    return '-05:00';
  }
}

function publishedAtFor(dateStr, index) {
  const minutes = 6 * 60 + 45 - index * 5;
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `${dateStr}T${hh}:${mm}:00${etOffset(dateStr)}`;
}

function editionDateFromIso(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(d);
}

function fetchWithTimeout(url, options = {}, ms = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}

/* ---------------------------------- feeds --------------------------------- */

function stripTag(block, names) {
  for (const name of names) {
    const re = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, 'i');
    const m = block.match(re);
    if (m && m[1] && m[1].trim()) return m[1];
  }
  return '';
}

function parseFeedXml(xml, feed, now) {
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || [];
  const items = [];
  for (const block of blocks) {
    let title = stripHtml(stripTag(block, ['title']));
    if (!title) continue;
    title = title.replace(/\s+/g, ' ').trim();

    let link = stripHtml(stripTag(block, ['link'])).trim();
    const hrefMatch = block.match(/<link[^>]+href=["']([^"']+)["']/i);
    if (!/^https?:\/\//i.test(link) && hrefMatch) link = hrefMatch[1];
    if (!/^https?:\/\//i.test(link)) {
      const guid = stripHtml(stripTag(block, ['guid'])).trim();
      if (/^https?:\/\//i.test(guid)) link = guid;
    }
    if (!/^https?:\/\//i.test(link)) continue;
    link = link.replace(/&amp;/g, '&').trim();

    let summary = stripHtml(stripTag(block, ['description', 'summary', 'content:encoded', 'content'])).replace(/\s+/g, ' ').trim();
    if (summary.length > 900) summary = `${summary.slice(0, 897).replace(/\s+\S*$/, '')}…`;
    const dateRaw = stripHtml(stripTag(block, ['pubDate', 'published', 'updated', 'dc:date'])).trim();
    const ts = Date.parse(dateRaw);
    const publishedMs = Number.isNaN(ts) ? null : ts;
    if (publishedMs && now - publishedMs > MAX_AGE_MS) continue;
    if (publishedMs && publishedMs > now + 24 * 3600 * 1000) continue;
    if (title.length < 14) continue;
    items.push({
      section: feed.section,
      publisher: feed.publisher,
      title,
      url: link,
      publishedAt: publishedMs ? new Date(publishedMs).toISOString() : null,
      summary,
      feedUrl: feed.url
    });
  }
  return items;
}

async function fetchFeeds(now = Date.now()) {
  const results = await Promise.allSettled(FEEDS.map(async feed => {
    const res = await fetchWithTimeout(feed.url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    return parseFeedXml(xml, feed, now);
  }));

  const bySection = {};
  const errors = [];
  const seenUrls = new Set();
  const seenTitles = new Set();
  results.forEach((r, i) => {
    const feed = FEEDS[i];
    if (r.status === 'rejected') {
      errors.push(`${feed.section}/${feed.publisher}: ${r.reason && r.reason.name === 'AbortError' ? 'timed out' : r.reason.message}`);
      return;
    }
    for (const item of r.value) {
      let urlKey = item.url.split('#')[0];
      try {
        const u = new URL(urlKey);
        for (const key of [...u.searchParams.keys()]) {
          if (/^(utm_|at_|ns_|mc_|smid|partner|campaign)/i.test(key)) u.searchParams.delete(key);
        }
        urlKey = u.toString().replace(/\?$/, '');
      } catch { /* keep raw link */ }
      const titleKey = item.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (seenUrls.has(urlKey) || seenTitles.has(titleKey)) continue;
      seenUrls.add(urlKey);
      seenTitles.add(titleKey);
      item.url = urlKey;
      (bySection[item.section] ||= []).push(item);
    }
  });
  for (const s of Object.keys(bySection)) {
    bySection[s].sort((a, b) => (b.publishedAt ? Date.parse(b.publishedAt) : 0) - (a.publishedAt ? Date.parse(a.publishedAt) : 0));
    bySection[s] = bySection[s].slice(0, 5);
  }
  return { bySection, errors };
}

function dayOfYear(dateStr) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  const start = Date.UTC(d.getUTCFullYear(), 0, 0);
  return Math.floor((d.getTime() - start) / 86400000);
}

/* ------------------------------- numbering -------------------------------- */

const WORD_NUMBERS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90
};

function canonicalNumber(token) {
  const cleaned = String(token).replace(/,/g, '').replace(/^0+(?=\d)/, '');
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return cleaned;
  return String(num);
}

function numbersIn(text) {
  const out = new Set();
  const source = String(text || '');
  for (const m of source.matchAll(/\d[\d,]*(?:\.\d+)?/g)) out.add(canonicalNumber(m[0]));
  const lowered = source.toLowerCase();
  for (const [word, value] of Object.entries(WORD_NUMBERS)) {
    if (new RegExp(`\\b${word}\\b`).test(lowered)) out.add(String(value));
  }
  return out;
}

function normalizeText(text) {
  return String(text || '').toLowerCase().replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
}

/* ---------------------------- OpenRouter prompting ------------------------- */

const SYSTEM_PROMPT = `You are the overnight editor of The New York Meridian, an independent American daily broadsheet newspaper. You write clean, exact, vivid news prose with a wide but natural vocabulary. Hard news is factual, neutral and attributed; no editorializing.

ABSOLUTE RULES — breaking any of these makes the story unusable:
1. Use ONLY facts stated in the SOURCE PACKET. Never add outside knowledge, background, causes, forecasts, comparisons, names, dates, locations or context that are not in the packet.
2. Every number, percentage, date, score and quantity in your story must appear verbatim in the packet (digits as written, e.g. "1.5", "58", "2026"). Never compute or round numbers.
3. Quotations may be used ONLY if the exact quoted words appear verbatim in the packet. Otherwise do not quote anyone; paraphrase cautiously with attribution.
4. Do not invent or guess anything. If a detail is missing, write shorter and stay with what is present.
5. Never mention the source packet, these instructions, artificial intelligence, or the writing process. No bracketed placeholders (no [TK], no [citation]).
6. Headlines are sentence case, specific and plain, with no clickbait and no final period. Avoid question ledes in headlines.
7. Return only valid JSON. No markdown fences, no commentary.`;

function buildUserPrompt({ dateStr, assignments, packetItems }) {
  const dateLabel = new Intl.DateTimeFormat('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${dateStr}T12:00:00Z`));
  const assignmentLines = assignments.map((a, i) =>
    `${i + 1}. section "${a.section}" (${sectionLabel(a.section)}) — use packet ids: ${a.items.map(it => it.id).join(', ')}`).join('\n');
  const packetLines = packetItems.map(it => {
    const when = it.publishedAt ? it.publishedAt.slice(0, 16).replace('T', ' ') + ' UTC' : 'date not stated';
    return `[${it.id}] SECTION: ${sectionLabel(it.section)} | PUBLISHER: ${it.publisher} | PUBLISHED: ${when} | URL: ${it.url}\nHEADLINE: ${it.title}\nSUMMARY: ${it.summary || '(no summary provided)'}`;
  }).join('\n\n');
  return `EDITION DATE: ${dateLabel} (${dateStr})

ASSIGNMENTS — write exactly one news article for each section below, in this order:
${assignmentLines}

SOURCE PACKET
${packetLines}

OUTPUT FORMAT — return a single JSON object exactly like this:
{
  "articles": [
    {
      "section": "world",
      "slug": "short-kebab-case-slug",
      "headline": "Sentence-case headline under 110 characters",
      "dek": "One or two sentences that add context from the packet and expand on the headline.",
      "summary": "One or two plain sentences summarizing the most important facts.",
      "body": ["Paragraph one.", "Paragraph two.", "Paragraph three.", "Paragraph four.", "Paragraph five."],
      "keyFacts": ["Complete sentence with a concrete fact.", "Complete sentence with a concrete fact.", "Complete sentence with a concrete fact."],
      "sources": ["world-1", "world-2"],
      "tags": ["Tag one", "Tag two", "Tag three"]
    }
  ]
}

STORY RULES:
- One article per assigned section; use the exact section keys given above.
- Lead with the most important new development in the packet. Follow with the specific details, figures, official names and any verified quotations, then context that is actually in the packet.
- body: 5 or 6 paragraphs, each 50 to 95 words. Clean newspaper prose; no bullet points; no subheadings; no first-person; no sign-off.
- headline: 40 to 110 characters, sentence case, specific, no final period.
- dek: 18 to 35 words. summary: 20 to 45 words, plain and factual.
- keyFacts: exactly 3 strings; each is one complete sentence containing a concrete fact, figure, name or date from the packet.
- sources: 1 to 3 packet ids (strings like "world-1") for the packet items that support the story. Use only ids from that section's assignment.
- tags: 3 to 5 short topic tags (people, places, institutions, themes).
- Every numeric figure in the headline, dek, summary, body and keyFacts must appear verbatim in the packet item summaries or headlines. Copy it exactly.
- Do not write "according to a statement" unless the packet says a statement was issued. Do not add background that is not in the packet.
- The story must not mention that it was written by AI, and must not mention the packet.`;
}

async function callOpenRouter({ apiKey, model, prompt, siteUrl, maxTokens = 8000 }) {
  const body = {
    model,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: prompt }
    ],
    temperature: 0.35,
    top_p: 0.9,
    max_tokens: maxTokens
  };
  const res = await fetchWithTimeout('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': siteUrl,
      'X-Title': 'The New York Meridian'
    },
    body: JSON.stringify(body)
  }, 110000);
  const raw = await res.text();
  if (!res.ok) {
    let msg = raw.slice(0, 400);
    try { const j = JSON.parse(raw); msg = j.error?.message || msg; } catch { /* keep raw */ }
    const err = new Error(`OpenRouter HTTP ${res.status}: ${msg}`);
    err.status = res.status;
    throw err;
  }
  let data;
  try { data = JSON.parse(raw); } catch { throw new Error('OpenRouter returned a non-JSON response'); }
  const content = data?.choices?.[0]?.message?.content;
  if (!content || typeof content !== 'string') throw new Error('OpenRouter response had no message content');
  return content;
}

function extractJson(content) {
  let text = String(content).trim();
  text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) text = text.slice(firstBrace, lastBrace + 1);
  const parsed = JSON.parse(text);
  if (Array.isArray(parsed)) return parsed;
  if (Array.isArray(parsed.articles)) return parsed.articles;
  if (Array.isArray(parsed.stories)) return parsed.stories;
  throw new Error('OpenRouter JSON did not contain an articles array');
}

/* --------------------------- validation of AI copy ------------------------- */

function uniqueSlug(base, used, dateStr) {
  let slug = base || `story-${dateStr}`;
  if (!used.has(slug)) { used.add(slug); return slug; }
  const dated = `${slug}-${dateStr.slice(5).replace('-', '')}`;
  if (!used.has(dated)) { used.add(dated); return dated; }
  let n = 2;
  while (used.has(`${dated}-${n}`)) n++;
  used.add(`${dated}-${n}`);
  return `${dated}-${n}`;
}

function cleanString(value) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
}

function sourceFromItem(item, fallbackDate) {
  let date = fallbackDate;
  if (item.publishedAt) {
    const d = new Date(item.publishedAt);
    if (!Number.isNaN(d.getTime())) date = d.toISOString().slice(0, 10);
  }
  return { title: item.title, publisher: item.publisher, url: item.url, date };
}

function tryBuildAiArticle(raw, section, sectionItems, usedSlugs, index, dateStr) {
  const reasons = [];
  if (!raw || typeof raw !== 'object') return { error: 'not an object' };
  const headline = cleanString(raw.headline);
  const dek = cleanString(raw.dek);
  const summary = cleanString(raw.summary);
  const body = Array.isArray(raw.body) ? raw.body.map(cleanString).filter(Boolean) : [];
  const keyFacts = Array.isArray(raw.keyFacts) ? raw.keyFacts.map(cleanString).filter(Boolean) : [];
  const rawTags = Array.isArray(raw.tags) ? raw.tags.map(cleanString).filter(Boolean) : [];

  if (headline.length < 25 || headline.length > 130) reasons.push(`headline length ${headline.length}`);
  if (/[?.!]$/.test(headline)) reasons.push('headline ends with punctuation');
  if (dek.length < 25 || dek.length > 320) reasons.push(`dek length ${dek.length}`);
  if (summary.length < 25 || summary.length > 420) reasons.push(`summary length ${summary.length}`);
  if (body.length < 4) reasons.push(`only ${body.length} paragraphs`);
  if (body.length > 9) reasons.push('too many paragraphs');
  if (body.some(p => p.length < 40)) reasons.push('paragraph too short');
  if (keyFacts.length < 2) reasons.push('fewer than 2 key facts');
  keyFacts.forEach((f, i) => { if (f.length < 25) reasons.push(`key fact ${i + 1} too short`); });
  const prose = [dek, ...body].join(' ');
  if (wordCount({ dek, body }) < 230) reasons.push(`too short (${wordCount({ dek, body })} words)`);
  const textAll = [headline, dek, summary, ...body, ...keyFacts].join(' ');
  if (/\[(?:TK|TBD|citation needed|insert)[^\]]*\]|\b(?:TODO|TBD|lorem ipsum)\b/i.test(textAll)) reasons.push('placeholder text');
  if (/\b(as an ai|language model|source packet|packet item|i cannot write|openrouter)\b/i.test(textAll)) reasons.push('meta text about AI or the packet');
  if (/https?:\/\//i.test(textAll)) reasons.push('URL in article text');

  // Resolve cited sources against this section's packet items only.
  const sectionText = sectionItems.map(it => `${it.title} ${it.summary}`).join(' ');
  const cited = [];
  const rawSources = Array.isArray(raw.sources) ? raw.sources : [];
  for (const rs of rawSources) {
    let found = null;
    if (typeof rs === 'string') {
      found = sectionItems.find(it => it.id === rs.trim() || it.url === rs.trim()) || null;
    } else if (rs && typeof rs === 'object') {
      found = sectionItems.find(it => it.id === (rs.packetId || rs.id) || it.url === rs.url) || null;
    }
    if (found) {
      if (!cited.some(c => c.id === found.id)) cited.push(found);
    } else {
      reasons.push('source is not a packet id from this section');
    }
  }
  if (cited.length === 0) reasons.push('no valid packet sources cited');
  if (cited.length > 3) return { error: 'too many sources cited' };

  // Numeric guard: every number must exist in the cited text; if it exists elsewhere in the section packet, cite that item too.
  const allowedNums = new Set();
  const addSourceNumbers = (item) => {
    for (const n of numbersIn(`${item.title} ${item.summary}`)) allowedNums.add(n);
  };
  cited.forEach(addSourceNumbers);
  const articleNumbers = [...numbersIn(textAll)];
  for (const n of articleNumbers) {
    if (allowedNums.has(n)) continue;
    const support = sectionItems.find(it => !cited.some(c => c.id === it.id) && numbersIn(`${it.title} ${it.summary}`).has(n));
    if (support && cited.length < 3) {
      cited.push(support);
      addSourceNumbers(support);
    } else {
      reasons.push(`number "${n}" does not appear in the cited packet sources`);
      break;
    }
  }

  // Quotation guard: anything in quotation marks over 24 characters must appear verbatim in the section packet.
  const normalizedPacket = normalizeText(sectionText);
  const quoted = [];
  for (const m of textAll.matchAll(/[“"]([^”"]{25,})[”"]/g)) quoted.push(m[1]);
  for (const q of quoted) {
    const needle = normalizeText(q).replace(/[.,;:!?]+$/, '');
    if (needle.length >= 25 && !normalizedPacket.includes(needle)) {
      reasons.push('quotation not found verbatim in packet');
      break;
    }
  }

  if (reasons.length) return { error: reasons.join('; ') };

  let tags = rawTags.map(t => truncate(t.replace(/^#/, ''), 34)).filter(Boolean).slice(0, 5);
  if (!tags.length) tags = [sectionLabel(section)];
  if (tags.length < 2) tags.push(sectionLabel(section));

  const existingSections = new Set();
  const slug = uniqueSlug(slugify(raw.slug || headline), usedSlugs, dateStr);
  const cleanedBody = body;
  return {
    article: {
      slug,
      section,
      headline,
      dek,
      summary,
      byline: 'By The Meridian Newsroom',
      publishedAt: publishedAtFor(dateStr, index),
      homeRank: 100 - index,
      body: cleanedBody,
      keyFacts: keyFacts.slice(0, 4),
      sources: cited.map(it => sourceFromItem(it, dateStr)),
      tags,
      origin: 'agent',
      aiAssisted: true
    }
  };
}

function buildFallbackArticle(item, section, index, dateStr, usedSlugs) {
  const title = cleanString(item.title);
  let headline = truncate(title, 140);
  if (headline.length < 18) headline = truncate(`${title} — ${sectionLabel(section)} briefing from ${item.publisher}`, 140);
  let cleanSummary = cleanString(item.summary);
  if (cleanSummary.length < 20) cleanSummary = `${item.publisher} reports: ${title}.`;
  const summary = truncate(cleanSummary, 300);
  let first = cleanSummary;
  if (first.length < 90) first = `${first} ${item.publisher} reported the development in a dispatch headlined “${truncate(title, 110)}.”`.trim();
  const second = `This is an automated brief drawn directly from the reporting listed below. It adds no facts beyond that source. Read the full report from ${item.publisher} through the link in the source list.`;
  const third = `The Meridian publishes these source-linked briefs when its AI writing service is not available, so that the daily edition still reflects the day’s verified headlines. Full newsroom reporting returns with the next model-assisted edition.`;
  const body = [first, second, third];
  const slug = uniqueSlug(slugify(title), usedSlugs, dateStr);
  return {
    slug,
    section,
    headline,
    dek: truncate(summary, 200),
    summary,
    byline: 'By The Meridian Newsroom',
    publishedAt: publishedAtFor(dateStr, index),
    homeRank: 100 - index,
    body,
    keyFacts: [],
    sources: [sourceFromItem(item, dateStr)],
    tags: [sectionLabel(section), 'Brief', truncate(item.publisher, 28)],
    origin: 'fallback',
    aiAssisted: true
  };
}

/* ------------------------------ weather refresh ---------------------------- */

function normalizeAlert(a) {
  return {
    event: a.event,
    severity: a.severity || 'Unknown',
    urgency: a.urgency || 'Unknown',
    headline: a.headline || a.event,
    description: truncate(a.description || a.instruction || '', 520),
    onset: a.onset || '',
    expires: a.expires || ''
  };
}

async function refreshWeatherFallback() {
  const headers = { 'User-Agent': USER_AGENT, Accept: 'application/geo+json, application/json' };
  const [fRes, aRes] = await Promise.allSettled([
    fetchWithTimeout(NWS_FORECAST, { headers }, 12000),
    fetchWithTimeout(NWS_ALERTS, { headers }, 12000)
  ]);
  if (fRes.status !== 'fulfilled' || !fRes.value.ok) {
    throw new Error(`forecast HTTP ${fRes.status === 'fulfilled' ? fRes.value.status : 'error'}`);
  }
  const data = await fRes.value.json();
  const props = data.properties || {};
  const periods = (props.periods || []).slice(0, 7).map(p => ({
    name: p.name, temperature: p.temperature, temperatureUnit: p.temperatureUnit || 'F',
    windSpeed: p.windSpeed, windDirection: p.windDirection, shortForecast: p.shortForecast,
    detailedForecast: p.detailedForecast, isDaytime: p.isDaytime
  }));
  if (!periods.length) throw new Error('forecast had no periods');
  const first = periods[0];
  let alerts = [];
  if (aRes.status === 'fulfilled' && aRes.value.ok) {
    try {
      const aj = await aRes.value.json();
      const seen = new Set();
      alerts = (aj.features || []).map(f => f.properties).filter(p => p && p.event && !seen.has(`${p.event}|${p.onset}`) && seen.add(`${p.event}|${p.onset}`)).slice(0, 5).map(normalizeAlert);
    } catch { alerts = []; }
  }
  const old = readJson(path.join(CONTENT_DIR, 'weather.json'), {}) || {};
  return {
    location: old.location || { name: 'New York City', lat: 40.7128, lon: -74.006 },
    source: 'National Weather Service',
    sourceUrl: old.sourceUrl || 'https://forecast.weather.gov/MapClick.php?lat=40.7128&lon=-74.006',
    updatedAt: props.updated || new Date().toISOString(),
    current: {
      temperature: first.temperature,
      temperatureUnit: first.temperatureUnit || 'F',
      shortForecast: first.shortForecast,
      windSpeed: `${first.windDirection ? `${first.windDirection} wind ` : ''}${first.windSpeed}`,
      detail: first.detailedForecast
    },
    periods,
    alerts: alerts.length ? alerts : (Array.isArray(old.alerts) ? old.alerts : [])
  };
}

/* ---------------------------------- main ---------------------------------- */

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node scripts/daily-agent.mjs [--dry-run] [--no-ai] [--date YYYY-MM-DD] [--count 8] [--out path]');
    return;
  }
  const dateStr = args.date || todayInNewYork();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || Number.isNaN(Date.parse(`${dateStr}T12:00:00Z`))) {
    throw new Error(`Invalid --date "${dateStr}". Use YYYY-MM-DD.`);
  }
  const outPath = path.resolve(args.out || path.join(ARTICLES_DIR, `daily-${dateStr}.json`));
  const config = loadConfig();
  const siteUrl = resolveSiteUrl(config);
  const apiKey = process.env.OPENROUTER_API_KEY || '';
  const model = process.env.OPENROUTER_MODEL || 'openrouter/free';
  const aiAllowed = !args.noAi && !args.dryRun && !!apiKey;

  console.log(`The New York Meridian — daily agent`);
  console.log(`  Edition date: ${dateStr}`);
  console.log(`  Mode: ${args.dryRun ? 'dry run (no writes, no model call)' : args.noAi ? 'fallback only (--no-ai)' : apiKey ? `AI drafts via ${model}, then fallback for gaps` : 'fallback only (OPENROUTER_API_KEY not set)'}`);

  // Existing slugs, excluding the file we are about to replace.
  const usedSlugs = new Set();
  for (const f of fs.readdirSync(ARTICLES_DIR).filter(f => f.endsWith('.json'))) {
    const full = path.resolve(ARTICLES_DIR, f);
    if (full === outPath) continue;
    try {
      const batch = readJson(full);
      if (Array.isArray(batch)) batch.forEach(a => a && a.slug && usedSlugs.add(a.slug));
    } catch { console.warn(`  ! Could not read ${f} while collecting slugs`); }
  }
  for (const b of readJson(path.join(CONTENT_DIR, 'briefs.json'), [])) if (b.slug) usedSlugs.add(b.slug);

  // Feeds
  console.log('Fetching public RSS feeds…');
  const { bySection, errors } = await fetchFeeds();
  if (errors.length) errors.forEach(e => console.warn(`  ! feed skipped — ${e}`));
  const available = POOL.filter(s => (bySection[s] || []).length > 0);
  const totalItems = Object.values(bySection).reduce((n, arr) => n + arr.length, 0);
  console.log(`  ${totalItems} fresh items across ${available.length} desks: ${available.join(', ') || '(none)'}`);
  if (!available.length) throw new Error('No feed items were fetched. Check network access or feed URLs.');

  // Rotation: start at a different point each day, then take desks that have material.
  const start = (dayOfYear(dateStr) * 5) % POOL.length;
  const chosen = [];
  for (let k = 0; k < POOL.length && chosen.length < args.count; k++) {
    const s = POOL[(start + k) % POOL.length];
    if (available.includes(s)) chosen.push(s);
  }
  console.log(`  Rotation start: ${POOL[start]}; desks today: ${chosen.join(', ')}`);

  const assignments = chosen.map(section => ({
    section,
    items: bySection[section].slice(0, 2).map((item, i) => ({ ...item, id: `${section}-${i + 1}` }))
  }));
  const packetItems = assignments.flatMap(a => a.items);

  // AI attempt
  let aiArticles = new Map(); // section -> article
  let rawArticles = [];
  if (aiAllowed) {
    console.log(`Requesting ${chosen.length} drafts from OpenRouter (${model})…`);
    const prompt = buildUserPrompt({ dateStr, assignments, packetItems });
    let lastError = null;
    for (let attempt = 1; attempt <= 2 && !rawArticles.length; attempt++) {
      try {
        const content = await callOpenRouter({ apiKey, model, prompt, siteUrl });
        try {
          rawArticles = extractJson(content);
        } catch (parseErr) {
          lastError = new Error(`Model output was not valid JSON: ${parseErr.message}`);
          if (attempt === 2) break;
          console.warn(`  ! ${lastError.message}; retrying once`);
          await new Promise(r => setTimeout(r, 3000));
        }
      } catch (err) {
        lastError = err;
        console.warn(`  ! OpenRouter attempt ${attempt} failed: ${err.message}`);
        if (err.status === 401 || err.status === 403) break;
        if (attempt === 2) break;
        await new Promise(r => setTimeout(r, 4000));
      }
    }
    if (rawArticles.length) {
      for (const assignment of assignments) {
        const raw = rawArticles.find(a => a && a.section === assignment.section);
        if (!raw) continue;
        const res = tryBuildAiArticle(raw, assignment.section, assignment.items, usedSlugs, chosen.indexOf(assignment.section), dateStr);
        if (res.article) aiArticles.set(assignment.section, res.article);
        else console.warn(`  ! Rejected AI draft for ${assignment.section}: ${res.error}`);
      }
    } else if (lastError) {
      console.warn(`  ! AI drafting unavailable (${lastError.message}); using fallback briefs.`);
    } else {
      console.warn('  ! AI drafting returned no articles; using fallback briefs.');
    }
  } else if (args.dryRun && apiKey && !args.noAi) {
    console.log('  Dry run: skipping the OpenRouter request; testing fallback generation only.');
  }

  // Assemble final list, filling gaps with source-linked briefs.
  const finalArticles = [];
  let fallbacks = 0;
  chosen.forEach((section, index) => {
    if (aiArticles.has(section)) {
      finalArticles.push(aiArticles.get(section));
      return;
    }
    const item = assignments.find(a => a.section === section).items[0];
    finalArticles.push(buildFallbackArticle(item, section, index, dateStr, usedSlugs));
    fallbacks += 1;
  });

  console.log(`  Drafts accepted: ${aiArticles.size} AI-written · ${fallbacks} automated brief${fallbacks === 1 ? '' : 's'}`);
  finalArticles.forEach((a, i) => {
    console.log(`  ${String(i + 1).padStart(2)}. [${a.section}] ${a.origin === 'agent' ? 'AI' : 'Brief'} · ${a.headline}`);
  });

  // Weather fallback
  let weather = null;
  try {
    weather = await refreshWeatherFallback();
    console.log(`  Weather fallback refreshed: ${weather.current.temperature}°F, ${weather.periods.length} periods, ${weather.alerts.length} alert(s)`);
  } catch (err) {
    console.warn(`  ! Weather refresh skipped (${err.message}); keeping the saved forecast.`);
  }

  if (args.dryRun) {
    console.log('\nDry run complete — nothing was written.');
    return;
  }

  ensureDir(path.dirname(outPath));
  writeFile(outPath, `${JSON.stringify(finalArticles, null, 2)}\n`);
  console.log(`Wrote ${path.relative(ROOT_DIR, outPath)} (${finalArticles.length} stories)`);
  if (weather) {
    writeFile(path.join(CONTENT_DIR, 'weather.json'), `${JSON.stringify(weather, null, 2)}\n`);
    console.log('Updated content/weather.json fallback');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(err => {
    console.error(`\nDaily agent failed: ${err.message}`);
    process.exit(1);
  });
}

export { parseFeedXml, numbersIn, tryBuildAiArticle, buildFallbackArticle, buildUserPrompt };
