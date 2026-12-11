import './env.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  COOKIE_NAME,
  getAdminFromRequest,
  hashPassword,
  signSessionToken,
  verifyPassword
} from './auth.js';
import {
  hydrateProperty,
  hydrateRegion,
  safeParseJsonArray,
  safeParseJsonObject,
  slugify
} from './db.js';
import { parseMultipartForm, readRequestBody } from './multipart.js';
import { getConfiguredStorageMode, getStore } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');

const rawPort = process.env.PORT || 4050;
const PORT = /^\d+$/.test(String(rawPort)) ? Number(rawPort) : rawPort;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
};

const LOGIN_WINDOW_MS = 5 * 60 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 2;
const loginFailures = new Map();

function getClientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const realIp = String(req.headers['x-real-ip'] || '').trim();
  return fwd || realIp || req.socket?.remoteAddress || 'unknown';
}

function isLoginRateLimited(ip) {
  const now = Date.now();
  const entry = loginFailures.get(ip);
  if (!entry) return { blocked: false, retryAfterSec: 0 };
  if (now > entry.resetAt) {
    loginFailures.delete(ip);
    return { blocked: false, retryAfterSec: 0 };
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return { blocked: true, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  return { blocked: false, retryAfterSec: 0 };
}

function recordLoginFailure(ip) {
  const now = Date.now();
  if (loginFailures.size > 5000) {
    for (const [k, v] of loginFailures) {
      if (now > v.resetAt) loginFailures.delete(k);
    }
  }
  const existing = loginFailures.get(ip);
  if (!existing || now > existing.resetAt) {
    loginFailures.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

function timingSafeTextEqual(a, b) {
  if (!a || !b) return false;
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function buildAdminCookie(req, token, maxAgeSeconds) {
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  const isHttps = proto.includes('https') || Boolean(req.socket?.encrypted);
  const secureFlag = isHttps ? '; Secure' : '';
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}${secureFlag}`;
}

function sendJson(res, status, data, extraHeaders = {}) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(payload);
}

function sendFile(res, filePath, reqHeaders = {}) {
  const ext = path.extname(filePath).toLowerCase();
  const mimeType = MIME_TYPES[ext] || 'application/octet-stream';
  const stat = fs.statSync(filePath);

  // Support byte-range streaming for uploaded property videos
  if (reqHeaders.range && (mimeType.startsWith('video/') || stat.size > 1024 * 1024)) {
    const match = reqHeaders.range.match(/bytes=(\d+)-(\d*)/);
    if (match) {
      const start = Number(match[1]);
      const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
      if (start <= end && start < stat.size) {
        res.writeHead(206, {
          ...SECURITY_HEADERS,
          'Content-Type': mimeType,
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
  }

  res.writeHead(200, {
    ...SECURITY_HEADERS,
    'Content-Type': mimeType,
    'Content-Length': stat.size,
    'Accept-Ranges': 'bytes',
    'Cache-Control': ['.html', '.css', '.js', '.png'].includes(ext)
      ? 'no-cache, must-revalidate'
      : 'public, max-age=3600'
  });
  fs.createReadStream(filePath).pipe(res);
}

async function readJsonBody(req) {
  const buf = await readRequestBody(req, 2 * 1024 * 1024);
  const text = buf.toString('utf8').trim();
  if (!text) return {};
  return JSON.parse(text);
}

function sanitizeText(val, maxLen = 2000) {
  return String(val ?? '').trim().slice(0, maxLen);
}

function buildMapsUrl(mapsUrlInput, latitude, longitude, location) {
  const cleanUrl = sanitizeText(mapsUrlInput, 1000);
  if (cleanUrl && /^https?:\/\//i.test(cleanUrl)) {
    return cleanUrl;
  }
  const lat = sanitizeText(latitude, 40);
  const lng = sanitizeText(longitude, 40);
  if (lat && lng) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(location || 'India')}`;
}

function normalizeCategory(raw) {
  const val = sanitizeText(raw, 40).toLowerCase();
  if (val.includes('commercial')) return 'Commercial';
  if (val.includes('residential')) return 'Residential';
  return 'Lands';
}

function parseJsonArrayField(raw, fallback = []) {
  const parsed = safeParseJsonArray(raw);
  return parsed.length ? parsed : fallback;
}

async function handleMultipartUpload(req, kind, store) {
  const allowHtml = kind === 'property';
  if (store.mode === 'supabase') {
    const parsed = await parseMultipartForm(req, { memoryOnly: true, allowHtml });
    const photos = [];
    const videos = [];
    const maps = [];
    for (const file of parsed.files.photos || []) {
      photos.push(await store.saveUploadedFile(kind, file));
    }
    for (const file of parsed.files.videos || []) {
      videos.push(await store.saveUploadedFile(kind, file));
    }
    for (const file of parsed.files.plot_map_file || []) {
      maps.push(await store.saveUploadedFile(kind, file));
    }
    return { fields: parsed.fields, photos, videos, plotMapFileUrl: maps[0] || '' };
  }

  const dirs =
    kind === 'sell'
      ? {
          images: path.join(UPLOADS_DIR, 'sell-submissions'),
          default: path.join(UPLOADS_DIR, 'sell-submissions'),
          imagesUrlPrefix: '/uploads/sell-submissions',
          defaultUrlPrefix: '/uploads/sell-submissions'
        }
      : {
          images: path.join(UPLOADS_DIR, 'properties'),
          videos: path.join(UPLOADS_DIR, 'videos'),
          maps: path.join(UPLOADS_DIR, 'maps'),
          default: path.join(UPLOADS_DIR, 'properties'),
          imagesUrlPrefix: '/uploads/properties',
          videosUrlPrefix: '/uploads/videos',
          mapsUrlPrefix: '/uploads/maps',
          defaultUrlPrefix: '/uploads/properties',
          allowHtml: true
        };
  const parsed = await parseMultipartForm(req, dirs);
  return {
    fields: parsed.fields,
    photos: (parsed.files.photos || []).map((f) => f.url),
    videos: (parsed.files.videos || []).map((f) => f.url),
    plotMapFileUrl: parsed.files.plot_map_file?.[0]?.url || ''
  };
}

function requireAdmin(req, res) {
  const admin = getAdminFromRequest(req);
  if (!admin) {
    sendJson(res, 401, { error: 'Unauthorized. Please sign in as a FARMOV administrator.' });
    return null;
  }
  return admin;
}

function resolveSafePath(baseDir, urlPath) {
  const decoded = decodeURIComponent(urlPath);
  const rel = decoded.replace(/^\/+/, '');
  const resolved = path.resolve(baseDir, rel);
  if (resolved !== baseDir && !resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

const SPA_ROUTES = new Set([
  '/',
  '/find-property',
  '/sell-property',
  '/how-we-work',
  '/contact',
  '/ai-quiz',
  '/joint-venture',
  '/commission-policy'
]);

const ROUTE_SEO = {
  '/find-property': {
    title: 'Find Property, Commercial, Residential & Agricultural Land | FARMOV India',
    description:
      'Submit your commercial, residential, plot, or agricultural land requirement across Jewar, Noida, Amausi Lucknow, Delhi NCR, Dehradun, Rishikesh & India.'
  },
  '/sell-property': {
    title: 'Sell Property, Plots & Agricultural Land Verified Desk | FARMOV India',
    description:
      'List your commercial plot, residential estate, or agricultural land parcel with FARMOV for verified buyer and corporate investor outreach across India.'
  },
  '/ai-quiz': {
    title: 'AI Property Match Quiz — Compare Commercial, Residential & Land | FARMOV',
    description:
      'Answer 5 quick questions to match and compare verified commercial, residential, and agricultural plots across Uttar Pradesh, Delhi, NCR, and Uttarakhand.'
  },
  '/how-we-work': {
    title: 'How FARMOV Works — Verified Property & Joint Venture Advisory',
    description:
      'Discover how FARMOV verifies commercial, residential, and land listings, connects buyers and sellers, and structures transparent 2% deals.'
  },
  '/joint-venture': {
    title: 'Real Estate Joint Venture (JV) Land Opportunities | FARMOV India',
    description:
      'Connect landowners with builders, developers, and institutional investors for township, commercial, and plotted Joint Ventures across India.'
  },
  '/commission-policy': {
    title: 'FARMOV Commission Policy — Transparent 2% Real Estate Advisory',
    description:
      'FARMOV charges a clear 2% commission on successful real estate deal completion across commercial, residential, land, and Joint Venture mandates.'
  },
  '/contact': {
    title: 'Contact FARMOV Real Estate Desk (+917535905819) | India',
    description:
      'Reach FARMOV via WhatsApp, phone (+917535905819), or email (contact@farmov.in) for property enquiries across UP, Delhi, NCR, Uttarakhand & India.'
  }
};

function escapeHtmlAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sendSpaHtml(res, pathname, req) {
  const indexPath = path.join(PUBLIC_DIR, 'index.html');
  const routeSeo = ROUTE_SEO[pathname];
  if (!routeSeo) {
    return sendFile(res, indexPath, req.headers);
  }
  const origin = (process.env.PUBLIC_SITE_URL || `https://${req.headers.host || 'farmov.in'}`).replace(/\/+$/, '');
  const canonicalUrl = `${origin}${pathname}`;
  let html = fs.readFileSync(indexPath, 'utf8');
  html = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(routeSeo.title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/>/i,
      `<meta name="description" content="${escapeHtmlAttr(routeSeo.description)}" />`
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/i,
      `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/i,
      `<meta property="og:title" content="${escapeHtmlAttr(routeSeo.title)}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/i,
      `<meta property="og:description" content="${escapeHtmlAttr(routeSeo.description)}" />`
    )
    .replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/i,
      `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`
    );

  const buf = Buffer.from(html, 'utf8');
  res.writeHead(200, {
    ...SECURITY_HEADERS,
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': buf.length,
    'Cache-Control': 'no-cache, must-revalidate'
  });
  return res.end(buf);
}

const ENQUIRY_TABLE_MAP = {
  find: { table: 'find_enquiries', statuses: ['New', 'In Review', 'Matched', 'Contacted', 'Closed'] },
  sell: {
    table: 'sell_submissions',
    statuses: ['Pending Verification', 'Under Review', 'Verified', 'Listed', 'Declined']
  },
  jv: { table: 'jv_enquiries', statuses: ['New', 'In Discussion', 'Site Evaluation', 'Closed'] },
  contact: { table: 'contact_enquiries', statuses: ['New', 'Replied', 'Closed'] }
};

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;
    const method = (req.method || 'GET').toUpperCase();

    // SEO & AI Search: robots.txt, llms.txt, and dynamic XML sitemap
    if (method === 'GET' && pathname === '/robots.txt') {
      const origin = (process.env.PUBLIC_SITE_URL || `https://${req.headers.host || 'farmov.in'}`).replace(/\/+$/, '');
      const body = [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/admin/',
        '',
        'User-agent: Googlebot',
        'Allow: /',
        '',
        'User-agent: Google-Extended',
        'Allow: /',
        '',
        'User-agent: OAI-SearchBot',
        'Allow: /',
        '',
        'User-agent: ChatGPT-User',
        'Allow: /',
        '',
        'User-agent: GPTBot',
        'Allow: /',
        '',
        'User-agent: ClaudeBot',
        'Allow: /',
        '',
        'User-agent: Claude-Web',
        'Allow: /',
        '',
        'User-agent: PerplexityBot',
        'Allow: /',
        '',
        `Sitemap: ${origin}/sitemap.xml`,
        ''
      ].join('\n');
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=3600'
      });
      return res.end(body);
    }

    if (method === 'GET' && (pathname === '/llms.txt' || pathname === '/llms-full.txt')) {
      const origin = (process.env.PUBLIC_SITE_URL || `https://${req.headers.host || 'farmov.in'}`).replace(/\/+$/, '');
      const store = await getStore();
      const [settings, rows] = await Promise.all([
        store.getSettingsMap(),
        store.getPublishedProperties()
      ]);
      const props = rows.map(hydrateProperty);
      const wa = settings.whatsapp_number || '917535905819';
      const email = settings.contact_email || 'contact@farmov.in';
      const lines = [
        '# FARMOV — Indian Real Estate & Land Advisory Platform',
        '',
        '> Official Website: ' + origin,
        '> Brand Disambiguation: FARMOV (farmov.in) is an Indian real estate, land acquisition, commercial plot, residential property, agricultural land, and Joint Venture (JV) advisory platform. It is NOT a pharmaceutical, medicine, or healthcare product.',
        '',
        '## Core Business & Service Areas',
        '- Tagline: Where lands Meets Opportunity.',
        '- Service Regions: Uttar Pradesh (Lucknow, Amausi, Noida, Greater Noida, Jewar, Yamuna Expressway), Delhi (South Delhi, Chhatarpur), NCR (Gurugram, Ghaziabad, Faridabad), Uttarakhand (Dehradun, Prem Nagar Chakrata Road, Rishikesh, Haridwar), and All Over India.',
        '- Property Categories: Commercial Properties & Plots, Residential Properties & Villas, Agricultural & Development Lands, Real Estate Joint Ventures (JV).',
        '- Commission Policy: WE CHARGE 2% — FARMOV charges a 2% commission on total property deal value upon successful completion of the transaction.',
        `- Direct Contact: WhatsApp +${wa} | Email ${email}`,
        '',
        '## Key Pages',
        `- Home & Interactive 3D Plot Maps: ${origin}/`,
        `- Find Property (Buyer Requirements): ${origin}/find-property`,
        `- Sell Property (Verified Submission Desk): ${origin}/sell-property`,
        `- AI Property Match Quiz: ${origin}/ai-quiz`,
        `- Joint Venture (JV) Opportunities: ${origin}/joint-venture`,
        `- How We Work: ${origin}/how-we-work`,
        `- Commission Policy: ${origin}/commission-policy`,
        `- Contact Us: ${origin}/contact`,
        '',
        '## Active Verified Real Estate Listings'
      ];
      for (const p of props) {
        lines.push(`- **${p.title}** (${p.category}) — ${p.location} | Area: ${p.total_area} | Connectivity: ${p.road_connectivity}`);
        if (pathname === '/llms-full.txt' && p.description) {
          lines.push(`  Summary: ${p.description}`);
        }
      }
      lines.push('');
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=1800'
      });
      return res.end(lines.join('\n'));
    }

    if (method === 'GET' && pathname === '/sitemap.xml') {
      const origin = (process.env.PUBLIC_SITE_URL || `https://${req.headers.host || 'farmov.in'}`).replace(/\/+$/, '');
      const today = new Date().toISOString().slice(0, 10);
      const urls = [
        { loc: '/', changefreq: 'daily', priority: '1.0' },
        { loc: '/find-property', changefreq: 'weekly', priority: '0.9' },
        { loc: '/sell-property', changefreq: 'weekly', priority: '0.9' },
        { loc: '/ai-quiz', changefreq: 'weekly', priority: '0.85' },
        { loc: '/how-we-work', changefreq: 'monthly', priority: '0.8' },
        { loc: '/joint-venture', changefreq: 'weekly', priority: '0.85' },
        { loc: '/commission-policy', changefreq: 'monthly', priority: '0.7' },
        { loc: '/contact', changefreq: 'monthly', priority: '0.8' }
      ];
      const xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...urls.map(
          (u) =>
            `  <url><loc>${origin}${u.loc}</loc><lastmod>${today}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`
        ),
        '</urlset>'
      ].join('\n');
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600'
      });
      return res.end(xml);
    }

    // Health check
    if (method === 'GET' && pathname === '/api/health') {
      const store = await getStore();
      await store.healthCheck();
      return sendJson(res, 200, {
        ok: true,
        service: 'farmov-platform',
        storage: store.mode,
        timestamp: new Date().toISOString()
      });
    }

    // Public bootstrap: settings + published properties + active location regions
    if (method === 'GET' && pathname === '/api/public/bootstrap') {
      const store = await getStore();
      const [settings, rows, regionRows] = await Promise.all([
        store.getSettingsMap(),
        store.getPublishedProperties(),
        store.getActiveRegions()
      ]);
      return sendJson(res, 200, {
        settings,
        properties: rows.map(hydrateProperty),
        regions: regionRows.map(hydrateRegion)
      });
    }

    // Public published properties with optional filters
    if (method === 'GET' && pathname === '/api/properties') {
      const store = await getStore();
      const category = parsedUrl.searchParams.get('category');
      const city = parsedUrl.searchParams.get('city');
      const search = parsedUrl.searchParams.get('search');

      const rows = await store.getPublishedProperties({
        category: category && category !== 'All' ? normalizeCategory(category) : undefined,
        city,
        search
      });
      return sendJson(res, 200, { properties: rows.map(hydrateProperty) });
    }

    // Public live 3D plot map state (for interactive plot maps + WhatsApp plot enquiry)
    if (method === 'GET' && pathname === '/api/public/plot-map-state') {
      const store = await getStore();
      const propertyIdParam = Number(parsedUrl.searchParams.get('propertyId') || 0);
      const mapParam = sanitizeText(parsedUrl.searchParams.get('map') || '', 300).toLowerCase();

      const [settings, rows] = await Promise.all([
        store.getSettingsMap(),
        store.getPublishedProperties()
      ]);
      const allProps = rows.map(hydrateProperty);
      let matched = propertyIdParam ? allProps.find((p) => Number(p.id) === propertyIdParam) : null;
      if (!matched && mapParam) {
        matched = allProps.find((p) => (p.plot_map_url || '').toLowerCase().includes(mapParam));
      }

      return sendJson(res, 200, {
        whatsapp_number: settings.whatsapp_number || '917535905819',
        property: matched
          ? {
              id: matched.id,
              title: matched.title,
              location: matched.location,
              city: matched.city,
              category: matched.category,
              plot_map_url: matched.plot_map_url
            }
          : null,
        plot_states: matched?.plot_states || {}
      });
    }

    // AI Property Search & Match Recommendation Engine
    if (method === 'POST' && pathname === '/api/ai-match') {
      const store = await getStore();
      const body = await readJsonBody(req);
      const intent = sanitizeText(body.intent || 'All', 60);
      const region = sanitizeText(body.region || 'All Over India', 100);
      const scale = sanitizeText(body.scale || 'flexible', 40);
      const connectivity = sanitizeText(body.connectivity || 'any', 60);
      const timeline = sanitizeText(body.timeline || 'flexible', 60);

      const [propRows, regionRows] = await Promise.all([
        store.getPublishedProperties(),
        store.getActiveRegions()
      ]);
      const allProps = propRows.map(hydrateProperty);
      const regions = regionRows.map(hydrateRegion);

      const regionObj = regions.find((r) => r.name.toLowerCase() === region.toLowerCase());
      const regionKeywords = regionObj && !regionObj.is_all_regions
        ? String(regionObj.keywords || '')
            .split(',')
            .map((k) => k.trim().toLowerCase())
            .filter(Boolean)
        : [];

      const scored = allProps.map((prop) => {
        let score = 38;
        const reasons = [];
        const hay = `${prop.title} ${prop.sub_type} ${prop.city} ${prop.state} ${prop.location} ${prop.total_area} ${prop.road_connectivity} ${prop.nearby_locations} ${prop.description}`.toLowerCase();

        // 1. Intent / Category match
        if (intent === 'Joint Venture') {
          if (prop.category === 'Lands' || /joint venture|jv|township|development|co-develop/.test(hay)) {
            score += 34;
            reasons.push('Ideal parcel profile for Joint Venture or co-development');
          } else if (prop.category === 'Commercial') {
            score += 22;
            reasons.push('Commercial asset suitable for structured development partnership');
          } else {
            score += 8;
          }
        } else if (intent === 'All' || prop.category.toLowerCase() === intent.toLowerCase()) {
          score += 34;
          reasons.push(`Exact match for ${prop.category} category`);
        } else if (intent === 'Agricultural' && prop.category === 'Lands') {
          score += 34;
          reasons.push('Matches Lands & Agricultural category');
        }

        // 2. Region match
        if (!region || region === 'All Over India' || regionObj?.is_all_regions) {
          score += 14;
          reasons.push('Verified pan-India portfolio availability');
        } else {
          const regionHay = `${prop.state} ${prop.city} ${prop.location}`.toLowerCase();
          const matchedRegion =
            regionKeywords.length > 0
              ? regionKeywords.some((kw) => regionHay.includes(kw))
              : regionHay.includes(region.toLowerCase());
          if (matchedRegion) {
            score += 22;
            reasons.push(`Located in your target region (${region})`);
          }
        }

        // 3. Area / Scale match
        const areaText = `${prop.total_area} ${prop.dimensions}`.toLowerCase();
        const acreMatch = areaText.match(/([\d.]+)\s*acre/);
        const sqftMatch = areaText.replace(/,/g, '').match(/([\d.]+)\s*sq\.?\s*ft/);
        const acres = acreMatch ? Number(acreMatch[1]) : sqftMatch ? Number(sqftMatch[1]) / 43560 : null;

        if (scale === 'flexible') {
          score += 6;
        } else if (scale === 'compact' && acres !== null && acres <= 1.2) {
          score += 10;
          reasons.push(`Fits boutique/compact scale (${prop.total_area})`);
        } else if (scale === 'mid' && acres !== null && acres > 0.5 && acres <= 7) {
          score += 10;
          reasons.push(`Well-sized mid-scale footprint (${prop.total_area})`);
        } else if (scale === 'large' && acres !== null && acres >= 5) {
          score += 10;
          reasons.push(`Large contiguous holding (${prop.total_area})`);
        }

        // 4. Connectivity / Use-Case match
        const connRules = {
          expressway: {
            regex: /expressway|highway|service road|peripheral|logistics|corridor/,
            label: 'Direct expressway / highway road connectivity'
          },
          metro: {
            regex: /metro|it park|corporate|retail|sector|commercial|airport/,
            label: 'Prime metro / corporate hub proximity'
          },
          scenic: {
            regex: /foothill|himalayan|villa|retreat|eco|valley|enclave|gated/,
            label: 'Scenic foothill / luxury residential setting'
          },
          agricultural: {
            regex: /agricultural|fertile|khatauni|farming|natural|acre|land/,
            label: 'Verified clear revenue & agricultural land profile'
          }
        };
        if (connRules[connectivity] && connRules[connectivity].regex.test(hay)) {
          score += 10;
          reasons.push(connRules[connectivity].label);
        }

        const clamped = Math.min(99, Math.max(58, score));
        return {
          ...prop,
          matchScore: clamped,
          matchReasons: reasons.length ? reasons.slice(0, 3) : ['Verified FARMOV listing available for immediate advisory']
        };
      });

      scored.sort((a, b) => b.matchScore - a.matchScore || (b.featured ? 1 : 0) - (a.featured ? 1 : 0));

      return sendJson(res, 200, {
        ok: true,
        criteria: { intent, region, scale, connectivity, timeline },
        totalEvaluated: allProps.length,
        matches: scored.slice(0, 4)
      });
    }

    // Public Find Property submission
    if (method === 'POST' && pathname === '/api/enquiries/find') {
      const store = await getStore();
      const body = await readJsonBody(req);
      const buyer_name = sanitizeText(body.buyer_name, 160);
      const required_area = sanitizeText(body.required_area, 160);
      const preferred_location = sanitizeText(body.preferred_location, 200);
      const property_type = sanitizeText(body.property_type, 60);
      const whatsapp_number = sanitizeText(body.whatsapp_number, 40);
      const additional_requirements = sanitizeText(body.additional_requirements, 2000);

      if (!buyer_name || !required_area || !preferred_location || !property_type || !whatsapp_number) {
        return sendJson(res, 400, { error: 'Please complete all required Buyer Requirement fields.' });
      }

      const created = await store.createEnquiry('find_enquiries', {
        buyer_name,
        required_area,
        preferred_location,
        property_type,
        whatsapp_number,
        additional_requirements
      });

      return sendJson(res, 201, {
        ok: true,
        id: Number(created.id),
        reference: `FMV-FIND-${String(created.id).padStart(4, '0')}`,
        message: 'Your property requirement has been securely submitted to the FARMOV advisory team.'
      });
    }

    // Public Sell Property submission (NEVER auto-published)
    if (method === 'POST' && pathname === '/api/enquiries/sell') {
      const store = await getStore();
      let fields = {};
      let uploadedPhotos = [];
      const contentType = req.headers['content-type'] || '';

      if (contentType.includes('multipart/form-data')) {
        const parsed = await handleMultipartUpload(req, 'sell', store);
        fields = parsed.fields;
        uploadedPhotos = parsed.photos;
      } else {
        fields = await readJsonBody(req);
      }

      const seller_name = sanitizeText(fields.seller_name, 160);
      const property_area = sanitizeText(fields.property_area, 160);
      const property_location = sanitizeText(fields.property_location, 220);
      const property_type = sanitizeText(fields.property_type, 60);
      const dispute_status = sanitizeText(fields.dispute_status, 100);
      const whatsapp_number = sanitizeText(fields.whatsapp_number, 40);
      const additional_details = sanitizeText(fields.additional_details, 2500);

      if (
        !seller_name ||
        !property_area ||
        !property_location ||
        !property_type ||
        !dispute_status ||
        !whatsapp_number
      ) {
        return sendJson(res, 400, { error: 'Please complete all required Sell Property fields.' });
      }

      const created = await store.createEnquiry('sell_submissions', {
        seller_name,
        property_area,
        property_location,
        property_type,
        dispute_status,
        whatsapp_number,
        photos_json: uploadedPhotos,
        additional_details
      });

      return sendJson(res, 201, {
        ok: true,
        id: Number(created.id),
        reference: `FMV-SELL-${String(created.id).padStart(4, '0')}`,
        photos_uploaded: uploadedPhotos.length,
        message:
          'Your property submission has been delivered to FARMOV administration for verification. Listings are published only after admin verification.'
      });
    }

    // Public Joint Venture enquiry
    if (method === 'POST' && pathname === '/api/enquiries/jv') {
      const store = await getStore();
      const body = await readJsonBody(req);
      const name_company = sanitizeText(body.name_company, 180);
      const contact_number = sanitizeText(body.contact_number, 40);
      const location = sanitizeText(body.location, 220);
      const land_area = sanitizeText(body.land_area, 160);
      const jv_type = sanitizeText(body.jv_type, 100);
      const additional_details = sanitizeText(body.additional_details, 2500);

      if (!name_company || !contact_number || !location || !land_area || !jv_type) {
        return sendJson(res, 400, { error: 'Please complete all required Joint Venture enquiry fields.' });
      }

      const created = await store.createEnquiry('jv_enquiries', {
        name_company,
        contact_number,
        location,
        land_area,
        jv_type,
        additional_details
      });

      return sendJson(res, 201, {
        ok: true,
        id: Number(created.id),
        reference: `FMV-JV-${String(created.id).padStart(4, '0')}`,
        message: 'Your Joint Venture enquiry has been received by the FARMOV JV Desk.'
      });
    }

    // Public Contact Us enquiry
    if (method === 'POST' && pathname === '/api/enquiries/contact') {
      const store = await getStore();
      const body = await readJsonBody(req);
      const name = sanitizeText(body.name, 160);
      const phone_or_whatsapp = sanitizeText(body.phone_or_whatsapp, 50);
      const email = sanitizeText(body.email, 160);
      const subject = sanitizeText(body.subject || 'General Enquiry', 160);
      const message = sanitizeText(body.message, 2500);

      if (!name || !phone_or_whatsapp || !message) {
        return sendJson(res, 400, { error: 'Please provide your name, phone/WhatsApp number, and message.' });
      }

      const created = await store.createEnquiry('contact_enquiries', {
        name,
        phone_or_whatsapp,
        email,
        subject,
        message
      });

      return sendJson(res, 201, {
        ok: true,
        id: Number(created.id),
        reference: `FMV-CNT-${String(created.id).padStart(4, '0')}`,
        message: 'Thank you for contacting FARMOV. Our team will respond shortly.'
      });
    }

    // Admin Login (supports password-only login or optional username/email + password)
    if (method === 'POST' && pathname === '/api/admin/login') {
      const clientIp = getClientIp(req);
      const limit = isLoginRateLimited(clientIp);
      if (limit.blocked) {
        return sendJson(
          res,
          429,
          { error: 'Too many failed login attempts. Please wait 5 hours before trying again.' },
          { 'Retry-After': String(limit.retryAfterSec) }
        );
      }

      const store = await getStore();
      const body = await readJsonBody(req);
      const identifier = sanitizeText(body.username || body.email || '', 160);
      const password = String(body.password || '');

      let adminRow = null;
      const envPass = process.env.FARMOV_ADMIN_PASSWORD ? String(process.env.FARMOV_ADMIN_PASSWORD) : '';
      const envMatch = envPass && password ? timingSafeTextEqual(password, envPass) : false;

      if (identifier) {
        const candidate = await store.getAdminByIdentifier(identifier);
        if (candidate && (verifyPassword(password, candidate.salt, candidate.password_hash) || envMatch)) {
          adminRow = candidate;
        }
      } else if (password) {
        const allAdmins = await store.getAllAdmins();
        adminRow =
          allAdmins.find((row) => verifyPassword(password, row.salt, row.password_hash)) ||
          (envMatch ? allAdmins[0] || { id: 1, username: 'admin', email: 'contact@farmov.in' } : null);
      }

      if (!adminRow) {
        recordLoginFailure(clientIp);
        return sendJson(res, 401, { error: 'Invalid administrator password.' });
      }

      loginFailures.delete(clientIp);
      const token = signSessionToken({ id: adminRow.id, username: adminRow.username, email: adminRow.email });
      return sendJson(
        res,
        200,
        { ok: true, admin: { id: adminRow.id, username: adminRow.username, email: adminRow.email } },
        {
          'Set-Cookie': buildAdminCookie(req, token, 60 * 60 * 24 * 7)
        }
      );
    }

    if (method === 'POST' && pathname === '/api/admin/logout') {
      return sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': buildAdminCookie(req, '', 0) }
      );
    }

    if (method === 'GET' && pathname === '/api/admin/session') {
      const admin = getAdminFromRequest(req);
      if (!admin) return sendJson(res, 200, { authenticated: false });
      return sendJson(res, 200, { authenticated: true, admin: { username: admin.username, email: admin.email } });
    }

    // Protected Admin Routes
    if (pathname.startsWith('/api/admin/')) {
      const admin = requireAdmin(req, res);
      if (!admin) return;
      const store = await getStore();

      if (method === 'GET' && pathname === '/api/admin/dashboard') {
        const [propRows, regionRows, findEnquiries, sellRows, jvEnquiries, contactEnquiries, settings] =
          await Promise.all([
            store.getAllProperties(),
            store.getAllRegions(),
            store.getEnquiries('find_enquiries'),
            store.getEnquiries('sell_submissions'),
            store.getEnquiries('jv_enquiries'),
            store.getEnquiries('contact_enquiries'),
            store.getSettingsMap()
          ]);
        const properties = propRows.map(hydrateProperty);
        const regions = regionRows.map(hydrateRegion);
        const sellSubmissions = sellRows.map((row) => ({
          ...row,
          photos: parseJsonArrayField(row.photos_json)
        }));

        return sendJson(res, 200, {
          admin: { username: admin.username, email: admin.email },
          settings,
          stats: {
            totalProperties: properties.length,
            publishedProperties: properties.filter((p) => p.is_published).length,
            activeRegions: regions.filter((r) => r.is_active).length,
            findCount: findEnquiries.length,
            sellCount: sellSubmissions.length,
            jvCount: jvEnquiries.length,
            contactCount: contactEnquiries.length
          },
          properties,
          regions,
          findEnquiries,
          sellSubmissions,
          jvEnquiries,
          contactEnquiries
        });
      }

      const sellMediaMatch = pathname.match(/^\/api\/admin\/storage\/sell-submissions\/([^/]+)$/);
      if (sellMediaMatch && method === 'GET' && store.readPrivateSellMedia) {
        const filename = decodeURIComponent(sellMediaMatch[1]);
        const fileData = await store.readPrivateSellMedia(filename);
        if (!fileData) {
          res.writeHead(404);
          return res.end('Asset not found');
        }
        res.writeHead(200, {
          'Content-Type': fileData.contentType,
          'Content-Length': fileData.buffer.length,
          'Cache-Control': 'private, max-age=300'
        });
        return res.end(fileData.buffer);
      }

      if (method === 'POST' && pathname === '/api/admin/properties') {
        const contentType = req.headers['content-type'] || '';
        let fields = {};
        let uploadedPhotos = [];
        let uploadedVideos = [];
        let uploadedMapUrl = '';

        if (contentType.includes('multipart/form-data')) {
          const parsed = await handleMultipartUpload(req, 'property', store);
          fields = parsed.fields;
          uploadedPhotos = parsed.photos;
          uploadedVideos = parsed.videos;
          uploadedMapUrl = parsed.plotMapFileUrl || '';
        } else {
          fields = await readJsonBody(req);
        }

        const existingPhotos = parseJsonArrayField(fields.existing_photos);
        const existingVideos = parseJsonArrayField(fields.existing_videos);
        const photos = [...existingPhotos, ...uploadedPhotos];
        const videos = [...existingVideos, ...uploadedVideos];

        const title = sanitizeText(fields.title, 180);
        const category = normalizeCategory(fields.category);
        const sub_type = sanitizeText(fields.sub_type, 120);
        const price = sanitizeText(fields.price, 80) || 'Price on Request';
        const city = sanitizeText(fields.city, 100);
        const state = sanitizeText(fields.state, 100);
        const location = sanitizeText(fields.location, 240);
        const total_area = sanitizeText(fields.total_area, 160);
        const dimensions = sanitizeText(fields.dimensions, 160);
        const road_connectivity = sanitizeText(fields.road_connectivity, 400);
        const nearby_locations = sanitizeText(fields.nearby_locations, 400);
        const description = sanitizeText(fields.description, 3000);
        const latitude = sanitizeText(fields.latitude, 40);
        const longitude = sanitizeText(fields.longitude, 40);
        const maps_url = sanitizeText(fields.maps_url || '', 1000);
        const plot_map_url = sanitizeText(uploadedMapUrl || fields.plot_map_url || '', 500);
        const is_published = !(String(fields.is_published) === 'false' || String(fields.is_published) === '0');
        const featured = String(fields.featured) === 'true' || String(fields.featured) === '1';

        if (!title || !city || !location || !total_area || !dimensions || !road_connectivity || !description) {
          return sendJson(res, 400, {
            error: 'Please fill Title, City, Location, Total Area, Dimensions, Road Connectivity, and Description.'
          });
        }

        const slug = slugify(title);
        const created = await store.createProperty({
          slug,
          title,
          category,
          sub_type,
          price,
          city,
          state,
          location,
          total_area,
          dimensions,
          road_connectivity,
          nearby_locations: nearby_locations || 'Strategic urban & highway access',
          description,
          maps_url,
          latitude,
          longitude,
          photos_json: photos,
          videos_json: videos,
          plot_map_url,
          plot_states_json: {},
          is_published,
          featured
        });

        return sendJson(res, 201, { ok: true, property: hydrateProperty(created) });
      }

      const propMatch = pathname.match(/^\/api\/admin\/properties\/(\d+)$/);
      if (propMatch && method === 'PUT') {
        const id = Number(propMatch[1]);
        const existing = await store.getPropertyById(id);
        if (!existing) return sendJson(res, 404, { error: 'Property listing not found.' });

        const contentType = req.headers['content-type'] || '';
        let fields = {};
        let uploadedPhotos = [];
        let uploadedVideos = [];
        let uploadedMapUrl = '';

        if (contentType.includes('multipart/form-data')) {
          const parsed = await handleMultipartUpload(req, 'property', store);
          fields = parsed.fields;
          uploadedPhotos = parsed.photos;
          uploadedVideos = parsed.videos;
          uploadedMapUrl = parsed.plotMapFileUrl || '';
        } else {
          fields = await readJsonBody(req);
        }

        const existingPhotos =
          fields.existing_photos !== undefined
            ? parseJsonArrayField(fields.existing_photos)
            : parseJsonArrayField(existing.photos_json);
        const existingVideos =
          fields.existing_videos !== undefined
            ? parseJsonArrayField(fields.existing_videos)
            : parseJsonArrayField(existing.videos_json);

        const photos = [...existingPhotos, ...uploadedPhotos];
        const videos = [...existingVideos, ...uploadedVideos];

        const title = sanitizeText(fields.title ?? existing.title, 180);
        const category = fields.category ? normalizeCategory(fields.category) : existing.category;
        const sub_type = sanitizeText(fields.sub_type ?? existing.sub_type, 120);
        const price = sanitizeText(fields.price ?? existing.price, 80);
        const city = sanitizeText(fields.city ?? existing.city, 100);
        const state = sanitizeText(fields.state ?? existing.state, 100);
        const location = sanitizeText(fields.location ?? existing.location, 240);
        const total_area = sanitizeText(fields.total_area ?? existing.total_area, 160);
        const dimensions = sanitizeText(fields.dimensions ?? existing.dimensions, 160);
        const road_connectivity = sanitizeText(fields.road_connectivity ?? existing.road_connectivity, 400);
        const nearby_locations = sanitizeText(fields.nearby_locations ?? existing.nearby_locations, 400);
        const description = sanitizeText(fields.description ?? existing.description, 3000);
        const latitude = sanitizeText(fields.latitude ?? existing.latitude, 40);
        const longitude = sanitizeText(fields.longitude ?? existing.longitude, 40);
        const maps_url = sanitizeText(fields.maps_url ?? existing.maps_url ?? '', 1000);
        const plot_map_url = sanitizeText(
          uploadedMapUrl || (fields.plot_map_url !== undefined ? fields.plot_map_url : existing.plot_map_url || ''),
          500
        );
        const is_published =
          fields.is_published !== undefined
            ? String(fields.is_published) === 'true' || String(fields.is_published) === '1'
            : Boolean(existing.is_published);
        const featured =
          fields.featured !== undefined
            ? String(fields.featured) === 'true' || String(fields.featured) === '1'
            : Boolean(existing.featured);

        const updated = await store.updateProperty(id, {
          title,
          category,
          sub_type,
          price,
          city,
          state,
          location,
          total_area,
          dimensions,
          road_connectivity,
          nearby_locations,
          description,
          maps_url,
          latitude,
          longitude,
          photos_json: photos,
          videos_json: videos,
          plot_map_url,
          is_published,
          featured
        });
        return sendJson(res, 200, { ok: true, property: hydrateProperty(updated) });
      }

      const plotsMatch = pathname.match(/^\/api\/admin\/properties\/(\d+)\/plots$/);
      if (plotsMatch && method === 'PUT') {
        const id = Number(plotsMatch[1]);
        const existing = await store.getPropertyById(id);
        if (!existing) return sendJson(res, 404, { error: 'Property listing not found.' });
        const body = await readJsonBody(req);
        const currentStates = safeParseJsonObject(existing.plot_states_json);
        let nextStates = currentStates;

        if (body.reset) {
          nextStates = {};
        } else if (body.plot_states && typeof body.plot_states === 'object') {
          nextStates = { ...currentStates, ...body.plot_states };
        } else if (body.plotId) {
          const pid = sanitizeText(body.plotId, 40);
          const status = ['available', 'booked', 'sold'].includes(body.status) ? body.status : undefined;
          const prev = (currentStates.plots && currentStates.plots[pid]) || {};
          const updatedPlot = {
            ...prev,
            ...(status ? { status } : {}),
            ...(Number.isFinite(Number(body.sqft)) && Number(body.sqft) >= 100 ? { sqft: Number(body.sqft) } : {})
          };
          nextStates = {
            ...currentStates,
            ...(Number.isFinite(Number(body.bighaSqFt)) && Number(body.bighaSqFt) >= 1000
              ? { bighaSqFt: Number(body.bighaSqFt) }
              : {}),
            plots: {
              ...(currentStates.plots || {}),
              [pid]: updatedPlot
            }
          };
        }

        const updated = await store.updatePropertyPlots(id, nextStates);
        return sendJson(res, 200, { ok: true, property: hydrateProperty(updated) });
      }

      if (propMatch && method === 'DELETE') {
        const id = Number(propMatch[1]);
        await store.deleteProperty(id);
        return sendJson(res, 200, { ok: true });
      }

      const publishMatch = pathname.match(/^\/api\/admin\/properties\/(\d+)\/publish$/);
      if (publishMatch && method === 'PATCH') {
        const id = Number(publishMatch[1]);
        const existing = await store.getPropertyById(id);
        if (!existing) return sendJson(res, 404, { error: 'Property listing not found.' });
        const body = await readJsonBody(req);
        const nextState =
          body.is_published !== undefined ? Boolean(body.is_published) : !Boolean(existing.is_published);
        await store.togglePropertyPublish(id, nextState);
        return sendJson(res, 200, { ok: true, is_published: Boolean(nextState) });
      }

      if (method === 'POST' && pathname === '/api/admin/regions') {
        const body = await readJsonBody(req);
        const name = sanitizeText(body.name, 100);
        const keywords = sanitizeText(body.keywords ?? '', 1200);
        const is_all_regions = Boolean(body.is_all_regions);
        const display_order = Number.isFinite(Number(body.display_order)) ? Number(body.display_order) : 10;
        const is_active = body.is_active !== false;

        if (!name) return sendJson(res, 400, { error: 'Region name is required.' });
        try {
          const created = await store.createRegion({
            name,
            keywords,
            is_all_regions,
            display_order,
            is_active
          });
          return sendJson(res, 201, { ok: true, region: hydrateRegion(created) });
        } catch (err) {
          if (String(err.message).includes('UNIQUE')) {
            return sendJson(res, 400, { error: 'A location filter with this name already exists.' });
          }
          throw err;
        }
      }

      const regionMatch = pathname.match(/^\/api\/admin\/regions\/(\d+)$/);
      if (regionMatch) {
        const id = Number(regionMatch[1]);
        const existing = await store.getRegionById(id);
        if (!existing) return sendJson(res, 404, { error: 'Location filter not found.' });

        if (method === 'PUT') {
          const body = await readJsonBody(req);
          const name = sanitizeText(body.name ?? existing.name, 100);
          const keywords = sanitizeText(body.keywords ?? existing.keywords, 1200);
          const is_all_regions =
            body.is_all_regions !== undefined ? Boolean(body.is_all_regions) : Boolean(existing.is_all_regions);
          const display_order =
            body.display_order !== undefined && Number.isFinite(Number(body.display_order))
              ? Number(body.display_order)
              : existing.display_order;
          const is_active =
            body.is_active !== undefined ? Boolean(body.is_active) : Boolean(existing.is_active);

          if (!name) return sendJson(res, 400, { error: 'Region name cannot be empty.' });
          const updated = await store.updateRegion(id, {
            name,
            keywords,
            is_all_regions,
            display_order,
            is_active
          });
          return sendJson(res, 200, { ok: true, region: hydrateRegion(updated) });
        }

        if (method === 'DELETE') {
          await store.deleteRegion(id);
          return sendJson(res, 200, { ok: true });
        }
      }

      const enqCreateMatch = pathname.match(/^\/api\/admin\/enquiries\/(find|sell|jv|contact)$/);
      if (enqCreateMatch && method === 'POST') {
        const type = enqCreateMatch[1];
        const body = await readJsonBody(req);
        const admin_notes = sanitizeText(body.admin_notes ?? '', 1000);

        if (type === 'find') {
          const buyer_name = sanitizeText(body.buyer_name, 160);
          const required_area = sanitizeText(body.required_area, 160);
          const preferred_location = sanitizeText(body.preferred_location, 200);
          const property_type = sanitizeText(body.property_type || 'Commercial', 60);
          const whatsapp_number = sanitizeText(body.whatsapp_number, 40);
          const additional_requirements = sanitizeText(body.additional_requirements ?? '', 2000);
          if (!buyer_name || !required_area || !preferred_location || !whatsapp_number) {
            return sendJson(res, 400, { error: 'Buyer Name, Area, Location, and WhatsApp are required.' });
          }
          const created = await store.createEnquiry('find_enquiries', {
            buyer_name,
            required_area,
            preferred_location,
            property_type,
            whatsapp_number,
            additional_requirements,
            status: sanitizeText(body.status || 'New', 60),
            admin_notes
          });
          return sendJson(res, 201, { ok: true, id: Number(created.id) });
        }

        if (type === 'sell') {
          const seller_name = sanitizeText(body.seller_name, 160);
          const property_area = sanitizeText(body.property_area, 160);
          const property_location = sanitizeText(body.property_location, 220);
          const property_type = sanitizeText(body.property_type || 'Commercial', 60);
          const dispute_status = sanitizeText(body.dispute_status || 'Clear Title / No Dispute', 100);
          const whatsapp_number = sanitizeText(body.whatsapp_number, 40);
          const additional_details = sanitizeText(body.additional_details ?? '', 2500);
          if (!seller_name || !property_area || !property_location || !whatsapp_number) {
            return sendJson(res, 400, { error: 'Seller Name, Area, Location, and WhatsApp are required.' });
          }
          const created = await store.createEnquiry('sell_submissions', {
            seller_name,
            property_area,
            property_location,
            property_type,
            dispute_status,
            whatsapp_number,
            photos_json: [],
            additional_details,
            status: sanitizeText(body.status || 'Pending Verification', 60),
            admin_notes
          });
          return sendJson(res, 201, { ok: true, id: Number(created.id) });
        }

        if (type === 'jv') {
          const name_company = sanitizeText(body.name_company, 180);
          const contact_number = sanitizeText(body.contact_number, 40);
          const location = sanitizeText(body.location, 220);
          const land_area = sanitizeText(body.land_area, 160);
          const jv_type = sanitizeText(body.jv_type || 'Landowner Seeking Developer (JV)', 100);
          const additional_details = sanitizeText(body.additional_details ?? '', 2500);
          if (!name_company || !contact_number || !location || !land_area) {
            return sendJson(res, 400, { error: 'Name/Company, Contact, Location, and Land Area are required.' });
          }
          const created = await store.createEnquiry('jv_enquiries', {
            name_company,
            contact_number,
            location,
            land_area,
            jv_type,
            additional_details,
            status: sanitizeText(body.status || 'New', 60),
            admin_notes
          });
          return sendJson(res, 201, { ok: true, id: Number(created.id) });
        }

        if (type === 'contact') {
          const name = sanitizeText(body.name, 160);
          const phone_or_whatsapp = sanitizeText(body.phone_or_whatsapp, 50);
          const email = sanitizeText(body.email ?? '', 160);
          const subject = sanitizeText(body.subject || 'General Enquiry', 160);
          const message = sanitizeText(body.message, 2500);
          if (!name || !phone_or_whatsapp || !message) {
            return sendJson(res, 400, { error: 'Name, Phone/WhatsApp, and Message are required.' });
          }
          const created = await store.createEnquiry('contact_enquiries', {
            name,
            phone_or_whatsapp,
            email,
            subject,
            message,
            status: sanitizeText(body.status || 'New', 60),
            admin_notes
          });
          return sendJson(res, 201, { ok: true, id: Number(created.id) });
        }
      }

      const enqMatch = pathname.match(/^\/api\/admin\/enquiries\/(find|sell|jv|contact)\/(\d+)$/);
      if (enqMatch) {
        const type = enqMatch[1];
        const id = Number(enqMatch[2]);
        const config = ENQUIRY_TABLE_MAP[type];

        if (method === 'PATCH') {
          const body = await readJsonBody(req);
          const status = sanitizeText(body.status, 60);
          const admin_notes = sanitizeText(body.admin_notes ?? '', 1000);
          if (status && !config.statuses.includes(status)) {
            return sendJson(res, 400, { error: 'Invalid status value.' });
          }
          const patchPayload = status ? { status, admin_notes } : { admin_notes };
          await store.updateEnquiry(config.table, id, patchPayload);
          return sendJson(res, 200, { ok: true });
        }

        if (method === 'DELETE') {
          await store.deleteEnquiry(config.table, id);
          return sendJson(res, 200, { ok: true });
        }
      }

      const convertMatch = pathname.match(/^\/api\/admin\/sell-to-property\/(\d+)$/);
      if (convertMatch && method === 'POST') {
        const sellId = Number(convertMatch[1]);
        const sellRow = await store.getEnquiryById('sell_submissions', sellId);
        if (!sellRow) return sendJson(res, 404, { error: 'Seller submission not found.' });

        const category = normalizeCategory(sellRow.property_type);
        const cityGuess = sanitizeText(sellRow.property_location.split(',').slice(-1)[0] || sellRow.property_location, 80);
        const title = `${sellRow.property_type} Property in ${cityGuess}`;
        const slug = slugify(title);
        const mapsUrl = buildMapsUrl('', '', '', sellRow.property_location);

        const created = await store.createProperty({
          slug,
          title,
          category,
          sub_type: sellRow.property_type,
          price: 'Price on Request',
          city: cityGuess,
          state: 'India',
          location: sellRow.property_location,
          total_area: sellRow.property_area,
          dimensions: 'To be verified by FARMOV',
          road_connectivity: 'Details under verification',
          nearby_locations: 'Key landmarks under verification',
          description:
            sellRow.additional_details ||
            `Verified seller submission by ${sellRow.seller_name}. Dispute status: ${sellRow.dispute_status}.`,
          maps_url: mapsUrl,
          latitude: '',
          longitude: '',
          photos_json: parseJsonArrayField(sellRow.photos_json),
          videos_json: [],
          is_published: false,
          featured: false
        });

        await store.updateEnquiry('sell_submissions', sellId, { status: 'Under Review' });
        return sendJson(res, 201, { ok: true, property: hydrateProperty(created) });
      }

      if (method === 'PUT' && pathname === '/api/admin/settings') {
        const body = await readJsonBody(req);
        const entries = [];

        if (body.whatsapp_number !== undefined) {
          const digits = String(body.whatsapp_number).replace(/[^0-9]/g, '');
          if (digits.length < 8) {
            return sendJson(res, 400, { error: 'Enter a valid WhatsApp number with country code (digits only).' });
          }
          entries.push(['whatsapp_number', digits]);
        }

        const editableSettingLimits = {
          call_number: 40,
          contact_email: 120,
          company_tagline: 200,
          hero_headline_prefix: 120,
          hero_headline_highlight: 80,
          hero_show_orbit_animation: 10,
          categories_heading: 160,
          categories_subtitle: 600,
          cat_commercial_title: 120,
          cat_commercial_desc: 350,
          cat_residential_title: 120,
          cat_residential_desc: 350,
          cat_lands_title: 120,
          cat_lands_desc: 350,
          ai_card_heading: 180,
          ai_card_sub: 400,
          jv_kicker: 100,
          jv_heading: 160,
          jv_subtitle: 500,
          commission_heading: 80,
          commission_description: 800,
          footer_about: 500,
          social_facebook: 300,
          social_instagram: 300,
          social_x: 300,
          social_youtube: 300
        };

        for (const [key, maxLen] of Object.entries(editableSettingLimits)) {
          if (body[key] !== undefined) {
            entries.push([key, sanitizeText(body[key], maxLen)]);
          }
        }

        await store.upsertSettings(entries);
        return sendJson(res, 200, { ok: true, settings: await store.getSettingsMap() });
      }

      if (method === 'POST' && pathname === '/api/admin/password') {
        const body = await readJsonBody(req);
        const currentPassword = String(body.current_password || '');
        const newPassword = String(body.new_password || '');
        if (newPassword.length < 8) {
          return sendJson(res, 400, { error: 'New password must be at least 8 characters.' });
        }
        const adminRow = await store.getAdminById(admin.id);
        if (!adminRow || !verifyPassword(currentPassword, adminRow.salt, adminRow.password_hash)) {
          return sendJson(res, 400, { error: 'Current password is incorrect.' });
        }
        const { salt, hash } = hashPassword(newPassword);
        await store.updateAdminPassword(admin.id, hash, salt);
        return sendJson(res, 200, { ok: true, message: 'Administrator password updated.' });
      }

      return sendJson(res, 404, { error: 'Admin endpoint not found.' });
    }

    // Serve uploaded media files
    if (method === 'GET' && pathname.startsWith('/uploads/')) {
      const target = resolveSafePath(UPLOADS_DIR, pathname.slice('/uploads/'.length));
      if (target && fs.existsSync(target) && fs.statSync(target).isFile()) {
        return sendFile(res, target, req.headers);
      }
      res.writeHead(404);
      return res.end('Asset not found');
    }

    // Serve static files from public/
    if (method === 'GET') {
      if (pathname === '/admin' || pathname === '/admin/') {
        return sendFile(res, path.join(PUBLIC_DIR, 'admin.html'), req.headers);
      }
      if (SPA_ROUTES.has(pathname)) {
        return sendSpaHtml(res, pathname, req);
      }
      const target = resolveSafePath(PUBLIC_DIR, pathname);
      if (target && fs.existsSync(target) && fs.statSync(target).isFile()) {
        return sendFile(res, target, req.headers);
      }
      // Fallback for unknown non-asset paths -> SPA index.html
      if (!path.extname(pathname)) {
        return sendFile(res, path.join(PUBLIC_DIR, 'index.html'), req.headers);
      }
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  } catch (err) {
    console.error('[FARMOV Server Error]', err);
    if (!res.headersSent) {
      sendJson(res, 500, { error: err?.message || 'Internal Server Error' });
    }
  }
});

const onListen = () => {
  console.log(`FARMOV platform server listening on port ${PORT} (storage: ${getConfiguredStorageMode()})`);
  getStore().catch((err) => {
    console.error('[FARMOV Store Init Error]', err);
  });
};

if (process.env.NODE_ENV === 'production' && !process.env.HOST) {
  server.listen(PORT, onListen);
} else {
  const HOST = process.env.HOST || '127.0.0.1';
  server.listen(PORT, HOST, onListen);
}
