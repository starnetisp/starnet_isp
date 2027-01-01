const withPWA = require('@ducanh2912/next-pwa').default({
  dest: 'public',
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development',
  reloadOnOnline: false,   // we handle reconnect manually
  cacheOnFrontEndNav: true,
  // Serve /offline page when any navigation request fails (no network + no cache)
  fallbacks: {
    document: '/offline',
  },
  // Workbox runtime caching rules (passed directly to GenerateSW)
  runtimeCaching: [
    // ── HTML navigation pages: NetworkFirst → previously-visited pages work offline
    {
      urlPattern: /^https?:\/\/[^/]+\/(login|dashboard(?:\/.*)?)/,
      handler: 'NetworkFirst',
      options: {
        cacheName: 'starnet-pages',
        networkTimeoutSeconds: 6,
        expiration: {
          maxEntries: 300, // small files; a low limit pushes out the screens saved for offline use
          maxAgeSeconds: 60 * 60 * 24 * 7, // a week without internet
        },
        cacheableResponse: { statuses: [200] },
      },
    },
    // ── App entry "/" (with or without ?query): must open with no internet ──
    {
      urlPattern: /^https?:\/\/[^/]+\/(\?.*)?$/,
      handler: 'NetworkFirst',
      options: {
        cacheName: 'starnet-pages',
        networkTimeoutSeconds: 6,
        cacheableResponse: { statuses: [200] },
      },
    },
    // ── Connection check: always the real server ──────────────────────────
    {
      urlPattern: /\/api\/v1\/health$/i,
      handler: 'NetworkOnly',
    },
    // ── API (GET): NetworkFirst → serve cache if network fails ────────────
    {
      urlPattern: /https?:\/\/.+\/api\/v1\/.*/i,
      handler: 'NetworkFirst',
      options: {
        cacheName: 'starnet-api',
        networkTimeoutSeconds: 6,
        expiration: {
          maxEntries: 500,
          maxAgeSeconds: 60 * 60 * 24 * 7,
        },
        cacheableResponse: { statuses: [0, 200] },
      },
    },
    // ── Next.js static chunks: CacheFirst ────────────────────────────────
    {
      urlPattern: /^https?:\/\/[^/]+\/_next\/static\/.*/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'starnet-next-static',
        expiration: {
          maxEntries: 300,
          maxAgeSeconds: 60 * 60 * 24 * 30,
        },
      },
    },
    // ── Images / icons: CacheFirst ───────────────────────────────────────
    {
      urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp|ico)$/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'starnet-images',
        expiration: {
          maxEntries: 100,
          maxAgeSeconds: 60 * 60 * 24 * 30,
        },
        cacheableResponse: { statuses: [0, 200] },
      },
    },
    // ── Self-hosted FA + webfonts: CacheFirst ────────────────────────────
    {
      urlPattern: /^https?:\/\/[^/]+\/(fa|webfonts)\/.*/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'starnet-fa',
        expiration: {
          maxEntries: 20,
          maxAgeSeconds: 60 * 60 * 24 * 365,
        },
        cacheableResponse: { statuses: [0, 200] },
      },
    },
    // ── Google Fonts ─────────────────────────────────────────────────────
    {
      urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'starnet-fonts',
        expiration: {
          maxEntries: 20,
          maxAgeSeconds: 60 * 60 * 24 * 365,
        },
        cacheableResponse: { statuses: [0, 200] },
      },
    },
  ],
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  webpack: (config) => {
    // html2pdf.js is browser-only; prevent SSR build errors
    config.resolve.fallback = {
      ...config.resolve.fallback,
      canvas: false,
      fs: false,
    };
    return config;
  },
  async headers() {
    const apiOrigin = (() => {
      try {
        const url = process.env.NEXT_PUBLIC_API_URL;
        return url && url.startsWith('http') ? new URL(url).origin : null;
      } catch { return null; }
    })();
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob:",
      `connect-src 'self'${apiOrigin ? ` ${apiOrigin}` : ''}`,
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ');
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Content-Security-Policy', value: csp },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
        ],
      },
    ];
  },
  async rewrites() {
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1')
      .replace('/api/v1', '');
    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiBase}/api/v1/:path*`,
      },
    ];
  },
};

module.exports = withPWA(nextConfig);
