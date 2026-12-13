-- Thưởng ngoài: thưởng riêng cho CTV, không gắn với phòng
-- CreateTable
CREATE TABLE "ExtraBonus" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "ctvId" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "note" TEXT,
    "payoutId" INTEGER,
    "createdById" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ExtraBonus_ctvId_fkey" FOREIGN KEY ("ctvId") REFERENCES "Ctv" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ExtraBonus_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "Payout" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ExtraBonus_month_idx" ON "ExtraBonus"("month");

-- CreateIndex
CREATE INDEX "ExtraBonus_ctvId_month_idx" ON "ExtraBonus"("ctvId", "month");

-- CreateIndex
CREATE INDEX "ExtraBonus_payoutId_idx" ON "ExtraBonus"("payoutId");

