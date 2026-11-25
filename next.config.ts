import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Headless Chromium for PDFs must stay a plain Node dependency (not bundled).
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core"],
  // The Chromium binary is read from disk at runtime; ship it with the PDF functions.
  // Keys are picomatch globs over route paths ("[id]" would be a character class), so match by wildcard.
  outputFileTracingIncludes: {
    "/api/**/pdf": ["./node_modules/@sparticuz/chromium/bin/**/*"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
