import { BPS_SCALE } from './constants.js';

export interface ParseMoneyOptions {
  /**
   * Số nhỏ hơn 1000 không có đơn vị thì hiểu là triệu ("6.2" -> 6.200.000).
   * Bật cho ô giá phòng, tắt cho ô thưởng.
   */
  smallNumberAsMillion?: boolean;
}

/** Ghép phần nguyên và phần thập phân dạng chữ số: (6, "25") -> 6.25 */
function joinDecimal(intPart: string, fraction: string | undefined): number {
  const whole = Number(intPart);
  if (!fraction) return whole;
  return whole + Number(fraction) / 10 ** fraction.length;
}

/**
 * Đọc số tiền kiểu người Việt hay gõ, trả về số đồng (số nguyên) hoặc null.
 * Hỗ trợ: "6tr2", "6.2tr", "6,2 triệu", "6m2", "5tr", "500k", "1tr3",
 * "4.100.000đ/tháng", "4100000".
 */
export function parseMoneyVN(input: string | null | undefined, options: ParseMoneyOptions = {}): number | null {
  if (!input) return null;
  const s = input.toLowerCase().replace(/\s+/g, '');
  if (!s) return null;

  // Dạng triệu: 6tr2, 6.2tr, 6,25triệu, 6m2
  const million = s.match(/^(\d+)(?:[.,](\d+))?(?:tr|triệu|trieu|m)(\d+)?/);
  if (million) {
    const [, intPart, decimalPart, afterUnit] = million;
    return Math.round(joinDecimal(intPart!, decimalPart ?? afterUnit) * 1_000_000);
  }

  // Dạng nghìn: 500k, 1,5k
  const thousand = s.match(/^(\d+)(?:[.,](\d+))?k/);
  if (thousand) {
    const [, intPart, decimalPart] = thousand;
    return Math.round(joinDecimal(intPart!, decimalPart) * 1_000);
  }

  // Số nhỏ có thể là triệu: "6.2", "5"
  if (options.smallNumberAsMillion) {
    const small = s.match(/^(\d{1,3})(?:[.,](\d{1,3}))?$/);
    if (small && Number(small[1]) < 1000 && !(small[2] && small[2].length === 3)) {
      return Math.round(joinDecimal(small[1]!, small[2]) * 1_000_000);
    }
  }

  // Còn lại: giữ chữ số. "4.100.000đ/tháng" -> 4100000
  const digits = s.match(/^[\d.,]+/)?.[0].replace(/[.,]/g, '');
  if (!digits) return null;
  return Number(digits);
}

const vndFormatter = new Intl.NumberFormat('vi-VN');

/** Định dạng số tiền: 1860000 -> "1.860.000" */
export function formatVND(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return '';
  return vndFormatter.format(amount);
}

/** Đổi % sang phần vạn: 40 -> 4000, 12.5 -> 1250 */
export function percentToBps(percent: number): number {
  return Math.round(percent * 100);
}

/** Đổi phần vạn sang %: 4000 -> 40 */
export function bpsToPercent(bps: number): number {
  return bps / 100;
}

/** Nhân số tiền với tỷ lệ phần vạn rồi làm tròn về đồng */
export function applyBps(amount: number, bps: number): number {
  return Math.round((amount * bps) / BPS_SCALE);
}
