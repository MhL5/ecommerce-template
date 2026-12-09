-- CreateTable
CREATE TABLE "sms_code_request" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "mobile" TEXT NOT NULL,
    "ip" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sms_code_request_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sms_code_request_mobile_created_at_idx" ON "sms_code_request"("mobile", "created_at");

-- CreateIndex
CREATE INDEX "sms_code_request_ip_created_at_idx" ON "sms_code_request"("ip", "created_at");

-- CreateIndex
CREATE INDEX "sms_code_request_created_at_idx" ON "sms_code_request"("created_at");

