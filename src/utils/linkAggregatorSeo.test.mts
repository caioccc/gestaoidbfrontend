import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildLinkAggregatorSeo,
  buildLinkAggregatorStructuredData,
  linkAggregatorStructuredDataJson,
} from './linkAggregatorSeo.ts';

const canonicalUrl = 'https://igreja.example.com/p/igreja-teste';

test('monta tags SEO com logo absoluta da igreja', () => {
  const seo = buildLinkAggregatorSeo({
    title: 'Links e Contatos da Igreja Teste • Gestão IDB',
    description: 'Acesse os links oficiais da Igreja Teste.',
    canonicalUrl,
    siteName: 'Gestão IDB',
    logo: 'https://res.cloudinary.com/demo/logo.png',
    imageAlt: 'Logo da Igreja Teste',
  });

  assert.equal(seo.canonicalUrl, canonicalUrl);
  assert.equal(seo.ogImage, 'https://res.cloudinary.com/demo/logo.png');
  assert.equal(seo.ogType, 'website');
  assert.equal(seo.locale, 'pt_BR');
  assert.equal(seo.robots, 'index, follow');
  assert.equal(seo.ogImageAlt, 'Logo da Igreja Teste');
});

test('usa imagem padrão quando a igreja não tem logo', () => {
  const seo = buildLinkAggregatorSeo({
    title: 'Título',
    description: 'Descrição',
    canonicalUrl,
    siteName: 'Gestão IDB',
    logo: null,
  });

  assert.equal(seo.ogImage, 'https://igreja.example.com/images/og-image.png');
});

test('converte caminho relativo de logo para URL absoluta', () => {
  const seo = buildLinkAggregatorSeo({
    title: 'Título',
    description: 'Descrição',
    canonicalUrl,
    siteName: 'Gestão IDB',
    logo: '/media/logo.png',
  });

  assert.equal(seo.ogImage, 'https://igreja.example.com/media/logo.png');
});

test('estrutura JSON-LD com endereço e sameAs apenas de redes externas', () => {
  const data = buildLinkAggregatorStructuredData({
    church: {
      name: 'Igreja Teste',
      city: 'Campina Grande',
      state: 'PB',
      logo: 'https://res.cloudinary.com/demo/logo.png',
    },
    canonicalUrl,
    siteName: 'Gestão IDB',
    ogImage: 'https://res.cloudinary.com/demo/logo.png',
    links: [
      { link_type: 'INSTAGRAM', url: 'https://instagram.com/igreja' },
      { link_type: 'WHATSAPP', url: 'https://wa.me/5583999999999' },
      { link_type: 'PIX', url: 'https://igreja.example.com/p/igreja-teste' },
      { link_type: 'MAPS', url: 'https://maps.google.com/?q=igreja' },
      { link_type: 'CUSTOM', url: 'https://igreja.example.com/p/igreja-teste' },
    ],
  });

  const graph = data['@graph'] as Array<Record<string, unknown>>;
  const church = graph.find((node) =>
    Array.isArray(node['@type'])
      ? (node['@type'] as string[]).includes('Church')
      : node['@type'] === 'Church',
  );
  assert.ok(church);
  assert.equal(church?.name, 'Igreja Teste');
  assert.deepEqual(church?.sameAs, [
    'https://instagram.com/igreja',
    'https://wa.me/5583999999999',
  ]);
  assert.equal(
    (church?.address as Record<string, string>).addressLocality,
    'Campina Grande',
  );
  assert.equal(
    (church?.address as Record<string, string>).addressRegion,
    'PB',
  );
});

test('serializa JSON-LD escapando caracteres perigosos', () => {
  const json = linkAggregatorStructuredDataJson({
    church: {
      name: 'Igreja <Teste>',
      city: 'Campina Grande',
      state: 'PB',
      logo: null,
    },
    canonicalUrl,
    siteName: 'Gestão IDB',
    ogImage: 'https://igreja.example.com/images/og-image.png',
    links: [],
  });

  assert.ok(json.includes('\\u003c'));
  assert.ok(!json.includes('<Teste>'));
});
