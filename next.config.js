// next.config.js
// O Next resolve next.config.js antes de next.config.mjs/.ts; este é o
// arquivo ativo. next.config.ts existe no repositório e é ignorado.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const noIndexHeaders = [
  { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
];

const validationHeaders = [
  ...noIndexHeaders,
  { key: 'Cache-Control', value: 'no-store' },
];

const backendBaseUrl = (
  process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:8000'
).replace(/\/$/, '');

module.exports = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        pathname: '/freelancerinc/image/upload/**',
      },
    ],
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: '/robots.txt', destination: '/api/seo/robots' },
        { source: '/sitemap.xml', destination: '/api/seo/sitemap' },
        {
          source: '/api/public/card/:path*',
          destination: `${backendBaseUrl}/api/accounts/public/card-links/:path*/`,
        },
        {
          // Fotos locais de validação/dev; em produção o Cloudinary devolve URL absoluta.
          source: '/media/:path*',
          destination: `${backendBaseUrl}/media/:path*`,
        },
      ],
    };
  },
  async headers() {
    return [
      { source: '/validar', headers: validationHeaders },
      { source: '/validar/:path*', headers: validationHeaders },
      { source: '/cartao', headers: validationHeaders },
      { source: '/cartao/:path*', headers: validationHeaders },
    ];
  },
  async redirects() {
    return [
      { source: '/rosters', destination: '/schedules', permanent: false },
    ];
  },
  typescript: {
    // !! WARN !!
    // Dangerously allow production builds to successfully complete even if
    // your project has type errors.
    // !! WARN !!
    ignoreBuildErrors: true,
  },
};
