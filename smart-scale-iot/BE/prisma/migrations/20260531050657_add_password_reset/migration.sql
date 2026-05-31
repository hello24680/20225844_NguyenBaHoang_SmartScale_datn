-- AlterTable
ALTER TABLE "users" ADD COLUMN     "reset_code" VARCHAR(10),
ADD COLUMN     "reset_code_expires_at" TIMESTAMP(6);
