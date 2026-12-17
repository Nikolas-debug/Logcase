// Cloudflare R2 (S3 API). Server only: uses the R2_* secrets.
// Object keys are <shop>/<kind>/<uuid>.webp: the shop prefix keeps the bucket filterable per tenant.
import { AwsClient } from "aws4fetch";

type Meta = { shop: string; kind: "product" | "slide" | "logo" };

// Built on first use: AwsClient throws without keys, and next build imports this module without them.
let client: AwsClient | undefined;
const r2 = () => (client ??= new AwsClient({ service: "s3", region: "auto", accessKeyId: process.env.R2_ACCESS_KEY_ID!, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY! }));
const objectUrl = (key: string) => `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${process.env.R2_BUCKET}/${key}`;
const newKey = ({ shop, kind }: Meta) => `${shop}/${kind}/${crypto.randomUUID()}.webp`;

async function send(key: string, init: RequestInit) {
  const r = await r2().fetch(objectUrl(key), init);
  if (!r.ok) throw new Error(`R2 ${init.method} ${key}: ${r.status} ${await r.text()}`);
}

// Presigned URL the browser PUTs the webp to (Content-Type is signed, so it must be image/webp).
// Caller must check the session owns meta.shop.
export async function createUpload(meta: Meta): Promise<{ id: string; uploadURL: string }> {
  const id = newKey(meta);
  const req = new Request(`${objectUrl(id)}?X-Amz-Expires=600`, { method: "PUT", headers: { "Content-Type": "image/webp" } });
  const signed = await r2().sign(req, { aws: { signQuery: true, allHeaders: true } });
  return { id, uploadURL: signed.url };
}

// A key createUpload made for this shop; stops a shop from pointing at another shop's photos.
export const isShopImage = (slug: string, id: string) => id.startsWith(`${slug}/`) && /^[\w-]+\/(product|slide|logo)\/[\w-]{8,100}\.webp$/.test(id);

// Server-side upload, used by the migration script.
export async function uploadFile(file: Blob, meta: Meta): Promise<{ id: string }> {
  const id = newKey(meta);
  await send(id, { method: "PUT", body: file, headers: { "Content-Type": file.type || "image/webp" } });
  return { id };
}

export const deleteImage = (id: string) => send(id, { method: "DELETE" });
