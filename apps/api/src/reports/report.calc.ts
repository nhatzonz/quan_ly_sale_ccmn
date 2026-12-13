import type { CtvReportRow, DashboardDto, DealStatus } from '@ccmn/shared';

/** Dữ liệu tối thiểu của một phòng để tổng hợp */
export interface ReportDeal {
  ctvId: number;
  status: DealStatus | string;
  grossCommission: number;
  ctvCommission: number;
  ctvTotal: number;
  profit: number;
  received: boolean;
  paid: boolean;
}

/** Một khoản thưởng ngoài của tháng */
export interface ReportExtraBonus {
  ctvId: number;
  amount: number;
  paid: boolean;
}

/** Một khoản thưởng công ty trả chủ nhóm trong tháng */
export interface ReportCompanyBonus {
  amount: number;
  received: boolean;
}

export interface ReportCtv {
  id: number;
  name: string;
  isOwner: boolean;
  active: boolean;
}

type Totals = DashboardDto['totals'];

/** Dòng rỗng để cộng dồn */
function emptyRow(): Omit<CtvReportRow, 'ctvId' | 'ctvName' | 'isOwner' | 'active'> {
  return {
    totalDeals: 0,
    closed: 0,
    pending: 0,
    rejected: 0,
    depositLost: 0,
    closeRate: 0,
    grossCommission: 0,
    grossReceived: 0,
    ctvCommission: 0,
    bonus: 0,
    extraBonus: 0,
    ctvTotal: 0,
    paid: 0,
    owed: 0,
    profit: 0,
    profitReceived: 0,
    profitPending: 0,
  };
}

/** Cộng một phòng vào dòng tổng hợp */
function addDeal(row: ReturnType<typeof emptyRow>, d: ReportDeal): void {
  row.totalDeals++;
  if (d.status === 'DA_CHOT') row.closed++;
  else if (d.status === 'CHO_CHOT') row.pending++;
  else if (d.status === 'KHONG_CHOT') row.rejected++;
  else if (d.status === 'BO_COC') row.depositLost++;
  row.grossCommission += d.grossCommission;
  row.ctvCommission += d.ctvCommission;
  row.bonus += d.ctvTotal - d.ctvCommission;
  row.ctvTotal += d.ctvTotal;
  row.profit += d.profit;
  if (d.paid) row.paid += d.ctvTotal;
  else row.owed += d.ctvTotal;
  if (d.received) {
    row.grossReceived += d.grossCommission;
    row.profitReceived += d.profit;
  } else row.profitPending += d.profit;
}

/**
 * Cộng một khoản thưởng ngoài: tăng tiền phải trả CTV, giảm lãi.
 * Trừ vào lãi đã nhận (kể cả chưa chuyển) vì khoản này không chờ tiền công ty.
 */
function addExtraBonus(row: ReturnType<typeof emptyRow>, b: ReportExtraBonus): void {
  row.extraBonus += b.amount;
  row.ctvTotal += b.amount;
  if (b.paid) row.paid += b.amount;
  else row.owed += b.amount;
  row.profit -= b.amount;
  row.profitReceived -= b.amount;
}

/** Tỷ lệ chốt trên số phòng đã có kết quả (chốt, không chốt, bỏ cọc) */
function finish<T extends ReturnType<typeof emptyRow>>(row: T): T {
  const decided = row.closed + row.rejected + row.depositLost;
  row.closeRate = decided ? row.closed / decided : 0;
  return row;
}

/**
 * Tổng hợp theo CTV cho một tháng.
 * Tổng = các dòng CTV + thưởng công ty (khoản này chỉ có ở tổng, cộng vào lãi).
 * Hiện mọi CTV đang hoạt động (kể cả chưa có phòng) và CTV đã nghỉ nhưng có phòng hoặc thưởng ngoài trong tháng.
 */
export function summarizeByCtv(
  deals: ReportDeal[],
  ctvs: ReportCtv[],
  extraBonuses: ReportExtraBonus[] = [],
  companyBonuses: ReportCompanyBonus[] = [],
): { rows: CtvReportRow[]; totals: Totals } {
  const rows = new Map<number, CtvReportRow>();
  for (const c of ctvs) {
    rows.set(c.id, { ctvId: c.id, ctvName: c.name, isOwner: c.isOwner, active: c.active, ...emptyRow() });
  }
  const totals: Totals = { ...emptyRow(), holdingForCtv: 0, companyBonus: 0, companyBonusReceived: 0 };
  for (const d of deals) {
    const row = rows.get(d.ctvId);
    if (row) addDeal(row, d);
    addDeal(totals, d);
    if (d.received && !d.paid) totals.holdingForCtv += d.ctvTotal;
  }
  for (const b of extraBonuses) {
    const row = rows.get(b.ctvId);
    if (row) addExtraBonus(row, b);
    addExtraBonus(totals, b);
  }
  for (const b of companyBonuses) {
    totals.companyBonus += b.amount;
    totals.profit += b.amount;
    if (b.received) {
      totals.companyBonusReceived += b.amount;
      totals.profitReceived += b.amount;
    } else totals.profitPending += b.amount;
  }
  const result = [...rows.values()]
    .filter((r) => r.active || r.totalDeals > 0 || r.extraBonus > 0)
    .map(finish)
    .sort((a, b) => b.grossCommission - a.grossCommission || b.totalDeals - a.totalDeals || a.ctvName.localeCompare(b.ctvName, 'vi'));
  return { rows: result, totals: finish(totals) };
}
