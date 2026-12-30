import type { Request } from "express";
import multer from "multer";

// Configure Multer to use memory storage: the buffer is re-encoded by
// Sharp and uploaded to Vercel Blob by config/storage.ts.
const storage = multer.memoryStorage();

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

const imageFileFilter: multer.Options["fileFilter"] = (_req, file, cb) => {
  if (ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`Unsupported image type: ${file.mimetype}. Use JPEG, PNG, WebP or AVIF.`));
  }
};

// Capped below Vercel Functions' 4.5 MB request-body limit (with room
// for multipart overhead): larger photos are rejected before Multer runs.
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export const upload = multer({
  storage,
  limits: { fileSize: MAX_IMAGE_BYTES, files: 6 },
  fileFilter: imageFileFilter,
});

/**
 * Collect uploaded files from the product routes, which accept the
 * legacy single `image` field and/or a multi-file `images` field
 * (gallery). Order: `image` first (the primary), then `images[]`.
 */
export function getUploadedFiles(req: Request): Express.Multer.File[] {
  const files = (req as any).files as
    | Express.Multer.File[]
    | Record<string, Express.Multer.File[]>
    | undefined;

  if (Array.isArray(files)) return files;
  if (files && typeof files === "object") {
    return [...(files.image ?? []), ...(files.images ?? [])];
  }
  return req.file ? [req.file] : [];
}
