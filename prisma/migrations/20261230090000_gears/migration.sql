-- CreateEnum
CREATE TYPE "gear_reason" AS ENUM ('daily_log');

-- CreateTable
CREATE TABLE "gear_awards" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "amount" INTEGER NOT NULL,
    "reason" "gear_reason" NOT NULL,
    "awarded_on" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gear_awards_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "gear_awards_user_id_reason_awarded_on_key" ON "gear_awards"("user_id", "reason", "awarded_on");

-- AddForeignKey
ALTER TABLE "gear_awards" ADD CONSTRAINT "gear_awards_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Written by hand: Prisma has no syntax for this.
ALTER TABLE "gear_awards" ADD CONSTRAINT "gear_awards_amount_check" CHECK ("amount" > 0);
