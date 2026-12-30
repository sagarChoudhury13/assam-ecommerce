import { Router } from "express";
import { errorHandler } from "../controller/error-wrapper.ts";
import {
  adjustStock,
  createProduct,
  deleteProduct,
  getProductById,
  getProductBySlug,
  listLowStockProducts,
  listProducts,
  searchItem,
  updateProduct,
} from "../controller/products.ts";
import { authMiddleware, optionalAuthMiddleware } from "../middleware/auth.ts";
import adminMiddleware from "../middleware/admin.ts";
import { upload } from "../middleware/upload.ts";

const productsRoutes: Router = Router();

// Accepts the legacy single `image` field and/or multi-file `images`.
const productImages = upload.fields([
  { name: "image", maxCount: 1 },
  { name: "images", maxCount: 5 },
]);

productsRoutes.post("/", [authMiddleware, adminMiddleware], productImages, errorHandler(createProduct));

productsRoutes.put("/:id", [authMiddleware, adminMiddleware], productImages, errorHandler(updateProduct));

productsRoutes.delete("/:id", [authMiddleware, adminMiddleware], errorHandler(deleteProduct));

// Admin stock adjustment (ledgered) and low-stock dashboard feed.
productsRoutes.patch("/:id/stock", [authMiddleware, adminMiddleware], errorHandler(adjustStock));
productsRoutes.get("/low-stock", [authMiddleware, adminMiddleware], errorHandler(listLowStockProducts));

productsRoutes.get("/", optionalAuthMiddleware, errorHandler(listProducts));

productsRoutes.get("/search", errorHandler(searchItem));

productsRoutes.get("/slug/:slug", optionalAuthMiddleware, errorHandler(getProductBySlug));

productsRoutes.get("/:id", optionalAuthMiddleware, errorHandler(getProductById));

export default productsRoutes;
