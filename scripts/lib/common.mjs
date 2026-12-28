import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CONTENT_DIR = path.join(ROOT_DIR, 'content');
export const ARTICLES_DIR = path.join(CONTENT_DIR, 'articles');
export const DIST_DIR = path.join(ROOT_DIR, 'dist');
export const ASSETS_DIR = path.join(ROOT_DIR, 'assets');
export const TIME_ZONE = 'America/New_York';

export const SECTION_ORDER = [
  'world', 'us', 'politics', 'new-york', 'business', 'technology', 'science',
  'health', 'climate', 'sports', 'arts', 'culture', 'food', 'travel', 'opinion'
];

export const SECTIONS = {
  world: { label: 'World', kicker: 'World', description: 'Global reporting on conflict, diplomacy and the forces reshaping nations.' },
  us: { label: 'U.S.', kicker: 'U.S.', description: 'Reporting from across the United States on the people, places and policies shaping the country.' },
  politics: { label: 'Politics', kicker: 'Politics', description: 'Power, policy and accountability in Washington and beyond.' },
  'new-york': { label: 'New York', kicker: 'New York', description: 'The city, its neighborhoods and the people who give it its character.' },
  business: { label: 'Business', kicker: 'Business', description: 'Markets, companies, labor and the global economy.' },
  technology: { label: 'Technology', kicker: 'Technology', description: 'Artificial intelligence, chips, cybersecurity and the digital economy.' },
  science: { label: 'Science', kicker: 'Science', description: 'Discovery, research and the natural world.' },
  health: { label: 'Health', kicker: 'Health', description: 'Medicine, public health and the science of well-being.' },
  climate: { label: 'Climate', kicker: 'Climate', description: 'Extreme weather, the energy transition and a warming planet.' },
  sports: { label: 'Sports', kicker: 'Sports', description: 'Scores, analysis and the stories behind the games.' },
  arts: { label: 'Arts', kicker: 'Arts', description: 'Film, music, theater and the visual arts.' },
  culture: { label: 'Culture', kicker: 'Culture', description: 'Ideas, institutions and the life of the city.' },
  food: { label: 'Food', kicker: 'Food', description: 'Restaurants, cooking, food safety and the rituals of the table.' },
  travel: { label: 'Travel', kicker: 'Travel', description: 'Places to go, ways to get there and the world on the move.' },
  opinion: { label: 'Opinion', kicker: 'Opinion', description: 'Editorials and arguments from The Meridian Editorial Board.' }
};

export const DEFAULT_CONFIG = {
  name: 'The New York Meridian',
  tagline: 'Independent journalism, examined daily',
  description: 'The New York Meridian is an independent, AI-assisted daily newspaper with reporting across world, national, local, business, technology, science, health, climate, sports, arts, food, travel and opinion.',
  siteUrl: 'http://localhost:3000/'
};

export function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

export function writeFile(file, content) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, content);
}

export function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    if (fallback !== undefined) return fallback;
    throw err;
  }
}

export function loadConfig() {
  return { ...DEFAULT_CONFIG, ...readJson(path.join(ROOT_DIR, 'site.config.json'), {}) };
}

function repoPagesUrl(repo) {
  if (!repo || !repo.includes('/')) return null;
  const [owner, name] = repo.split('/');
  if (!owner || !name) return null;
  if (name.toLowerCase() === `${owner.toLowerCase()}.github.io`) {
    return `https://${owner}.github.io/`;
  }
  return `https://${owner}.github.io/${name}/`;
}

export function loadContent() {
  const config = loadConfig();
  const files = fs.existsSync(ARTICLES_DIR)
    ? fs.readdirSync(ARTICLES_DIR).filter(f => f.endsWith('.json')).sort()
    : [];
  const articles = [];
  for (const file of files) {
    const batch = readJson(path.join(ARTICLES_DIR, file));
    if (!Array.isArray(batch)) throw new Error(`${file} must contain a JSON array`);
    for (const item of batch) {
      articles.push({
        ...item,
        origin: item.origin || 'seed',
        aiAssisted: item.aiAssisted !== false
      });
    }
  }
  const briefs = readJson(path.join(CONTENT_DIR, 'briefs.json'), []).map(b => ({
    ...b,
    byline: b.byline || 'By The Meridian Newsroom',
    tags: Array.isArray(b.tags) && b.tags.length ? b.tags : [sectionLabel(b.section)],
    origin: b.origin || 'seed',
    aiAssisted: b.aiAssisted !== false,
    isBrief: true
  }));
  const images = readJson(path.join(CONTENT_DIR, 'images.json'), {});
  const weather = readJson(path.join(CONTENT_DIR, 'weather.json'), null);
  return { config, articles, briefs, images, weather };
}

export function resolveSiteUrl(config) {
  const raw = process.env.SITE_URL
    || repoPagesUrl(process.env.GITHUB_REPOSITORY)
    || config.siteUrl
    || DEFAULT_CONFIG.siteUrl;
  return raw.endsWith('/') ? raw : `${raw}/`;
}

export function formatEditionDate(dateStr) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC'
  }).format(d);
}

export function formatEditionDateShort(dateStr) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
  }).format(d);
}

export function editionDateOf(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(d);
}

export function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso || '';
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: TIME_ZONE
  }).format(d);
}

export function formatShortDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso || '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: TIME_ZONE
  }).format(d);
}

export function formatAnyDate(value) {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatEditionDateShort(value);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return formatShortDate(value);
}

export function formatTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric', minute: '2-digit', timeZone: TIME_ZONE
  }).format(d);
}

export function decodeEntities(input = '') {
  const named = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–',
    rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', copy: '©', reg: '®',
    trade: '™', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', uuml: 'ü', ouml: 'ö',
    auml: 'ä', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', szlig: 'ß', pound: '£',
    euro: '€', deg: '°'
  };
  return String(input)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try { return String.fromCodePoint(parseInt(hex, 16)); } catch { return ''; }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try { return String.fromCodePoint(parseInt(dec, 10)); } catch { return ''; }
    })
    .replace(/&([a-zA-Z][a-zA-Z0-9]+);/g, (m, name) => named[name] ?? m);
}

export function stripHtml(input = '') {
  return decodeEntities(String(input)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

export function escapeHtml(input = '') {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function truncate(text, max = 180) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 40 ? lastSpace : max).replace(/[,;:.\s]+$/, '')}…`;
}

export function readingTime(article) {
  const text = [article.dek || '', ...(article.body || []), ...(article.keyFacts || [])].join(' ');
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 230));
}

export function slugify(input) {
  return String(input || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

export function sectionLabel(sectionId) {
  return SECTIONS[sectionId]?.label || sectionId;
}

export function sortByRank(articles) {
  return [...articles].sort((a, b) => (b.homeRank ?? 0) - (a.homeRank ?? 0) || new Date(b.publishedAt) - new Date(a.publishedAt));
}

export function sortByDate(articles) {
  return [...articles].sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
}

export function articleHref(article) {
  return `article/${article.slug}/`;
}

export function sectionHref(sectionId) {
  return `section/${sectionId}/`;
}

export function wordCount(article) {
  return [article.dek || '', ...(article.body || [])].join(' ').split(/\s+/).filter(Boolean).length;
}
