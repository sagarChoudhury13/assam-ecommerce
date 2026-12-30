import type { Request, Response } from "express";
import { prismaClient } from "../db/prisma.ts";
import { adjustStockSchema, productSchema, updateProductSchema } from "../schema/products.ts";
import { UnprocessableEntity } from "../exception/validation.ts";
import { NotFoundException } from "../exception/not-found.ts";
import { ErrorCode } from "../exception/root.ts";
import type { AuthenticatedRequest } from "../middleware/auth.ts";
import { deleteProductImage, uploadProductImage, type UploadedImage } from "../config/storage.ts";
import { getUploadedFiles } from "../middleware/upload.ts";
import { BadRequestException } from "../exception/bad-request.ts";
import { ConflictException } from "../exception/conflict.ts";
import { parsePagination } from "../lib/pagination.ts";
import { skuForProduct, uniqueProductSlug } from "../lib/slug.ts";

const productInclude = {
  category: true,
  images: { orderBy: { sortOrder: "asc" as const } },
};

const ADMIN = (req: AuthenticatedRequest) => req.user?.role === "ADMIN";

async function uploadAll(files: Express.Multer.File[], folder: string): Promise<UploadedImage[]> {
  const uploaded: UploadedImage[] = [];
  for (const file of files) {
    uploaded.push(await uploadProductImage(file.buffer, `products/${folder}`));
  }
  return uploaded;
}

async function deleteUploads(uploaded: UploadedImage[]): Promise<void> {
  await Promise.allSettled(uploaded.map((u) => deleteProductImage(u.pathname)));
}

async function requireCategory(categoryId: number) {
  const category = await prismaClient.category.findUnique({ where: { id: categoryId } });
  if (!category) {
    throw new NotFoundException("Category not found", ErrorCode.RESOURCE_NOT_FOUND);
  }
  return category;
}

function assertCompareAtPrice(price: number, compareAtPrice: number | null | undefined) {
  if (compareAtPrice !== undefined && compareAtPrice !== null && compareAtPrice < price) {
    throw new UnprocessableEntity(
      "compareAtPrice must be greater than or equal to price",
      ErrorCode.UNPROCESSABLE_ENTITY,
      []
    );
  }
}

export const createProduct = async (req: Request, res: Response) => {
  const response = productSchema.safeParse(req.body);
  if (!response.success) {
    throw new UnprocessableEntity("req validate fail", ErrorCode.UNPROCESSABLE_ENTITY, response.error.issues);
  }

  const files = getUploadedFiles(req);
  if (files.length === 0) {
    throw new BadRequestException("Product image is required", ErrorCode.IMAGE_FILE_INVALID);
  }

  const data = response.data;
  const category = await requireCategory(data.categoryId);
  assertCompareAtPrice(data.price, data.compareAtPrice);
  const slug = await uniqueProductSlug(data.name);

  const uploaded = await uploadAll(files, slug);
  const openingStock = data.stockQuantity ?? 0;

  let created;
  try {
    created = await prismaClient.$transaction(async (tx) => {
      // SKU embeds the autoincrement id, so insert with a temporary SKU
      // then rewrite it inside the same transaction (never visible).
      const product = await tx.products.create({
        data: {
          name: data.name,
          slug,
          sku: `TMP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          price: data.price,
          compareAtPrice: data.compareAtPrice,
          tags: Array.isArray(data.tags) ? data.tags.join(",") : data.tags,
          description: data.description,
          shortStory: data.shortStory,
          material: data.material,
          originDistrict: data.originDistrict,
          care: data.care,
          categoryId: data.categoryId,
          image_url: uploaded[0]!.url,
          stockQuantity: openingStock,
          lowStockThreshold: data.lowStockThreshold ?? 3,
          isFeatured: data.isFeatured ?? false,
          isActive: data.isActive ?? true,
          images: {
            create: uploaded.map((u, i) => ({ url: u.url, pathname: u.pathname, sortOrder: i })),
          },
          ...(openingStock > 0
            ? {
                stockMovements: {
                  create: { quantityDelta: openingStock, reason: "RESTOCK" as const, note: "Opening stock" },
                },
              }
            : {}),
        },
      });
      return tx.products.update({
        where: { id: product.id },
        data: { sku: skuForProduct(category.slug, product.id) },
        include: productInclude,
      });
    });
  } catch (err: any) {
    // Don't orphan just-uploaded images on a database failure.
    await deleteUploads(uploaded);
    if (err?.code === "P2002") {
      throw new ConflictException("A product with this slug or SKU already exists", ErrorCode.CONFLICT);
    }
    throw err;
  }

  return res.status(201).json(created);
};

export const updateProduct = async (req: AuthenticatedRequest, res: Response) => {
  const productId = Number(req.params.id);
  const existing = await prismaClient.products.findUnique({
    where: { id: productId },
    include: { images: { orderBy: { sortOrder: "asc" } } },
  });
  if (!existing) {
    throw new NotFoundException("Product Unavailable", ErrorCode.PRODUCT_NOT_FOUND);
  }

  const validated = updateProductSchema.safeParse(req.body);
  if (!validated.success) {
    throw new UnprocessableEntity("Invalid product update", ErrorCode.UNPROCESSABLE_ENTITY, validated.error.issues);
  }

  const files = getUploadedFiles(req);
  if (files.length === 0 && Object.keys(validated.data).length === 0) {
    throw new UnprocessableEntity("No valid fields to update", ErrorCode.UNPROCESSABLE_ENTITY, []);
  }

  if (validated.data.categoryId !== undefined) {
    await requireCategory(validated.data.categoryId);
  }
  assertCompareAtPrice(
    validated.data.price ?? Number(existing.price),
    validated.data.compareAtPrice ?? (existing.compareAtPrice ? Number(existing.compareAtPrice) : undefined)
  );

  const uploaded = files.length > 0 ? await uploadAll(files, existing.slug) : [];
  const oldPrimary = existing.images[0];

  // stockQuantity is deliberately NOT updatable here: stock may only
  // change through PATCH /products/:id/stock so every change is ledgered.
  const { tags, stockQuantity: _stock, ...rest } = validated.data;
  const maxSort = existing.images.reduce((m, img) => Math.max(m, img.sortOrder), -1);

  let updated;
  try {
    updated = await prismaClient.products.update({
      where: { id: productId },
      data: {
        ...rest,
        ...(tags !== undefined ? { tags: Array.isArray(tags) ? tags.join(",") : tags } : {}),
        ...(uploaded.length > 0
          ? {
              image_url: uploaded[0]!.url,
              images: {
                create: uploaded.map((u, i) => ({
                  url: u.url,
                  pathname: u.pathname,
                  // New primary takes the old primary's gallery slot.
                  sortOrder: i === 0 && oldPrimary ? oldPrimary.sortOrder : maxSort + i + 1,
                })),
              },
            }
          : {}),
      },
      include: productInclude,
    });
  } catch (err) {
    await deleteUploads(uploaded);
    throw err;
  }

  // New image(s) saved: retire the previous primary (row + blob) now
  // that the database no longer references it.
  if (uploaded.length > 0 && oldPrimary) {
    await prismaClient.productImage.delete({ where: { id: oldPrimary.id } }).catch(() => {});
    await deleteProductImage(oldPrimary.pathname ?? existing.image_url);
  } else if (uploaded.length > 0) {
    await deleteProductImage(existing.image_url);
  }

  return res.json(updated);
};

export const deleteProduct = async (req: Request, res: Response) => {
  const productId = Number(req.params.id);
  if (!Number.isInteger(productId) || productId <= 0) {
    throw new NotFoundException("Product Unavailable", ErrorCode.PRODUCT_NOT_FOUND);
  }

  const product = await prismaClient.products.findUnique({
    where: { id: productId },
    include: { images: true },
  });
  if (!product) {
    throw new NotFoundException("Product Unavailable", ErrorCode.PRODUCT_NOT_FOUND);
  }

  // Refuse to delete a product that carts/orders/stock history still
  // reference (FKs are RESTRICT); surface a clear 409. Archive instead
  // via isActive=false.
  const [cartCount, orderCount, movementCount] = await Promise.all([
    prismaClient.cart.count({ where: { productId } }),
    prismaClient.orderProduct.count({ where: { productId } }),
    prismaClient.stockMovement.count({ where: { productId } }),
  ]);
  if (cartCount + orderCount > 0) {
    throw new ConflictException("Product is referenced by carts or orders and cannot be deleted", ErrorCode.CONFLICT);
  }
  if (movementCount > 0) {
    throw new ConflictException(
      "Product has stock history and cannot be deleted; set isActive=false to archive it",
      ErrorCode.CONFLICT
    );
  }

  const deletedProduct = await prismaClient.products.delete({ where: { id: productId } });

  // Best-effort blob cleanup after the row is gone (Cascade removed the
  // product_images rows). Storage failures must not fail the request.
  const stored = new Set<string>();
  for (const img of product.images) if (img.pathname) stored.add(img.pathname);
  if (product.image_url) stored.add(product.image_url);
  if (product.images.length === 0 && product.image_url) {
    // Legacy product whose only image is image_url.
  }
  await Promise.allSettled([...stored].map((s) => deleteProductImage(s)));

  res.json({ message: "Product deleted successfully", deletedProduct });
};

export const listProducts = async (req: AuthenticatedRequest, res: Response) => {
  const and: any[] = [];

  // Inactive products are hidden from the storefront; admins may opt in.
  const includeInactive = req.query.includeInactive === "true" && ADMIN(req);
  if (!includeInactive) and.push({ isActive: true });

  // `tags` is a comma-joined String column, so filter with contains
  // (array operators like has/hasSome would throw a Prisma validation error).
  if (req.query.tag) {
    and.push({ tags: { contains: String(req.query.tag), mode: "insensitive" as const } });
  }
  if (req.query.tags) {
    const tagsArray = String(req.query.tags).split(",").map((t) => t.trim()).filter(Boolean);
    if (tagsArray.length > 0) {
      and.push({ OR: tagsArray.map((t) => ({ tags: { contains: t, mode: "insensitive" as const } })) });
    }
  }
  if (req.query.category) {
    and.push({ category: { slug: String(req.query.category) } });
  }
  if (req.query.categoryId) {
    const categoryId = Number(req.query.categoryId);
    if (Number.isInteger(categoryId) && categoryId > 0) and.push({ categoryId });
  }
  if (req.query.featured === "true") and.push({ isFeatured: true });
  if (req.query.inStock === "true") and.push({ stockQuantity: { gt: 0 } });

  const whereClause = and.length > 0 ? { AND: and } : {};

  const sort = req.query.sort as string;
  let orderByClause: any[] = [{ createdAt: "desc" }, { id: "desc" }];
  if (sort === "oldest") orderByClause = [{ createdAt: "asc" }, { id: "asc" }];
  if (sort === "price_asc") orderByClause = [{ price: "asc" }, { id: "desc" }];
  if (sort === "price_desc") orderByClause = [{ price: "desc" }, { id: "desc" }];

  const count = await prismaClient.products.count({ where: whereClause });
  const { skip, take } = parsePagination(req.query, 12);

  const products = await prismaClient.products.findMany({
    skip,
    take,
    where: whereClause,
    orderBy: orderByClause,
    include: productInclude,
  });

  res.json({ count, data: products });
};

export const getProductById = async (req: AuthenticatedRequest, res: Response) => {
  const productId = Number(req.params.id);
  if (!Number.isInteger(productId) || productId <= 0) {
    throw new NotFoundException("Product Unavailable", ErrorCode.PRODUCT_NOT_FOUND);
  }
  const product = await prismaClient.products.findUnique({
    where: { id: productId },
    include: productInclude,
  });
  if (!product || (!product.isActive && !ADMIN(req))) {
    throw new NotFoundException("Product Unavailable", ErrorCode.PRODUCT_NOT_FOUND);
  }
  res.json(product);
};

export const getProductBySlug = async (req: AuthenticatedRequest, res: Response) => {
  const product = await prismaClient.products.findUnique({
    where: { slug: String(req.params.slug) },
    include: productInclude,
  });
  if (!product || (!product.isActive && !ADMIN(req))) {
    throw new NotFoundException("Product Unavailable", ErrorCode.PRODUCT_NOT_FOUND);
  }
  res.json(product);
};

/**
 * Admin stock adjustment: set an absolute quantity. The change is
 * written to the stock ledger in the same transaction, guarded by the
 * previous quantity so concurrent adjustments can't silently diverge.
 */
export const adjustStock = async (req: AuthenticatedRequest, res: Response) => {
  const productId = Number(req.params.id);
  const validated = adjustStockSchema.safeParse(req.body);
  if (!validated.success) {
    throw new UnprocessableEntity("Invalid stock adjustment", ErrorCode.UNPROCESSABLE_ENTITY, validated.error.issues);
  }

  const updated = await prismaClient.$transaction(async (tx) => {
    const product = await tx.products.findUnique({ where: { id: productId } });
    if (!product) {
      throw new NotFoundException("Product Unavailable", ErrorCode.PRODUCT_NOT_FOUND);
    }
    const next = validated.data.stockQuantity;
    if (next === product.stockQuantity) return product;

    const { count } = await tx.products.updateMany({
      where: { id: productId, stockQuantity: product.stockQuantity },
      data: { stockQuantity: next },
    });
    if (count === 0) {
      throw new ConflictException("Stock changed concurrently; please retry", ErrorCode.CONFLICT);
    }
    await tx.stockMovement.create({
      data: {
        productId,
        quantityDelta: next - product.stockQuantity,
        reason: "ADJUSTMENT",
        note: validated.data.note,
        createdById: req.user!.id,
      },
    });
    return tx.products.findUniqueOrThrow({ where: { id: productId }, include: productInclude });
  });

  res.json(updated);
};

/** Admin: active products at or below their low-stock threshold. */
export const listLowStockProducts = async (req: Request, res: Response) => {
  // Column-vs-column comparison isn't expressible in a Prisma where
  // clause; thresholds are tiny, so fetch the lowest-stock actives and
  // filter in memory.
  const candidates = await prismaClient.products.findMany({
    where: { isActive: true },
    orderBy: [{ stockQuantity: "asc" }, { id: "asc" }],
    take: 100,
    include: productInclude,
  });
  res.json(candidates.filter((p) => p.stockQuantity <= p.lowStockThreshold));
};

export const searchItem = async (req: Request, res: Response) => {
  const searchItem = req.query.q?.toString().trim().slice(0, 200);

  if (!searchItem) {
    return res.json([]);
  }

  const { skip } = parsePagination(req.query, 5);

  const retrievedProducts = await prismaClient.products.findMany({
    where: {
      isActive: true,
      OR: [
        { name: { contains: searchItem, mode: "insensitive" } },
        { description: { contains: searchItem, mode: "insensitive" } },
        { shortStory: { contains: searchItem, mode: "insensitive" } },
        { tags: { contains: searchItem, mode: "insensitive" } },
        { sku: { contains: searchItem, mode: "insensitive" } },
      ],
    },
    skip,
    take: 5,
    include: productInclude,
  });
  res.json(retrievedProducts);
};
