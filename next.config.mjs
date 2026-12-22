import bundleAnalyzer from "@next/bundle-analyzer";

/**
 * Static security headers. The Content-Security-Policy (which carries the
 * per-request nonce and the `frame-ancestors` directive), Referrer-Policy and
 * Permissions-Policy are set in `middleware.ts` so each header is defined once.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
];

const withBundleAnalyzer = bundleAnalyzer({ enabled: process.env.ANALYZE === "true" });

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  webpack: (config) => {
    // stellar-sdk references optional Node modules that are never used in the browser.
    config.resolve.fallback = { ...config.resolve.fallback, fs: false, net: false, tls: false };
    return config;
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default withBundleAnalyzer(nextConfig);