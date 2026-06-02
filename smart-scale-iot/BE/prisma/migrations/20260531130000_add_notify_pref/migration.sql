-- Add email-notification preference flag to users
ALTER TABLE "users" ADD COLUMN "notify_by_email" BOOLEAN NOT NULL DEFAULT false;
