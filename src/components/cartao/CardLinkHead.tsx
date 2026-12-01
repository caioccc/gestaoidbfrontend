import React from 'react';
import Head from 'next/head';
import { useLanguage } from '../../i18n';

export const CARD_LINK_OG_IMAGE = '/images/og-image.png';

/**
 * Metadados genéricos do link. Nunca recebe nome, foto ou igreja: a prévia do
 * WhatsApp não pode identificar o membro.
 */
export default function CardLinkHead() {
  const { t } = useLanguage();
  return (
    <Head>
      <title>{t.cardLink.title}</title>
      <meta
        name="robots"
        content="noindex, nofollow, noarchive, nosnippet"
        key="robots"
      />
      <meta property="og:title" content={t.cardLink.ogTitle} key="og-title" />
      <meta
        property="og:description"
        content={t.cardLink.ogDescription}
        key="og-description"
      />
      <meta property="og:type" content="website" key="og-type" />
      <meta property="og:image" content={CARD_LINK_OG_IMAGE} key="og-image" />
      <meta
        property="og:image:alt"
        content={t.cardLink.ogTitle}
        key="og-image-alt"
      />
      <meta name="twitter:card" content="summary" key="twitter-card" />
      <meta
        name="twitter:title"
        content={t.cardLink.ogTitle}
        key="twitter-title"
      />
      <meta
        name="twitter:description"
        content={t.cardLink.ogDescription}
        key="twitter-description"
      />
    </Head>
  );
}
