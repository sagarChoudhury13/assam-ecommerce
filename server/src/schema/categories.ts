import { z } from "zod";

const coerceBool = z
  .union([z.boolean(), z.enum(["true", "false"]), z.number()])
  .transform((v) => v === true || v === "true" || v === 1);

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional(),
  imageUrl: z.string().trim().url().optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
  isActive: coerceBool.optional(),
});

export const updateCategorySchema = categorySchema.partial();
