-- Cleanup: null out default-address pointers that are dangling (address
-- deleted) or cross-user (points at another user's address). The app
-- should never have produced these, but without FKs it could.
UPDATE "users" AS u
SET "defaultShippingAddress" = NULL
WHERE u."defaultShippingAddress" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "addresses" a
    WHERE a.id = u."defaultShippingAddress" AND a."userId" = u.id
  );

UPDATE "users" AS u
SET "defaultBillingAddress" = NULL
WHERE u."defaultBillingAddress" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "addresses" a
    WHERE a.id = u."defaultBillingAddress" AND a."userId" = u.id
  );

-- AlterTable: enforce that defaults reference real addresses, and clear
-- the pointer automatically if that address is ever deleted.
ALTER TABLE "users" ADD CONSTRAINT "users_defaultShippingAddress_fkey" FOREIGN KEY ("defaultShippingAddress") REFERENCES "addresses"(id) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "users" ADD CONSTRAINT "users_defaultBillingAddress_fkey" FOREIGN KEY ("defaultBillingAddress") REFERENCES "addresses"(id) ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "users_defaultShippingAddress_idx" ON "users"("defaultShippingAddress");

CREATE INDEX "users_defaultBillingAddress_idx" ON "users"("defaultBillingAddress");
