-- Ghi chú nội bộ của phòng (chỉ admin thấy); ghi chú thường CTV được đọc mặc định
-- AlterTable
ALTER TABLE "Deal" ADD COLUMN "internalNote" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ViewPolicy" (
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
    "showNote" BOOLEAN NOT NULL DEFAULT true,
    "visibleStatuses" TEXT NOT NULL DEFAULT 'DA_CHOT,BO_COC',
    "visibleFrom" DATETIME,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ViewPolicy_ctvId_fkey" FOREIGN KEY ("ctvId") REFERENCES "Ctv" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_ViewPolicy" ("ctvId", "id", "showAddress", "showBonus", "showCtvCommission", "showCtvRate", "showCustomerName", "showCustomerPhone", "showNote", "showPaymentStatus", "showPayoutHistory", "showPrice", "showRoomCode", "showViewDate", "updatedAt", "visibleFrom", "visibleStatuses") SELECT "ctvId", "id", "showAddress", "showBonus", "showCtvCommission", "showCtvRate", "showCustomerName", "showCustomerPhone", "showNote", "showPaymentStatus", "showPayoutHistory", "showPrice", "showRoomCode", "showViewDate", "updatedAt", "visibleFrom", "visibleStatuses" FROM "ViewPolicy";
DROP TABLE "ViewPolicy";
ALTER TABLE "new_ViewPolicy" RENAME TO "ViewPolicy";
CREATE UNIQUE INDEX "ViewPolicy_ctvId_key" ON "ViewPolicy"("ctvId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;


-- Bật quyền xem ghi chú cho các quyền đã tạo trước đây
UPDATE "ViewPolicy" SET "showNote" = true;
