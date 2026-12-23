import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: {
      // Lab result uploads go through Server Actions; 12mb gives headroom
      // over the 10 MB per-file limit enforced in the diagnostics service.
      bodySizeLimit: "12mb",
    },
  },
};

export default nextConfig;
