// Run: npm run db:migrate-images-r2. Copies every image still stored as a Cloudflare Images ID to R2 and
// replaces it with the R2 key. Safe to re-run: migrated rows hold a key with "/", so they are skipped.
// Needs DATABASE_URL, CF_ACCOUNT_ID, CF_IMAGES_TOKEN and the R2_* variables.
import { readFile, writeFile } from "node:fs/promises";
import { and, eq, notLike } from "drizzle-orm";
import { products, slides } from "../modules/catalog/schema.ts";
import { uploadFile } from "../modules/media/r2.ts";
import { shops } from "../modules/tenancy/schema.ts";
import { db } from "./index.ts";
import cloudflare from "./cloudflare-ids.json" with { type: "json" };

const copied = new Map<string, string>(); // Cloudflare ID → R2 key; an image used twice (slide + product) copies once

async function toR2(id: string, shop: string, kind: "product" | "slide" | "logo") {
  let key = copied.get(id);
  if (!key) {
    // The original upload, not a resized variant.
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/images/v1/${id}/blob`, {
      headers: { Authorization: `Bearer ${process.env.CF_IMAGES_TOKEN}` },
    });
    if (!r.ok) throw new Error(`download ${id}: ${r.status} ${await r.text()}`);
    key = (await uploadFile(await r.blob(), { shop, kind })).id;
    copied.set(id, key);
    console.log(`${id} → ${key}`);
  }
  return key;
}

// Cloudflare IDs have no "/"; R2 keys and /public paths do.
for (const shop of await db.select().from(shops)) {
  if (shop.logoImageId && !shop.logoImageId.includes("/")) {
    await db.update(shops).set({ logoImageId: await toR2(shop.logoImageId, shop.slug, "logo") }).where(eq(shops.id, shop.id));
  }
  for (const p of await db.select().from(products).where(and(eq(products.shopId, shop.id), notLike(products.imageId, "%/%")))) {
    await db.update(products).set({ imageId: await toR2(p.imageId, shop.slug, "product") }).where(eq(products.id, p.id));
  }
  for (const s of await db.select().from(slides).where(and(eq(slides.shopId, shop.id), notLike(slides.imageId, "%/%")))) {
    await db.update(slides).set({ imageId: await toR2(s.imageId, shop.slug, "slide") }).where(eq(slides.id, s.id));
  }
}

// Local path → R2 key, so db:seed keeps pointing at the copied photos. Merged so a re-run keeps earlier entries.
const file = new URL("./r2-keys.json", import.meta.url);
const known = JSON.parse(await readFile(file, "utf8").catch(() => "{}"));
const keys = { ...known, ...Object.fromEntries(Object.entries(cloudflare as Record<string, string>).flatMap(([path, id]) => (copied.has(id) ? [[path, copied.get(id)!]] : []))) };
await writeFile(file, JSON.stringify(keys, null, 2) + "\n");
console.log(`done: ${copied.size} images copied, ${Object.keys(keys).length} seed paths mapped`);
await db.$client.end();
