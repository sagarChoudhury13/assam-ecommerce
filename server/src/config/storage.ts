import { put, del } from "@vercel/blob";
import sharp from "sharp";
import { BLOB_READ_WRITE_TOKEN } from "../secrets.ts";

export interface UploadedImage {
  url: string;
  pathname: string;
  contentType: string;
}

function requireToken(): string {
  if (!BLOB_READ_WRITE_TOKEN) {
    throw new Error(
      "Image storage is not configured: set BLOB_READ_WRITE_TOKEN in server/.env (Vercel dashboard → Storage → Blob store → read-write token)."
    );
  }
  return BLOB_READ_WRITE_TOKEN;
}

/**
 * Re-encode an uploaded photo to an optimized WebP (max 2000px wide,
 * EXIF stripped by Sharp) and store it in Vercel Blob under a unique
 * pathname. Blob is storage-only — there are no Cloudinary-style
 * delivery transforms — so optimization happens here, at upload time.
 * Unique pathnames make every blob immutable, which keeps CDN/browser
 * caching safe.
 */
export async function uploadProductImage(
  buffer: Buffer,
  folder = "products"
): Promise<UploadedImage> {
  const token = requireToken();

  const processed = await sharp(buffer)
    .rotate()
    .resize({ width: 2000, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();

  const pathname = `${folder}/${crypto.randomUUID()}.webp`;
  const blob = await put(pathname, processed, {
    access: "public",
    token,
    contentType: "image/webp",
    addRandomSuffix: false,
  });

  return { url: blob.url, pathname: blob.pathname, contentType: blob.contentType };
}

/** True for URLs served from a Vercel Blob public store. */
export function isBlobUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    return new URL(value).hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}

/**
 * Best-effort deletion of a stored image by pathname (preferred) or
 * public URL. External URLs (seeded placeholders) are left alone.
 * Failures are logged, never thrown: callers invoke this after the
 * database row is already gone/updated, so a storage failure must not
 * turn a successful request into a reported failure.
 */
export async function deleteProductImage(
  pathnameOrUrl: string | null | undefined
): Promise<void> {
  if (!pathnameOrUrl) return;
  if (!isBlobUrl(pathnameOrUrl) && pathnameOrUrl.includes("://")) return;
  try {
    await del(pathnameOrUrl, { token: requireToken() });
  } catch (err) {
    console.error(`Failed to delete stored image ${pathnameOrUrl}:`, err);
  }
}
