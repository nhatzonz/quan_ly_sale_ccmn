import { dateToDateOnly, type DealDto, type DealStatus, getDealStage, normalizePhone, normalizeSearchText } from '@ccmn/shared';
import type { Ctv, Deal, Payout } from '../generated/prisma/client.js';

export type DealWithRelations = Deal & { ctv: Pick<Ctv, 'name'>; payout: Pick<Payout, 'id' | 'paidAt'> | null };

/** Quan hệ cần lấy kèm khi trả DealDto */
export const DEAL_INCLUDE = {
  ctv: { select: { name: true } },
  payout: { select: { id: true, paidAt: true } },
} as const;

/** Chuyển bản ghi phòng sang dữ liệu trả về */
export function toDealDto(d: DealWithRelations): DealDto {
  return {
    id: d.id,
    ctvId: d.ctvId,
    ctvName: d.ctv.name,
    status: d.status as DealStatus,
    roomCode: d.roomCode,
    address: d.address,
    area: d.area,
    price: d.price,
    priceText: d.priceText,
    customerPhone: d.customerPhone,
    customerPhonesExtra: d.customerPhonesExtra,
    customerName: d.customerName,
    viewDate: dateToDateOnly(d.viewDate),
    viewTimeText: d.viewTimeText,
    rawMessage: d.rawMessage,
    rateBps: d.rateBps,
    deductionBps: d.deductionBps,
    isOwnerSnapshot: d.isOwnerSnapshot,
    bonus: d.bonus,
    grossCommission: d.grossCommission,
    ctvCommission: d.ctvCommission,
    ctvTotal: d.ctvTotal,
    profit: d.profit,
    commissionReceivedAt: d.commissionReceivedAt ? dateToDateOnly(d.commissionReceivedAt) : null,
    payout: d.payout ? { id: d.payout.id, paidAt: dateToDateOnly(d.payout.paidAt) } : null,
    stage: getDealStage({
      status: d.status,
      commissionReceivedAt: d.commissionReceivedAt,
      paid: d.payoutId !== null,
      ctvTotal: d.ctvTotal,
    }),
    note: d.note,
    internalNote: d.internalNote,
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
  };
}

/** Chuẩn hoá SĐT, không chuẩn hoá được thì giữ nguyên chuỗi đã cắt khoảng trắng */
export function cleanPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  return normalizePhone(raw) ?? raw.trim();
}

/** Chuẩn hoá danh sách SĐT phụ "a, b" */
export function cleanPhoneList(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const list = raw
    .split(/[,;/]/)
    .map((p) => cleanPhone(p))
    .filter((p): p is string => !!p);
  return list.length ? list.join(',') : null;
}

/** Chuỗi tìm kiếm của phòng */
export function buildDealSearchText(d: {
  roomCode?: string | null;
  address?: string | null;
  area?: string | null;
  customerPhone?: string | null;
  customerPhonesExtra?: string | null;
  customerName?: string | null;
  note?: string | null;
  internalNote?: string | null;
  ctvName?: string | null;
}): string {
  return normalizeSearchText(
    d.roomCode,
    d.address,
    d.area,
    d.customerPhone,
    d.customerPhonesExtra,
    d.customerName,
    d.note,
    d.internalNote,
    d.ctvName,
  );
}
