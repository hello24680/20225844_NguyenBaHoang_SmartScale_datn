-- Persist device health from heartbeat: wifi signal (rssi) + uptime seconds
ALTER TABLE "devices" ADD COLUMN "rssi" INTEGER;
ALTER TABLE "devices" ADD COLUMN "uptime_sec" INTEGER;
