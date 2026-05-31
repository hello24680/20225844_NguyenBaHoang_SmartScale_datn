-- AlterTable: thêm cột seq (nullable) cho weight_records — id chống trùng khi replay cân offline
ALTER TABLE "weight_records" ADD COLUMN "seq" INTEGER;

-- CreateIndex: unique (device_id, seq). Postgres coi mỗi NULL là distinct
-- nên các record live (seq=NULL) KHÔNG bị chặn; chỉ record offline (seq có giá trị) bị ràng buộc duy nhất.
CREATE UNIQUE INDEX "weight_records_device_id_seq_key" ON "weight_records"("device_id", "seq");
