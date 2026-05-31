-- Sync default calibration factor with firmware (CALIBRATION_FACTOR = 20498.12f).
-- Firmware switched the loadcell wiring + factor to positive (audit 25/05);
-- the BE default was still negative, so DB-created devices got the wrong sign.
ALTER TABLE "devices" ALTER COLUMN "cali_factor" SET DEFAULT 20498.12;

-- Fix existing rows still carrying the old negative default.
UPDATE "devices" SET "cali_factor" = 20498.12 WHERE "cali_factor" = -20498.12;
