-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "language" AS ENUM ('id', 'en');

-- CreateEnum
CREATE TYPE "role" AS ENUM ('driver', 'admin');

-- CreateEnum
CREATE TYPE "bike_type" AS ENUM ('petrol', 'electric');

-- CreateEnum
CREATE TYPE "savings_type" AS ENUM ('add', 'use');

-- CreateEnum
CREATE TYPE "expense_category" AS ENUM ('repair', 'spare_part', 'routine_service', 'fuel', 'other');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "clerk_id" TEXT NOT NULL,
    "name" TEXT,
    "language" "language" NOT NULL DEFAULT 'id',
    "role" "role" NOT NULL DEFAULT 'driver',
    "is_test" BOOLEAN NOT NULL DEFAULT false,
    "consented_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "driver_settings" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "bike_model" TEXT NOT NULL,
    "bike_type" "bike_type" NOT NULL DEFAULT 'petrol',
    "odometer_km" INTEGER NOT NULL,
    "goal_idr" INTEGER NOT NULL,
    "per_ride_idr" INTEGER NOT NULL DEFAULT 3000,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "driver_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "log_date" DATE NOT NULL,
    "rides" INTEGER NOT NULL,
    "earnings_idr" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "savings_entries" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "entry_date" DATE NOT NULL,
    "type" "savings_type" NOT NULL,
    "amount_idr" INTEGER NOT NULL,
    "daily_log_id" UUID,
    "expense_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "savings_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expenses" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "expense_date" DATE NOT NULL,
    "category" "expense_category" NOT NULL,
    "amount_idr" INTEGER NOT NULL,
    "repair_type" TEXT,
    "shop_name" TEXT,
    "odometer_km" INTEGER,
    "note" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feedback" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "message" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "events" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "properties" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_clerk_id_key" ON "users"("clerk_id");

-- CreateIndex
CREATE UNIQUE INDEX "driver_settings_user_id_key" ON "driver_settings"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "daily_logs_user_id_log_date_key" ON "daily_logs"("user_id", "log_date");

-- CreateIndex
CREATE UNIQUE INDEX "savings_entries_daily_log_id_key" ON "savings_entries"("daily_log_id");

-- CreateIndex
CREATE UNIQUE INDEX "savings_entries_expense_id_key" ON "savings_entries"("expense_id");

-- CreateIndex
CREATE INDEX "savings_entries_user_id_entry_date_idx" ON "savings_entries"("user_id", "entry_date");

-- CreateIndex
CREATE INDEX "expenses_user_id_expense_date_idx" ON "expenses"("user_id", "expense_date");

-- CreateIndex
CREATE INDEX "feedback_user_id_idx" ON "feedback"("user_id");

-- CreateIndex
CREATE INDEX "events_user_id_created_at_idx" ON "events"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "events_name_created_at_idx" ON "events"("name", "created_at");

-- AddForeignKey
ALTER TABLE "driver_settings" ADD CONSTRAINT "driver_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_logs" ADD CONSTRAINT "daily_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "savings_entries" ADD CONSTRAINT "savings_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "savings_entries" ADD CONSTRAINT "savings_entries_daily_log_id_fkey" FOREIGN KEY ("daily_log_id") REFERENCES "daily_logs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "savings_entries" ADD CONSTRAINT "savings_entries_expense_id_fkey" FOREIGN KEY ("expense_id") REFERENCES "expenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Rules Prisma cannot express. Keep them when editing later migrations.
ALTER TABLE "driver_settings"
  ADD CONSTRAINT "driver_settings_odometer_check" CHECK ("odometer_km" >= 0),
  ADD CONSTRAINT "driver_settings_goal_check" CHECK ("goal_idr" > 0),
  ADD CONSTRAINT "driver_settings_per_ride_check" CHECK ("per_ride_idr" >= 0);

ALTER TABLE "daily_logs"
  ADD CONSTRAINT "daily_logs_rides_check" CHECK ("rides" >= 0),
  ADD CONSTRAINT "daily_logs_earnings_check" CHECK ("earnings_idr" >= 0);

ALTER TABLE "savings_entries"
  ADD CONSTRAINT "savings_entries_amount_check" CHECK ("amount_idr" > 0),
  -- A daily log only ever adds money and an expense only ever uses it, so an entry cannot have both.
  ADD CONSTRAINT "savings_entries_daily_log_adds_check" CHECK ("daily_log_id" IS NULL OR "type" = 'add'),
  ADD CONSTRAINT "savings_entries_expense_uses_check" CHECK ("expense_id" IS NULL OR "type" = 'use');

ALTER TABLE "expenses"
  ADD CONSTRAINT "expenses_amount_check" CHECK ("amount_idr" > 0),
  ADD CONSTRAINT "expenses_odometer_check" CHECK ("odometer_km" IS NULL OR "odometer_km" >= 0);

ALTER TABLE "feedback"
  ADD CONSTRAINT "feedback_rating_check" CHECK ("rating" BETWEEN 1 AND 5);
