-- CreateTable
CREATE TABLE "User" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "ctvId" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT true,
    "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" DATETIME,
    "lastLoginAt" DATETIME,
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_ctvId_fkey" FOREIGN KEY ("ctvId") REFERENCES "Ctv" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Ctv" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "bankName" TEXT,
    "bankAccount" TEXT,
    "bankAccountName" TEXT,
    "deductionBps" INTEGER,
    "isOwner" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "note" TEXT,
    "searchText" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "deletedAt" DATETIME
);

-- CreateTable
CREATE TABLE "Deal" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "ctvId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CHO_CHOT',
    "roomCode" TEXT,
    "address" TEXT NOT NULL,
    "area" TEXT,
    "price" INTEGER NOT NULL,
    "priceText" TEXT,
    "customerPhone" TEXT,
    "customerPhonesExtra" TEXT,
    "customerName" TEXT,
    "viewDate" DATETIME NOT NULL,
    "viewTimeText" TEXT,
    "rawMessage" TEXT,
    "rateBps" INTEGER NOT NULL,
    "deductionBps" INTEGER NOT NULL,
    "isOwnerSnapshot" BOOLEAN NOT NULL DEFAULT false,
    "bonus" INTEGER NOT NULL DEFAULT 0,
    "grossCommission" INTEGER NOT NULL DEFAULT 0,
    "ctvCommission" INTEGER NOT NULL DEFAULT 0,
    "ctvTotal" INTEGER NOT NULL DEFAULT 0,
    "profit" INTEGER NOT NULL DEFAULT 0,
    "commissionReceivedAt" DATETIME,
    "payoutId" INTEGER,
    "note" TEXT,
    "searchText" TEXT NOT NULL DEFAULT '',
    "createdById" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "deletedAt" DATETIME,
    CONSTRAINT "Deal_ctvId_fkey" FOREIGN KEY ("ctvId") REFERENCES "Ctv" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Deal_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "Payout" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Payout" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "ctvId" INTEGER NOT NULL,
    "paidAt" DATETIME NOT NULL,
    "amount" INTEGER NOT NULL,
    "note" TEXT,
    "createdById" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Payout_ctvId_fkey" FOREIGN KEY ("ctvId") REFERENCES "Ctv" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ViewPolicy" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "ctvId" INTEGER,
    "showRoomCode" BOOLEAN NOT NULL DEFAULT true,
    "showAddress" BOOLEAN NOT NULL DEFAULT true,
    "showPrice" BOOLEAN NOT NULL DEFAULT true,
    "showViewDate" BOOLEAN NOT NULL DEFAULT true,
    "showCustomerName" BOOLEAN NOT NULL DEFAULT false,
    "showCustomerPhone" BOOLEAN NOT NULL DEFAULT false,
    "showCtvRate" BOOLEAN NOT NULL DEFAULT false,
    "showCtvCommission" BOOLEAN NOT NULL DEFAULT true,
    "showBonus" BOOLEAN NOT NULL DEFAULT true,
    "showPaymentStatus" BOOLEAN NOT NULL DEFAULT true,
    "showPayoutHistory" BOOLEAN NOT NULL DEFAULT true,
    "showNote" BOOLEAN NOT NULL DEFAULT false,
    "visibleStatuses" TEXT NOT NULL DEFAULT 'DA_CHOT,BO_COC',
    "visibleFrom" DATETIME,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ViewPolicy_ctvId_fkey" FOREIGN KEY ("ctvId") REFERENCES "Ctv" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Setting" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ActivityLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER,
    "action" TEXT NOT NULL,
    "entity" TEXT,
    "entityId" INTEGER,
    "detail" TEXT,
    "ip" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "User_ctvId_key" ON "User"("ctvId");

-- CreateIndex
CREATE INDEX "Ctv_deletedAt_active_idx" ON "Ctv"("deletedAt", "active");

-- CreateIndex
CREATE INDEX "Deal_viewDate_idx" ON "Deal"("viewDate");

-- CreateIndex
CREATE INDEX "Deal_ctvId_viewDate_idx" ON "Deal"("ctvId", "viewDate");

-- CreateIndex
CREATE INDEX "Deal_status_idx" ON "Deal"("status");

-- CreateIndex
CREATE INDEX "Deal_customerPhone_idx" ON "Deal"("customerPhone");

-- CreateIndex
CREATE INDEX "Deal_payoutId_idx" ON "Deal"("payoutId");

-- CreateIndex
CREATE INDEX "Payout_ctvId_paidAt_idx" ON "Payout"("ctvId", "paidAt");

-- CreateIndex
CREATE UNIQUE INDEX "ViewPolicy_ctvId_key" ON "ViewPolicy"("ctvId");

-- CreateIndex
CREATE INDEX "ActivityLog_entity_entityId_idx" ON "ActivityLog"("entity", "entityId");

-- CreateIndex
CREATE INDEX "ActivityLog_createdAt_idx" ON "ActivityLog"("createdAt");
