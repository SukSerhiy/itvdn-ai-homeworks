ALTER TABLE "User"
  ADD COLUMN "confirmationDigest" TEXT,
  ADD COLUMN "confirmationExpiresAt" TIMESTAMPTZ,
  ADD COLUMN "emailVerifiedAt" TIMESTAMPTZ;

CREATE UNIQUE INDEX "User_confirmationDigest_key" ON "User"("confirmationDigest");
