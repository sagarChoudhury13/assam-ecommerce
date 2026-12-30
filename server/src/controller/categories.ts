import type { Response } from "express";
import { prismaClient } from "../db/prisma.ts";
import { categorySchema, updateCategorySchema } from "../schema/categories.ts";
import { UnprocessableEntity } from "../exception/validation.ts";
import { NotFoundException } from "../exception/not-found.ts";
import { ErrorCode } from "../exception/root.ts";
import { ConflictException } from "../exception/conflict.ts";
import type { AuthenticatedRequest } from "../middleware/auth.ts";
import { uniqueCategorySlug } from "../lib/slug.ts";

const categoryInclude = { _count: { select: { products: true } } };

export const listCategories = async (req: AuthenticatedRequest, res: Response) => {
  const includeInactive = req.query.includeInactive === "true" && req.user?.role === "ADMIN";
  const categories = await prismaClient.category.findMany({
    where: includeInactive ? {} : { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: categoryInclude,
  });
  res.json(categories);
};

export const getCategoryBySlug = async (req: AuthenticatedRequest, res: Response) => {
  const category = await prismaClient.category.findUnique({
    where: { slug: String(req.params.slug) },
    include: categoryInclude,
  });
  if (!category || (!category.isActive && req.user?.role !== "ADMIN")) {
    throw new NotFoundException("Category not found", ErrorCode.RESOURCE_NOT_FOUND);
  }
  res.json(category);
};

export const createCategory = async (req: AuthenticatedRequest, res: Response) => {
  const validated = categorySchema.safeParse(req.body);
  if (!validated.success) {
    throw new UnprocessableEntity("Invalid category", ErrorCode.UNPROCESSABLE_ENTITY, validated.error.issues);
  }
  const slug = await uniqueCategorySlug(validated.data.name);
  const category = await prismaClient.category.create({
    data: {
      ...validated.data,
      slug,
      sortOrder: validated.data.sortOrder ?? 0,
      isActive: validated.data.isActive ?? true,
    },
    include: categoryInclude,
  });
  res.status(201).json(category);
};

export const updateCategory = async (req: AuthenticatedRequest, res: Response) => {
  const categoryId = Number(req.params.id);
  const existing = await prismaClient.category.findUnique({ where: { id: categoryId } });
  if (!existing) {
    throw new NotFoundException("Category not found", ErrorCode.RESOURCE_NOT_FOUND);
  }
  const validated = updateCategorySchema.safeParse(req.body);
  if (!validated.success || Object.keys(validated.data).length === 0) {
    throw new UnprocessableEntity("Invalid category update", ErrorCode.UNPROCESSABLE_ENTITY, validated.error?.issues ?? []);
  }
  // Slug is immutable once published (stable storefront URLs).
  const category = await prismaClient.category.update({
    where: { id: categoryId },
    data: validated.data,
    include: categoryInclude,
  });
  res.json(category);
};

export const deleteCategory = async (req: AuthenticatedRequest, res: Response) => {
  const categoryId = Number(req.params.id);
  const existing = await prismaClient.category.findUnique({ where: { id: categoryId } });
  if (!existing) {
    throw new NotFoundException("Category not found", ErrorCode.RESOURCE_NOT_FOUND);
  }
  const productCount = await prismaClient.products.count({ where: { categoryId } });
  if (productCount > 0) {
    throw new ConflictException(
      "Category still has products; move or archive them first (or set isActive=false)",
      ErrorCode.CONFLICT
    );
  }
  await prismaClient.category.delete({ where: { id: categoryId } });
  res.json({ message: "Category deleted successfully" });
};
