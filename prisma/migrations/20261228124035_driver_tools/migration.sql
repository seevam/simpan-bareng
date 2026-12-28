-- CreateEnum
CREATE TYPE "service_item" AS ENUM ('engine_oil', 'gear_oil', 'spark_plug', 'air_filter', 'brake_pads', 'v_belt');

-- AlterTable
ALTER TABLE "driver_settings" ADD COLUMN     "km_per_ride_tenths" INTEGER NOT NULL DEFAULT 50,
ADD COLUMN     "odometer_date" DATE;

-- Drivers who are already set up: their reading dates from setup, in Jakarta time.
UPDATE "driver_settings" SET "odometer_date" = ("created_at" AT TIME ZONE 'Asia/Jakarta')::date;
ALTER TABLE "driver_settings" ALTER COLUMN "odometer_date" SET NOT NULL;
ALTER TABLE "driver_settings" ADD CONSTRAINT "driver_settings_km_per_ride_check" CHECK ("km_per_ride_tenths" BETWEEN 10 AND 250);

-- AlterTable
ALTER TABLE "expenses" ADD COLUMN     "service_item" "service_item";

-- CreateTable
CREATE TABLE "service_plans" (
    "user_id" UUID NOT NULL,
    "item" "service_item" NOT NULL,
    "interval_km" INTEGER NOT NULL,
    "done_km" INTEGER,

    CONSTRAINT "service_plans_pkey" PRIMARY KEY ("user_id","item")
);

-- CreateTable
CREATE TABLE "push_subscriptions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "last_sent_on" DATE,
    "last_service_on" DATE,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "push_subscriptions_endpoint_key" ON "push_subscriptions"("endpoint");

-- CreateIndex
CREATE INDEX "push_subscriptions_user_id_idx" ON "push_subscriptions"("user_id");

-- AddForeignKey
ALTER TABLE "service_plans" ADD CONSTRAINT "service_plans_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Written by hand: Prisma has no syntax for these.
ALTER TABLE "service_plans" ADD CONSTRAINT "service_plans_interval_check" CHECK ("interval_km" > 0);
ALTER TABLE "service_plans" ADD CONSTRAINT "service_plans_done_check" CHECK ("done_km" >= 0);

-- The consent note changed with these features. 1 is the first version; the app asks again below 2.
ALTER TABLE "users" ADD COLUMN "consent_version" INTEGER NOT NULL DEFAULT 1;
