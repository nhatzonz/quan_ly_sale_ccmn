-- Khách hẹn xem phòng: sổ ghi nhớ riêng của từng tài khoản
-- CreateTable
CREATE TABLE "Viewing" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "rawMessage" TEXT NOT NULL,
    "note" TEXT,
    "viewDate" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Viewing_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Viewing_userId_viewDate_idx" ON "Viewing"("userId", "viewDate");

