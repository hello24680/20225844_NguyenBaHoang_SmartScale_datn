-- AlterTable
ALTER TABLE "devices" ADD COLUMN     "claim_rotated_at" TIMESTAMP(6),
ADD COLUMN     "claim_secret" VARCHAR(64);
