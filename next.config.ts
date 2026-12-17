import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Photos come from R2 via Cloudflare transformations once the image origin is configured.
  // Every width is a unique transformation (Free plan: 5.000/month), so keep these lists short.
  ...(process.env.NEXT_PUBLIC_IMG_ORIGIN && {
    images: { loader: "custom", loaderFile: "./lib/image-loader.ts", deviceSizes: [640, 828, 1200, 1920], imageSizes: [48, 96, 128, 256] },
  }),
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
