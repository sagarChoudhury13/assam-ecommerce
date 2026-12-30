import { prismaClient } from "../db/prisma.ts";

/** URL-safe slug: lowercase, alphanumeric words joined with hyphens. */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * First available `base`, `base-2`, `base-3`, ... slug. Slugs must never
 * change once published, so callers generate them only at creation.
 */
export async function uniqueProductSlug(name: string): Promise<string> {
  const base = slugify(name) || "product";
  let candidate = base;
  let suffix = 2;
  while (await prismaClient.products.findUnique({ where: { slug: candidate }, select: { id: true } })) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

export async function uniqueCategorySlug(name: string): Promise<string> {
  const base = slugify(name) || "category";
  let candidate = base;
  let suffix = 2;
  while (await prismaClient.category.findUnique({ where: { slug: candidate }, select: { id: true } })) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

/** Short SKU prefix from a category slug, e.g. "handloom-clothing" -> "HC". */
export function skuPrefixFromSlug(slug: string): string {
  const initials = slug
    .split("-")
    .map((word) => word[0])
    .filter(Boolean)
    .join("")
    .toUpperCase();
  return initials.slice(0, 3) || "ASM";
}

/** Final SKU once the product id exists, e.g. ASM-HC-0042. */
export function skuForProduct(categorySlug: string, id: number): string {
  return `ASM-${skuPrefixFromSlug(categorySlug)}-${String(id).padStart(4, "0")}`;
}
