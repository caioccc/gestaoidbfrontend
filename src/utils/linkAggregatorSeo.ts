import type { PublicChurchLinksPayload } from '../types';

const FALLBACK_OG_IMAGE = '/images/og-image.png';

const SOCIAL_HOSTS = [
  'instagram.com',
  'youtube.com',
  'youtu.be',
  'facebook.com',
  'wa.me',
  'whatsapp.com',
  'tiktok.com',
  'twitter.com',
  'x.com',
  'spotify.com',
  'linkedin.com',
];

export function absoluteAssetUrl(
  value: string | null | undefined,
  canonicalUrl: string,
): string | null {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  try {
    const origin = new URL(canonicalUrl).origin;
    return `${origin}/${value.replace(/^\/+/, '')}`;
  } catch {
    return value;
  }
}

function isSocialUrl(value: string): boolean {
  try {
    const hostname = new URL(value).hostname.toLowerCase();
    return SOCIAL_HOSTS.some(
      (host) => hostname === host || hostname.endsWith(`.${host}`),
    );
  } catch {
    return false;
  }
}

export interface LinkAggregatorSeoInput {
  title: string;
  description: string;
  canonicalUrl: string;
  siteName: string;
  logo?: string | null;
  imageAlt?: string;
  fallbackImage?: string;
}

export function buildLinkAggregatorSeo(input: LinkAggregatorSeoInput) {
  const ogImage =
    absoluteAssetUrl(input.logo, input.canonicalUrl) ??
    absoluteAssetUrl(input.fallbackImage ?? FALLBACK_OG_IMAGE, input.canonicalUrl) ??
    input.canonicalUrl;

  return {
    title: input.title,
    description: input.description,
    canonicalUrl: input.canonicalUrl,
    siteName: input.siteName,
    ogImage,
    ogImageAlt: input.imageAlt ?? input.siteName,
    ogType: 'website',
    locale: 'pt_BR',
    robots: 'index, follow',
  };
}

export interface LinkAggregatorStructuredDataInput {
  church: Pick<
    PublicChurchLinksPayload['church'],
    'name' | 'city' | 'state' | 'logo'
  >;
  canonicalUrl: string;
  siteName: string;
  ogImage: string;
  links: Array<{ link_type: string; url: string }>;
}

export function buildLinkAggregatorStructuredData(
  input: LinkAggregatorStructuredDataInput,
) {
  const { church, canonicalUrl, siteName, ogImage, links } = input;
  const organizationId = `${canonicalUrl}#organization`;
  const websiteId = `${canonicalUrl}#website`;

  const address: Record<string, string> = {
    '@type': 'PostalAddress',
    addressCountry: 'BR',
  };
  if (church.city) address.addressLocality = church.city;
  if (church.state) address.addressRegion = church.state;

  const sameAs = Array.from(
    new Set(
      links
        .map((link) => link.url)
        .filter((url): url is string => Boolean(url) && isSocialUrl(url)),
    ),
  );

  const logo = absoluteAssetUrl(church.logo, canonicalUrl);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: canonicalUrl,
        name: siteName,
        alternateName: church.name,
        inLanguage: 'pt-BR',
        publisher: { '@id': organizationId },
        image: ogImage,
      },
      {
        '@type': ['Organization', 'Church'],
        '@id': organizationId,
        name: church.name,
        alternateName: siteName,
        url: canonicalUrl,
        ...(logo ? { logo } : {}),
        image: ogImage,
        address,
        ...(sameAs.length ? { sameAs } : {}),
      },
    ],
  };
}

export function linkAggregatorStructuredDataJson(
  input: LinkAggregatorStructuredDataInput,
): string {
  return JSON.stringify(buildLinkAggregatorStructuredData(input)).replace(
    /</g,
    '\\u003c',
  );
}
