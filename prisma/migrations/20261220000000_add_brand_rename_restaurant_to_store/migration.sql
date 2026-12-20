
-- DropForeignKey
ALTER TABLE "menu_items" DROP CONSTRAINT "menu_items_restaurant_id_fkey";

-- DropForeignKey
ALTER TABLE "restaurants" DROP CONSTRAINT "restaurants_company_id_fkey";

-- DropForeignKey
ALTER TABLE "staff_assignments" DROP CONSTRAINT "staff_assignments_restaurant_id_fkey";

-- DropForeignKey
ALTER TABLE "users" DROP CONSTRAINT "users_selected_restaurant_id_fkey";

-- DropIndex
DROP INDEX "menu_items_restaurant_id_idx";

-- DropIndex
DROP INDEX "staff_assignments_restaurant_id_idx";

-- DropIndex
DROP INDEX "staff_assignments_user_id_restaurant_id_role_key";

-- DropIndex
DROP INDEX "users_selected_restaurant_id_idx";

-- AlterTable
ALTER TABLE "menu_items" DROP COLUMN "restaurant_id",
ADD COLUMN     "store_id" UUID NOT NULL;

-- AlterTable
ALTER TABLE "staff_assignments" DROP COLUMN "restaurant_id",
ADD COLUMN     "store_id" UUID NOT NULL;

-- AlterTable
ALTER TABLE "users" DROP COLUMN "selected_restaurant_id",
ADD COLUMN     "selected_store_id" UUID;

-- DropTable
DROP TABLE "restaurants";

-- CreateTable
CREATE TABLE "brands" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "brands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stores" (
    "id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stores_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "brands_company_id_idx" ON "brands"("company_id");

-- CreateIndex
CREATE UNIQUE INDEX "brands_company_id_name_key" ON "brands"("company_id", "name");

-- CreateIndex
CREATE INDEX "stores_brand_id_idx" ON "stores"("brand_id");

-- CreateIndex
CREATE UNIQUE INDEX "stores_brand_id_name_key" ON "stores"("brand_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "companies_name_key" ON "companies"("name");

-- CreateIndex
CREATE INDEX "menu_items_store_id_idx" ON "menu_items"("store_id");

-- CreateIndex
CREATE INDEX "staff_assignments_store_id_idx" ON "staff_assignments"("store_id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_assignments_user_id_store_id_role_key" ON "staff_assignments"("user_id", "store_id", "role");

-- CreateIndex
CREATE INDEX "users_selected_store_id_idx" ON "users"("selected_store_id");

-- AddForeignKey
ALTER TABLE "brands" ADD CONSTRAINT "brands_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stores" ADD CONSTRAINT "stores_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brands"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_selected_store_id_fkey" FOREIGN KEY ("selected_store_id") REFERENCES "stores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;

