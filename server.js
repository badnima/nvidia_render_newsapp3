import crypto from 'node:crypto';
import express from 'express';
import { XMLParser } from 'fast-xml-parser';

const app = express();
const PORT = process.env.PORT || 3000;
const NEWS_TIMEZONE = process.env.NEWS_TIMEZONE || 'America/New_York';
const CACHE_MS = Number(process.env.CACHE_MS || 15 * 60 * 1000);
const REQUEST_TIMEOUT_MS = Number(process.env.REQUEST_TIMEOUT_MS || 8000);
const ARTICLES_PER_COMPANY = Number(process.env.ARTICLES_PER_COMPANY || 4);
const USER_AGENT =
  process.env.NEWS_USER_AGENT ||
  'Mozilla/5.0 (compatible; CompanyNewsResearcher/1.0; +https://render.com)';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text'
});

const SOURCES = [
  {
    key: 'yahoo-finance',
    label: 'Yahoo Finance',
    domain: 'finance.yahoo.com',
    weight: 95,
    feed: 'https://feeds.finance.yahoo.com/rss/2.0/headline?s={ticker}&region=US&lang=en-US'
  },
  {
    key: 'bloomberg',
    label: 'Bloomberg',
    domain: 'bloomberg.com',
    weight: 92,
    feeds: [
      'https://feeds.bloomberg.com/markets/news.rss',
      'https://feeds.bloomberg.com/technology/news.rss'
    ]
  },
  {
    key: 'the-economist',
    label: 'The Economist',
    domain: 'economist.com',
    weight: 90,
    feeds: [
      'https://www.economist.com/business/rss.xml',
      'https://www.economist.com/finance-and-economics/rss.xml',
      'https://www.economist.com/science-and-technology/rss.xml'
    ]
  },
  {
    key: 'marketwatch',
    label: 'MarketWatch',
    domain: 'marketwatch.com',
    weight: 86,
    feeds: [
      'https://feeds.content.dowjones.io/public/rss/mw_topstories',
      'https://www.marketwatch.com/rss/topstories'
    ]
  },
  {
    key: 'engadget',
    label: 'Engadget',
    domain: 'engadget.com',
    weight: 72,
    feeds: ['https://www.engadget.com/rss.xml']
  },
  {
    key: 'techcrunch',
    label: 'TechCrunch',
    domain: 'techcrunch.com',
    weight: 82,
    feeds: ['https://techcrunch.com/feed/']
  },
  {
    key: 'the-verge',
    label: 'The Verge',
    domain: 'theverge.com',
    weight: 80,
    feeds: ['https://www.theverge.com/rss/index.xml']
  },
  {
    key: 'techradar',
    label: 'TechRadar',
    domain: 'techradar.com',
    weight: 70,
    feeds: ['https://www.techradar.com/rss']
  },
  {
    key: 'ars-technica',
    label: 'Ars Technica',
    domain: 'arstechnica.com',
    weight: 78,
    feeds: ['https://feeds.arstechnica.com/arstechnica/index']
  },
  {
    key: 'googlenews',
    label: 'Google News',
    domain: 'news.google.com',
    weight: 95
  },
  {
    key: 'venturebeat-ai',
    label: 'VentureBeat AI',
    domain: 'venturebeat.com',
    weight: 82,
    feeds: ['https://venturebeat.com/category/ai/feed/']
  },
  {
    key: 'mit-technology-review-ai',
    label: 'MIT Technology Review AI',
    domain: 'technologyreview.com',
    weight: 82,
    feeds: ['https://www.technologyreview.com/topic/artificial-intelligence/feed/']
  },
  {
    key: 'ai-news',
    label: 'AI News',
    domain: 'artificialintelligence-news.com',
    weight: 76,
    feeds: ['https://www.artificialintelligence-news.com/feed/']
  },
  {
    key: 'wired-ai',
    label: 'WIRED AI',
    domain: 'wired.com',
    weight: 80,
    feeds: ['https://www.wired.com/feed/tag/ai/latest/rss']
  },
  {
    key: 'wired-top-stories',
    label: 'WIRED Top Stories',
    domain: 'wired.com',
    weight: 76,
    feeds: ['https://www.wired.com/feed/rss']
  },
  {
    key: 'ieee-spectrum-ai',
    label: 'IEEE Spectrum AI',
    domain: 'spectrum.ieee.org',
    weight: 78,
    feeds: ['https://spectrum.ieee.org/feeds/topic/artificial-intelligence.rss']
  },
  {
    key: 'the-rundown-ai',
    label: 'The Rundown AI',
    domain: 'rundown.ai',
    weight: 72,
    feeds: ['https://rss.beehiiv.com/feeds/2R3C6Bt5wj.xml']
  },
  {
    key: 'tldr-ai',
    label: 'TLDR AI',
    domain: 'tldr.tech',
    weight: 72,
    feeds: ['https://tldr.tech/api/rss/ai']
  },
  {
    key: 'the-batch',
    label: 'The Batch',
    domain: 'deeplearning.ai',
    weight: 74,
    feeds: ['https://www.deeplearning.ai/the-batch/feed/']
  },
  {
    key: 'ground-news',
    label: 'Ground News',
    domain: 'ground.news',
    weight: 70,
    feeds: ['https://openrss.org/ground.news']
  }
];

const COMPANIES = [
  publicCompany('ServiceNow', 'NOW', ['ServiceNow', 'NYSE:NOW', 'NOW stock']),
  publicCompany('Palantir', 'PLTR', ['Palantir', 'PLTR']),
  publicCompany('CrowdStrike', 'CRWD', ['CrowdStrike', 'Crowdstrike', 'CRWD']),
  publicCompany('Salesforce', 'CRM', ['Salesforce', 'CRM stock', 'NYSE:CRM']),
  publicCompany('SAP', 'SAP', ['SAP', 'SAP SE']),
  publicCompany('IBM', 'IBM', ['IBM', 'International Business Machines']),
  publicCompany('Snowflake', 'SNOW', ['Snowflake', 'SNOW stock']),
  publicCompany('Oracle', 'ORCL', ['Oracle', 'ORCL']),
  publicCompany('Adobe', 'ADBE', ['Adobe', 'ADBE']),
  publicCompany('Workday', 'WDAY', ['Workday', 'WDAY']),
  publicCompany('Atlassian', 'TEAM', ['Atlassian', 'TEAM stock']),
  publicCompany('DocuSign', 'DOCU', ['DocuSign', 'DOCU']),
  publicCompany('Elastic', 'ESTC', ['Elastic', 'Elastic NV', 'ESTC']),
  publicCompany('Siemens', 'SIEGY', ['Siemens', 'SIEGY', 'SIE.DE']),
  publicCompany('Dassault Systemes', 'DASTY', [
    'Dassault Systemes',
    'Dassault Systems',
    'DASTY'
  ]),
  publicCompany('Synopsys', 'SNPS', ['Synopsys', 'SNPS']),
  publicCompany('Cadence', 'CDNS', ['Cadence Design Systems', 'Cadence', 'CDNS']),
  publicCompany('Zoom', 'ZM', ['Zoom Communications', 'Zoom Video', 'ZM stock']),
  publicCompany('Akamai', 'AKAM', ['Akamai', 'AKAM']),
  publicCompany('Box', 'BOX', ['Box Inc', 'Box cloud', 'NYSE:BOX']),
  publicCompany('Cloudflare', 'NET', ['Cloudflare', 'NET stock']),
  publicCompany('Commvault', 'CVLT', ['Commvault', 'CVLT']),
  publicCompany('Dropbox', 'DBX', ['Dropbox', 'DBX']),
  publicCompany('Fastly', 'FSLY', ['Fastly', 'FSLY']),
  publicCompany('MongoDB', 'MDB', ['MongoDB', 'MDB']),
  publicCompany('NetApp', 'NTAP', ['NetApp', 'NTAP']),
  publicCompany('Pure Storage', 'PSTG', ['Pure Storage', 'PSTG']),
  publicCompany('Rubrik', 'RBRK', ['Rubrik', 'RBRK']),
  publicCompany('Teradata', 'TDC', ['Teradata', 'TDC']),
  privateCompany('Databricks', ['Databricks']),
  privateCompany('Cohesity', ['Cohesity']),
  privateCompany('Cloudera', ['Cloudera']),
  privateCompany('SAS', ['SAS Institute', 'SAS software', 'SAS analytics']),
  privateCompany('VAST Data', ['VAST Data', 'VAST AI infrastructure'])
];

const IMPORTANT_TERMS = [
  ['earnings', 32],
  ['quarterly results', 32],
  ['revenue', 28],
  ['guidance', 28],
  ['forecast', 24],
  ['acquisition', 30],
  ['merger', 30],
  ['partnership', 20],
  ['launches', 18],
  ['announces', 16],
  ['security', 22],
  ['breach', 28],
  ['outage', 24],
  ['lawsuit', 24],
  ['investigation', 24],
  ['ceo', 18],
  ['layoffs', 22],
  ['stock', 18],
  ['shares', 18],
  ['analyst', 16],
  ['upgrade', 16],
  ['downgrade', 16],
  ['artificial intelligence', 18],
  [' ai ', 12]
];

const cache = new Map();

app.use(express.static('public', { maxAge: '1h', etag: true }));

app.get('/healthz', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/companies', (_req, res) => {
  res.json({
    companies: COMPANIES.map(clientCompany),
    sources: SOURCES.map(({ key, label, domain }) => ({ key, label, domain })),
    timezone: NEWS_TIMEZONE
  });
});

app.get('/api/news', async (req, res) => {
  const date = normalizeDateKey(req.query.date) || dateKeyFor(new Date(), NEWS_TIMEZONE);
  const refresh = req.query.refresh === 'true';
  const cacheKey = `${date}:${NEWS_TIMEZONE}`;
  const cached = cache.get(cacheKey);

  if (!refresh && cached && Date.now() - cached.createdAt < CACHE_MS) {
    res.json({ ...cached.payload, cached: true });
    return;
  }

  try {
    const payload = await buildDigest(date);
    cache.set(cacheKey, { createdAt: Date.now(), payload });
    res.json({ ...payload, cached: false });
  } catch (error) {
    res.status(500).json({
      error: 'Unable to build news digest.',
      detail: error.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`Company news researcher listening on ${PORT}`);
});

function publicCompany(name, ticker, terms) {
  return {
    id: slugify(name),
    name,
    ticker,
    public: true,
    searchTerms: terms,
    matchTerms: unique([name, ticker, ...terms])
  };
}

function privateCompany(name, terms) {
  return {
    id: slugify(name),
    name,
    ticker: null,
    public: false,
    searchTerms: terms,
    matchTerms: unique([name, ...terms])
  };
}

function clientCompany(company) {
  return {
    id: company.id,
    name: company.name,
    ticker: company.ticker,
    public: company.public
  };
}

async function buildDigest(dateKey) {
  const warnings = [];
  const buckets = new Map(COMPANIES.map((company) => [company.id, []]));

  const [sourceFeedItems, yahooItems, googleItems] = await Promise.all([
    collectSourceFeedItems(dateKey, warnings),
    collectYahooItems(dateKey, warnings),
    collectGoogleNewsItems(dateKey, warnings)
  ]);

  for (const item of sourceFeedItems) {
    for (const company of COMPANIES) {
      if (matchesCompany(item, company)) {
        buckets.get(company.id).push({ ...item, companyId: company.id });
      }
    }
  }

  for (const item of [...yahooItems, ...googleItems]) {
    if (item.companyId && buckets.has(item.companyId)) {
      buckets.get(item.companyId).push(item);
      continue;
    }

    for (const company of COMPANIES) {
      if (matchesCompany(item, company)) {
        buckets.get(company.id).push({ ...item, companyId: company.id });
      }
    }
  }

  const companies = COMPANIES.map((company) => {
    const ranked = dedupeAndRank(buckets.get(company.id), company, dateKey);
    return {
      ...clientCompany(company),
      updates: ranked.slice(0, ARTICLES_PER_COMPANY)
    };
  });

  const updateCount = companies.reduce((total, company) => total + company.updates.length, 0);
  const sourceCount = new Set(
    companies.flatMap((company) => company.updates.map((update) => update.source.key))
  ).size;

  return {
    generatedAt: new Date().toISOString(),
    date: dateKey,
    timezone: NEWS_TIMEZONE,
    sourceList: SOURCES.map(({ key, label, domain }) => ({ key, label, domain })),
    metrics: {
      companiesTracked: COMPANIES.length,
      updatesFound: updateCount,
      companiesWithUpdates: companies.filter((company) => company.updates.length > 0).length,
      sourcesWithUpdates: sourceCount,
      articlesPerCompany: ARTICLES_PER_COMPANY
    },
    companies,
    warnings: unique(warnings).slice(0, 8)
  };
}

async function collectSourceFeedItems(dateKey, warnings) {
  const feedJobs = SOURCES.flatMap((source) =>
    (source.feeds || []).map(async (url) => {
      try {
        const xml = await fetchText(url);
        return parseFeed(xml).map((item) => normalizeItem(item, source, dateKey, 'source-feed'));
      } catch (error) {
        warnings.push(`${source.label} feed unavailable`);
        return [];
      }
    })
  );

  const settled = await Promise.all(feedJobs);
  return settled.flat().filter(Boolean);
}

async function collectYahooItems(dateKey, warnings) {
  const yahoo = SOURCES.find((source) => source.key === 'yahoo-finance');
  const companies = COMPANIES.filter((company) => company.ticker);
  const jobs = companies.map((company) => async () => {
    const url = yahoo.feed.replace('{ticker}', encodeURIComponent(company.ticker));

    try {
      const xml = await fetchText(url);
      return parseFeed(xml)
        .map((item) => normalizeItem(item, yahoo, dateKey, 'ticker-feed', company.id))
        .filter(Boolean);
    } catch (error) {
      warnings.push(`Yahoo Finance feed unavailable for ${company.ticker}`);
      return [];
    }
  });

  const settled = await runLimited(jobs, 8);
  return settled.flat();
}

async function collectGoogleNewsItems(dateKey, warnings) {
  if (process.env.ENABLE_GOOGLE_NEWS === 'false') {
    return [];
  }

  const groups = chunk(COMPANIES, 4);
  const jobs = groups.map((group) => async () => {
    const query = buildGoogleNewsQuery(group, dateKey);
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;

    try {
      const xml = await fetchText(url);
      return parseFeed(xml)
        .map((item) => normalizeGoogleItem(item, dateKey))
        .filter(Boolean);
    } catch (error) {
      warnings.push('Google News source search unavailable');
      return [];
    }
  });

  const settled = await runLimited(jobs, 4);
  return settled.flat();
}

function buildGoogleNewsQuery(group, dateKey) {
  const nextDate = addDays(dateKey, 1);
  const companyTerms = group
    .flatMap((company) => company.searchTerms.slice(0, 2))
    .map((term) => quoteSearchTerm(term))
    .join(' OR ');
  const sourceTerms = SOURCES.map((source) => `site:${source.domain}`).join(' OR ');

  return `(${companyTerms}) (${sourceTerms}) after:${dateKey} before:${nextDate}`;
}

function quoteSearchTerm(term) {
  if (term.includes(':')) {
    return `"${term}"`;
  }
  return `"${term.replaceAll('"', '')}"`;
}

async function fetchText(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        accept: 'application/rss+xml, application/xml, text/xml, */*',
        'user-agent': USER_AGENT
      }
    });

    if (!response.ok) {
      throw new Error(`${response.status} ${response.statusText}`);
    }

    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

function parseFeed(xml) {
  const parsed = xmlParser.parse(xml);
  const rssChannel = parsed?.rss?.channel;
  const atomFeed = parsed?.feed;
  const items = toArray(rssChannel?.item || atomFeed?.entry);

  return items.map((item) => ({
    title: readText(item.title),
    link: readLink(item.link),
    description: stripHtml(readText(item.description || item.summary || item.content)),
    pubDate: readText(item.pubDate || item.published || item.updated),
    sourceLabel: readText(item.source),
    sourceUrl: item.source?.['@_url'] || ''
  }));
}

function normalizeGoogleItem(item, dateKey) {
  const decodedUrl = decodeGoogleNewsUrl(item.link);
  const source = detectSource(item.sourceUrl || decodedUrl || item.link, item.sourceLabel);

  if (!source || !isOnDate(item.pubDate, dateKey)) {
    return null;
  }

  return normalizeItem(
    {
      ...item,
      title: cleanSourceSuffix(item.title, source.label),
      link: decodedUrl || item.link
    },
    source,
    dateKey,
    'google-news'
  );
}

function normalizeItem(item, source, dateKey, provider, companyId = null) {
  const title = cleanSourceSuffix(item.title || '', source.label);
  const url = normalizeUrl(item.link || '');
  const publishedAt = parsePublishedAt(item.pubDate);

  if (!title || !url || !isOnDate(publishedAt, dateKey)) {
    return null;
  }

  return {
    id: stableId(`${title}:${url}`),
    title,
    url,
    summary: summarize(item.description || title, title),
    publishedAt,
    provider,
    companyId,
    source: {
      key: source.key,
      label: source.label,
      domain: source.domain,
      weight: source.weight
    }
  };
}

function dedupeAndRank(items, company, dateKey) {
  const byKey = new Map();

  for (const item of items.filter(Boolean)) {
    if (!matchesCompany(item, company)) {
      continue;
    }

    const key = dedupeKey(item);
    const scored = {
      id: item.id,
      title: item.title,
      summary: item.summary,
      url: item.url,
      source: {
        key: item.source.key,
        label: item.source.label,
        domain: item.source.domain
      },
      publishedAt: item.publishedAt,
      importanceScore: scoreItem(item, company, dateKey)
    };
    const current = byKey.get(key);

    if (!current || scored.importanceScore > current.importanceScore) {
      byKey.set(key, scored);
    }
  }

  return [...byKey.values()]
    .sort((a, b) => b.importanceScore - a.importanceScore)
    .map(({ importanceScore, ...item }) => item);
}

function scoreItem(item, company, dateKey) {
  const haystack = ` ${item.title} ${item.summary} `.toLowerCase();
  let score = item.source.weight;

  for (const term of company.matchTerms) {
    if (term.length <= 3) {
      score += new RegExp(`\\b${escapeRegExp(term)}\\b`, 'i').test(haystack) ? 8 : 0;
    } else if (haystack.includes(term.toLowerCase())) {
      score += term === company.name ? 26 : 14;
    }
  }

  for (const [term, weight] of IMPORTANT_TERMS) {
    if (haystack.includes(term)) {
      score += weight;
    }
  }

  const ageHours = Math.max(0, (new Date(`${addDays(dateKey, 1)}T00:00:00Z`) - new Date(item.publishedAt)) / 36e5);
  score += Math.max(0, 20 - ageHours);

  if (item.provider === 'ticker-feed') {
    score += 12;
  }

  return Math.round(score);
}

function matchesCompany(item, company) {
  const haystack = ` ${item.title || ''} ${item.summary || ''} `.toLowerCase();

  return company.matchTerms.some((term) => {
    const normalized = term.toLowerCase();
    if (normalized.length <= 3 || normalized.includes('.')) {
      return new RegExp(`\\b${escapeRegExp(normalized)}\\b`, 'i').test(haystack);
    }
    return haystack.includes(normalized);
  });
}

function detectSource(url, label = '') {
  const host = hostFromUrl(url);
  const normalizedLabel = label.toLowerCase();

  return SOURCES.find((source) => {
    const domain = source.domain.replace(/^www\./, '');
    return (
      host === domain ||
      host.endsWith(`.${domain}`) ||
      normalizedLabel.includes(source.label.toLowerCase()) ||
      normalizedLabel.includes(domain)
    );
  });
}

function decodeGoogleNewsUrl(url) {
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.includes('news.google.com') || !parsed.pathname.includes('/articles/')) {
      return '';
    }

    const encoded = parsed.pathname.split('/articles/')[1]?.split('/')[0];
    if (!encoded) {
      return '';
    }

    const buffer = Buffer.from(encoded.replaceAll('-', '+').replaceAll('_', '/'), 'base64');
    const decoded = buffer.toString('latin1');
    const match = decoded.match(/https?:\/\/[^\x00-\x1F"'<>\s]+/);
    return match ? normalizeUrl(match[0]) : '';
  } catch {
    return '';
  }
}

function dedupeKey(item) {
  const host = hostFromUrl(item.url);
  const title = item.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .slice(0, 90);

  return `${host}:${title}`;
}

function normalizeUrl(url) {
  try {
    const parsed = new URL(url);
    parsed.hash = '';

    for (const param of [...parsed.searchParams.keys()]) {
      if (/^(utm_|guccounter|gaa_at|gaa_n|gaa_ts|gaa_sig|ocid|cmpid)/i.test(param)) {
        parsed.searchParams.delete(param);
      }
    }

    return parsed.toString();
  } catch {
    return url;
  }
}

function summarize(text, title) {
  const cleaned = stripHtml(text)
    .replace(/\s+/g, ' ')
    .replace(/^Read full article\.?\s*/i, '')
    .trim();

  if (!cleaned || cleaned.toLowerCase() === title.toLowerCase()) {
    return 'Headline surfaced from a tracked public news source.';
  }

  return cleaned.length > 240 ? `${cleaned.slice(0, 237).trim()}...` : cleaned;
}

function stripHtml(value) {
  return String(value || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function cleanSourceSuffix(title, sourceLabel) {
  if (!sourceLabel) {
    return title;
  }

  return title.replace(new RegExp(`\\s+-\\s+${escapeRegExp(sourceLabel)}$`, 'i'), '').trim();
}

function readText(value) {
  if (value == null) {
    return '';
  }

  if (typeof value === 'string' || typeof value === 'number') {
    return String(value).trim();
  }

  if (Array.isArray(value)) {
    return readText(value[0]);
  }

  return String(value['#text'] || value._text || '').trim();
}

function readLink(link) {
  if (!link) {
    return '';
  }

  if (typeof link === 'string') {
    return link;
  }

  if (Array.isArray(link)) {
    return readLink(link.find((entry) => entry?.['@_href']) || link[0]);
  }

  return link['@_href'] || readText(link);
}

function toArray(value) {
  if (!value) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
}

function hostFromUrl(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

function stableId(value) {
  return crypto.createHash('sha1').update(value).digest('hex').slice(0, 16);
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function chunk(values, size) {
  const chunks = [];

  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }

  return chunks;
}

async function runLimited(jobs, limit) {
  const results = [];
  const executing = new Set();

  for (const job of jobs) {
    const promise = Promise.resolve()
      .then(job)
      .then((result) => {
        results.push(result);
        executing.delete(promise);
      });

    executing.add(promise);

    if (executing.size >= limit) {
      await Promise.race(executing);
    }
  }

  await Promise.all(executing);
  return results;
}

function normalizeDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : value;
}

function dateKeyFor(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type)?.value;

  return `${get('year')}-${get('month')}-${get('day')}`;
}

function addDays(dateKey, days) {
  const date = new Date(`${dateKey}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function isOnDate(value, dateKey) {
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && dateKeyFor(date, NEWS_TIMEZONE) === dateKey;
}

function parsePublishedAt(value) {
  const parsed = new Date(value || Date.now());
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
