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
      ],
    };
  },
  async headers() {
    return [
      { source: '/validar', headers: validationHeaders },
      { source: '/validar/:path*', headers: validationHeaders },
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
