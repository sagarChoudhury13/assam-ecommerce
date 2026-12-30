import type { Response } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.ts";
import { cartSchema, changeQuantitySchema } from "../schema/cart.ts";
import { UnprocessableEntity } from "../exception/validation.ts";
import { ErrorCode } from "../exception/root.ts";
import { prismaClient } from "../db/prisma.ts";
import { NotFoundException } from "../exception/not-found.ts";
import { ConflictException } from "../exception/conflict.ts";

export const addItemToCart = async (req: AuthenticatedRequest, res: Response) => {
    const validateData = cartSchema.safeParse(req.body);
    if (!validateData.success) {
        throw new UnprocessableEntity("Inputs missing", ErrorCode.UNPROCESSABLE_ENTITY, validateData.error.issues);
    }

    const requested = validateData.data.quantity;

    // Stock check and upsert in one transaction: POST /cart increments
    // the quantity of an existing row (@@unique([userId, productId])
    // guarantees at most one row; upsert makes the add atomic), but
    // never beyond the product's stockQuantity. Order creation is the
    // hard, oversell-proof guard; this is the early, friendly one.
    const cartItem = await prismaClient.$transaction(async (tx) => {
        const product = await tx.products.findFirst({
            where: { id: validateData.data.productId, isActive: true },
        });
        if (!product) {
            throw new NotFoundException("Product not found", ErrorCode.PRODUCT_NOT_FOUND);
        }

        const existing = await tx.cart.findUnique({
            where: { userId_productId: { userId: req.user!.id, productId: product.id } },
            select: { quantity: true },
        });
        const desired = (existing?.quantity ?? 0) + requested;
        if (desired > product.stockQuantity) {
            throw new ConflictException(
                `Only ${product.stockQuantity} in stock for ${product.name}`,
                ErrorCode.CONFLICT
            );
        }

        return tx.cart.upsert({
            where: {
                userId_productId: {
                    userId: req.user!.id,
                    productId: product.id,
                },
            },
            create: {
                userId: req.user!.id,
                productId: product.id,
                quantity: requested
            },
            update: {
                quantity: { increment: requested },
            },
        });
    });
    return res.json(cartItem);
}

export const deleteCart = async (req: AuthenticatedRequest, res: Response) => {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
        throw new NotFoundException("Product not found in cart", ErrorCode.PRODUCT_NOT_FOUND);
    }

    const { count } = await prismaClient.cart.deleteMany({
        where: {
            productId,
            userId: req.user!.id,
        },
    });
    if (count === 0) {
        throw new NotFoundException("Product not found in cart", ErrorCode.PRODUCT_NOT_FOUND);
    }
    res.json({ success: true });
}

export const changeQuantity = async (req: AuthenticatedRequest, res: Response) => {
    const validateData = changeQuantitySchema.safeParse(req.body);
    if (!validateData.success) {
        throw new UnprocessableEntity("Quantity missing", ErrorCode.UNPROCESSABLE_ENTITY, validateData.error.issues);
    }

    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
        throw new NotFoundException("Product not found in cart", ErrorCode.PRODUCT_NOT_FOUND);
    }

    const desired = validateData.data.quantity;

    const updatedCart = await prismaClient.$transaction(async (tx) => {
        const product = await tx.products.findUnique({
            where: { id: productId },
            select: { name: true, stockQuantity: true, isActive: true },
        });
        if (!product) {
            throw new NotFoundException("Product not found in cart", ErrorCode.PRODUCT_NOT_FOUND);
        }
        if (!product.isActive || desired > product.stockQuantity) {
            throw new ConflictException(
                `Only ${product.isActive ? product.stockQuantity : 0} in stock for ${product.name}`,
                ErrorCode.CONFLICT
            );
        }

        const { count } = await tx.cart.updateMany({
            where: { productId, userId: req.user!.id },
            data: { quantity: desired }
        });
        if (count === 0) {
            throw new NotFoundException("Product not found in cart", ErrorCode.PRODUCT_NOT_FOUND);
        }

        // Return the updated row (with product) so clients can reconcile
        // local state from the server instead of trusting an optimistic guess.
        return tx.cart.findFirst({
            where: { productId, userId: req.user!.id },
            include: { products: true }
        });
    });

    res.json(updatedCart);
}

export const getCart = async (req: AuthenticatedRequest, res: Response) => {
    const cart = await prismaClient.cart.findMany({
        where: { userId: req.user!.id },
        include: { products: true }
    });
    res.json(cart);
}
