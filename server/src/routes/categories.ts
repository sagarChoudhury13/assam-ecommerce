import { Router } from "express";
import { errorHandler } from "../controller/error-wrapper.ts";
import {
  createCategory,
  deleteCategory,
  getCategoryBySlug,
  listCategories,
  updateCategory,
} from "../controller/categories.ts";
import { authMiddleware, optionalAuthMiddleware } from "../middleware/auth.ts";
import adminMiddleware from "../middleware/admin.ts";

const categoryRoutes: Router = Router();

categoryRoutes.post("/", [authMiddleware, adminMiddleware], errorHandler(createCategory));

categoryRoutes.put("/:id", [authMiddleware, adminMiddleware], errorHandler(updateCategory));

categoryRoutes.delete("/:id", [authMiddleware, adminMiddleware], errorHandler(deleteCategory));

categoryRoutes.get("/", optionalAuthMiddleware, errorHandler(listCategories));

categoryRoutes.get("/slug/:slug", optionalAuthMiddleware, errorHandler(getCategoryBySlug));

export default categoryRoutes;
