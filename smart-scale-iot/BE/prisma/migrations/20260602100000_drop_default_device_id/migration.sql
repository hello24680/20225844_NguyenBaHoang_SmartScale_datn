-- Drop unused column users.default_device_id (chưa từng được đọc/ghi; ý đồ multi-device chưa nối)
ALTER TABLE "users" DROP COLUMN IF EXISTS "default_device_id";
