-- AlterTable
ALTER TABLE "devices" ADD COLUMN     "config_pending_since" TIMESTAMP(6),
ADD COLUMN     "config_synced_at" TIMESTAMP(6),
ADD COLUMN     "wifi_pending_since" TIMESTAMP(6),
ADD COLUMN     "wifi_sync_failed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "wifi_synced_at" TIMESTAMP(6);

-- CreateTable
CREATE TABLE "claim_tickets" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "device_id" VARCHAR(100) NOT NULL,
    "expires_at" TIMESTAMP(6) NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "claim_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "claim_tickets_user_id_key" ON "claim_tickets"("user_id");

-- CreateIndex
CREATE INDEX "claim_tickets_device_id_expires_at_idx" ON "claim_tickets"("device_id", "expires_at");

-- AddForeignKey
ALTER TABLE "claim_tickets" ADD CONSTRAINT "claim_tickets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_tickets" ADD CONSTRAINT "claim_tickets_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("device_id") ON DELETE CASCADE ON UPDATE CASCADE;
