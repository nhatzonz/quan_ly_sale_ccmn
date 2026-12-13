-- Thưởng công ty trả cho chủ nhóm
-- CreateTable
CREATE TABLE "CompanyBonus" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "month" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "note" TEXT,
    "receivedAt" DATETIME,
    "createdById" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "CompanyBonus_month_idx" ON "CompanyBonus"("month");

-- CreateIndex
CREATE INDEX "CompanyBonus_receivedAt_idx" ON "CompanyBonus"("receivedAt");
