const SITE = 'https://agro-baba.com';
const API = 'https://agro-baba-backend.onrender.com';

const STATIC_ROUTES = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/shop', changefreq: 'daily', priority: '0.9' },
  { path: '/demands', changefreq: 'daily', priority: '0.8' },
  { path: '/brands', changefreq: 'weekly', priority: '0.7' },
  { path: '/corporate', changefreq: 'monthly', priority: '0.6' },
  { path: '/services', changefreq: 'monthly', priority: '0.7' },
  { path: '/about', changefreq: 'monthly', priority: '0.5' },
  { path: '/contact', changefreq: 'monthly', priority: '0.5' },
];

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toLastmod(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

async function fetchJson(path) {
  const res = await fetch(`${API}${path}`, {
    headers: { accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`${path} -> ${res.status}`);
  return res.json();
}

async function fetchAllProducts() {
  const items = [];
  const seen = new Set();
  const pageSize = 100;
  for (let page = 0; page < 50; page += 1) {
    let data;
    try {
      data = await fetchJson(`/api/products?page=${page}&size=${pageSize}&sort=newest`);
    } catch (err) {
      // If the first page fails, rethrow so caller can decide; partial failures keep what we have.
      if (page === 0) throw err;
      console.error('sitemap: products page failed', page, err);
      break;
    }
    const content = Array.isArray(data?.content) ? data.content : [];
    for (const p of content) {
      const id = p?.id;
      if (id == null || seen.has(String(id))) continue;
      // Only publicly visible, active listings belong in the sitemap.
      const status = String(p?.status || 'active').toLowerCase();
      if (status && status !== 'active') continue;
      seen.add(String(id));
      items.push(p);
    }
    const totalPages = Number.isFinite(data?.totalPages) ? data.totalPages : page + 1;
    if (page + 1 >= totalPages || content.length === 0) break;
  }
  return items;
}

async function fetchCategories() {
  try {
    const data = await fetchJson('/api/categories');
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.error('sitemap: categories failed', err);
    return [];
  }
}

async function fetchBrands() {
  try {
    const data = await fetchJson('/api/brands');
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.error('sitemap: brands failed', err);
    return [];
  }
}

async function fetchDemands() {
  // Public demand board. Keep only open demands; skip if endpoint shape changes.
  try {
    const data = await fetchJson('/api/demands?page=0&size=100&sort=newest');
    const content = Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
    return content.filter((d) => {
      const status = String(d?.status || 'open').toLowerCase();
      return status === 'open';
    });
  } catch (err) {
    console.error('sitemap: demands failed', err);
    return [];
  }
}

function urlEntry({ loc, lastmod, changefreq, priority }) {
  const parts = [`  <url>`, `    <loc>${escapeXml(loc)}</loc>`];
  if (lastmod) parts.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
  if (changefreq) parts.push(`    <changefreq>${changefreq}</changefreq>`);
  if (priority) parts.push(`    <priority>${priority}</priority>`);
  parts.push('  </url>');
  return parts.join('\n');
}

export default async function handler() {
  const [productsResult, categories, brands, demands] = await Promise.all([
    fetchAllProducts().catch((err) => {
      console.error('sitemap: products failed', err);
      return [];
    }),
    fetchCategories(),
    fetchBrands(),
    fetchDemands(),
  ]);

  const seen = new Set();
  const entries = [];

  function add(entry) {
    if (!entry?.loc) return;
    // Canonicalize to production domain only.
    let loc = entry.loc;
    if (loc.startsWith('/')) loc = `${SITE}${loc}`;
    if (!loc.startsWith(SITE + '/')) return;
    if (seen.has(loc)) return;
    seen.add(loc);
    entries.push({ ...entry, loc });
  }

  for (const route of STATIC_ROUTES) {
    add({ loc: `${SITE}${route.path}`, changefreq: route.changefreq, priority: route.priority });
  }

  // Category landing URLs (public shop filter). Use stable numeric IDs.
  for (const c of categories) {
    if (!c || c.id == null) continue;
    if (c.active === false) continue;
    add({
      loc: `${SITE}/shop?categoryId=${encodeURIComponent(String(c.id))}`,
      changefreq: 'daily',
      priority: c.level === 1 ? '0.8' : '0.7',
    });
  }

  // Product/service detail pages.
  for (const p of productsResult) {
    if (p?.id == null) continue;
    const type = String(p?.type || '').toLowerCase();
    const path = type === 'service' ? `/shop/service/${encodeURIComponent(String(p.id))}` : `/shop/product/${encodeURIComponent(String(p.id))}`;
    add({
      loc: `${SITE}${path}`,
      lastmod: toLastmod(p.createdAt),
      changefreq: 'weekly',
      priority: '0.7',
    });
  }

  // Verified brand storefronts.
  for (const b of brands) {
    const slug = b?.slug;
    if (!slug || typeof slug !== 'string') continue;
    add({
      loc: `${SITE}/brands/${encodeURIComponent(slug)}`,
      changefreq: 'weekly',
      priority: '0.6',
    });
  }

  // Public demand detail pages (open demands only).
  for (const d of demands) {
    if (d?.id == null) continue;
    add({
      loc: `${SITE}/demands/${encodeURIComponent(String(d.id))}`,
      lastmod: toLastmod(d.createdAt),
      changefreq: 'daily',
      priority: '0.5',
    });
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map(urlEntry),
    '</urlset>',
    '',
  ].join('\n');

  return new Response(xml, {
    status: 200,
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      // Allow crawlers to see updates reasonably quickly; CDN can cache briefly.
      'cache-control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
