-- Keep the schema and the migrations in step: the role index is not declared, and the placeholder defaults are not needed.
DROP INDEX "AdminUser_roleKey_idx";
ALTER TABLE "AdminUser" ALTER COLUMN "name" DROP DEFAULT,
ALTER COLUMN "updatedAt" DROP DEFAULT;
