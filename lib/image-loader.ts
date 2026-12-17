"use client";

// next/image loader, enabled in next.config.ts once NEXT_PUBLIC_IMG_ORIGIN is set.
// src is an R2 key (<shop>/<kind>/<uuid>.webp), resized by Cloudflare Images transformations on that zone.
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  // Local files (/brand icons) and admin data: URLs pass through unresized.
  if (src.startsWith("/") || src.startsWith("data:")) return src;
  // shortcut: old Cloudflare Images IDs (no "/") still render until db:migrate-images-r2 has run; drop at step A6.
  if (!src.includes("/")) return `https://imagedelivery.net/${process.env.NEXT_PUBLIC_CF_IMAGES_HASH}/${src}/w=${width},q=${quality ?? 75}`;
  return `${process.env.NEXT_PUBLIC_IMG_ORIGIN}/cdn-cgi/image/width=${width},quality=${quality ?? 75},format=auto/${src}`;
}
