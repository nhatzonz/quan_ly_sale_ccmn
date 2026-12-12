/**
 * Ngày lưu trong DB ở 00:00 UTC (chỉ quan tâm ngày, không quan tâm giờ).
 * Tháng dạng "YYYY-MM", ngày dạng "YYYY-MM-DD".
 */

export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-11-24" -> Date 2026-11-24T00:00:00Z */
export function dateOnlyToDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/** Date -> "2026-11-24" (theo UTC) */
export function dateToDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Khoảng [đầu tháng, đầu tháng sau) của tháng "YYYY-MM" */
export function monthRange(month: string): { gte: Date; lt: Date } {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return { gte: new Date(Date.UTC(y, m - 1, 1)), lt: new Date(Date.UTC(y, m, 1)) };
}

/** Tháng hiện tại theo giờ Việt Nam: "2026-12" */
export function currentMonth(now: Date = new Date()): string {
  const vn = new Date(now.getTime() + 7 * 3600_000);
  return vn.toISOString().slice(0, 7);
}

/** Hôm nay theo giờ Việt Nam: "2026-12-11" */
export function todayDateOnly(now: Date = new Date()): string {
  const vn = new Date(now.getTime() + 7 * 3600_000);
  return vn.toISOString().slice(0, 10);
}

/** "2026-11" -> "Tháng 11/2026" */
export function formatMonthVN(month: string): string {
  const [y, m] = month.split('-');
  return `Tháng ${Number(m)}/${y}`;
}
