import { landingChurch, site, socialLinks } from '../data/landingContent';
import { absoluteUrl } from './landingConfig';

export function buildLandingSeo() {
  const canonicalUrl = absoluteUrl('/');

  return {
    canonicalUrl,
    title: site.fullName,
    description: site.description,
    siteName: site.name,
    orgName: landingChurch.name,
    ogImage: absoluteUrl('/images/og-image.png'),
    imageAlt: `Logo da ${landingChurch.name}`,
    themeColor: landingChurch.themeColor,
    locale: 'pt_BR',
  };
}

export function buildStructuredData() {
  const seo = buildLandingSeo();
  const organizationId = `${seo.canonicalUrl}#organization`;
  const websiteId = `${seo.canonicalUrl}#website`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: seo.canonicalUrl,
        name: seo.siteName,
        alternateName: seo.orgName,
        inLanguage: 'pt-BR',
        publisher: { '@id': organizationId },
        image: seo.ogImage,
      },
      {
        '@type': ['Organization', 'Church'],
        '@id': organizationId,
        name: seo.orgName,
        alternateName: seo.siteName,
        url: seo.canonicalUrl,
        logo: absoluteUrl(landingChurch.logo),
        image: seo.ogImage,
        address: {
          '@type': 'PostalAddress',
          streetAddress: landingChurch.address,
          addressLocality: landingChurch.city,
          addressRegion: landingChurch.state,
          addressCountry: 'BR',
        },
        sameAs: socialLinks
          .map((link) => link.href)
          .filter((href) => {
            try {
              return new URL(href).origin !== new URL(seo.canonicalUrl).origin;
            } catch {
              return false;
            }
          }),
      },
    ],
  };
}

export function structuredDataJson(): string {
  return JSON.stringify(buildStructuredData()).replace(/</g, '\\u003c');
}

export interface DefaultLandingSeoInput {
  siteName: string;
  title: string;
  description: string;
}

export function buildDefaultLandingSeo(input: DefaultLandingSeoInput) {
  const canonicalUrl = absoluteUrl('/');
  const description =
    input.description.length > 160
      ? `${input.description.slice(0, 157).trimEnd()}…`
      : input.description;

  return {
    canonicalUrl,
    title: `${input.siteName} • ${input.title}`,
    description,
    siteName: input.siteName,
    ogImage: absoluteUrl('/images/og-image.png'),
    imageAlt: input.siteName,
    themeColor: '#1c4ed8',
    locale: 'pt_BR',
    keywords: 'gestão eclesiástica, Igreja de Deus, secretaria, tesouraria, membresia',
  };
}

export function buildDefaultLandingStructuredData(input: DefaultLandingSeoInput) {
  const seo = buildDefaultLandingSeo(input);
  const organizationId = `${seo.canonicalUrl}#organization`;
  const websiteId = `${seo.canonicalUrl}#website`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: seo.canonicalUrl,
        name: seo.siteName,
        inLanguage: 'pt-BR',
        publisher: { '@id': organizationId },
        image: seo.ogImage,
      },
      {
        '@type': 'Organization',
        '@id': organizationId,
        name: seo.siteName,
        url: seo.canonicalUrl,
        logo: absoluteUrl('/android-icon-192x192.png'),
        image: seo.ogImage,
      },
      {
        '@type': 'SoftwareApplication',
        name: seo.siteName,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        url: seo.canonicalUrl,
        description: seo.description,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'BRL',
        },
      },
    ],
  };
}

export function defaultLandingStructuredDataJson(
  input: DefaultLandingSeoInput,
): string {
  return JSON.stringify(buildDefaultLandingStructuredData(input)).replace(
    /</g,
    '\\u003c',
  );
}
