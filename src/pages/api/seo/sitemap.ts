import type { NextApiRequest, NextApiResponse } from 'next';
import { landingLinks } from '../../../data/landingContent';
import { absoluteUrl } from '../../../utils/landingConfig';

const SITEMAP_LINK_KEYS = ['calendar', 'media', 'growth_groups'];

interface ChurchSitemapEntry {
  slug: string;
  updated_at?: string;
}

async function fetchChurchEntries(): Promise<ChurchSitemapEntry[]> {
  const apiBase = (
    process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:8000'
  ).replace(/\/$/, '');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);

  try {
    const response = await fetch(
      `${apiBase}/api/accounts/public/churches/links-sitemap/`,
      {
        signal: controller.signal,
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      },
    );
    if (!response.ok) return [];
    const payload = (await response.json()) as ChurchSitemapEntry[];
    return Array.isArray(payload) ? payload : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sameOriginUrl(value: string, origin: string): string | null {
  try {
    const parsed = new URL(value, origin);
    return parsed.origin === origin ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).send('Method Not Allowed');
  }

  const canonicalUrl = absoluteUrl('/');
  const origin = new URL(canonicalUrl).origin;
  const today = new Date().toISOString().slice(0, 10);

  const entries: Array<{ url: string; priority: string; lastmod?: string }> = [
    { url: canonicalUrl, priority: '1.0' },
  ];
  for (const key of SITEMAP_LINK_KEYS) {
    const url = sameOriginUrl(landingLinks[key].url, origin);
    if (url) entries.push({ url, priority: '0.7' });
  }

  const churchEntries = await fetchChurchEntries();
  for (const church of churchEntries) {
    if (!church.slug) continue;
    const updated = church.updated_at ? new Date(church.updated_at) : null;
    entries.push({
      url: `${origin}/p/${encodeURIComponent(church.slug)}`,
      priority: '0.6',
      lastmod:
        updated && !Number.isNaN(updated.getTime())
          ? updated.toISOString().slice(0, 10)
          : undefined,
    });
  }

  const uniqueEntries = Array.from(
    new Map(entries.map((entry) => [entry.url, entry])).values(),
  );
  const urls = uniqueEntries
    .map(
      (entry) => `  <url>
    <loc>${escapeXml(entry.url)}</loc>
    <lastmod>${entry.lastmod ?? today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${entry.priority}</priority>
  </url>`,
    )
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
  return res.status(200).send(xml);
}
