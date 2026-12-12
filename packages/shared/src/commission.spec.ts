import { calcCommission, type CommissionInput } from './commission.js';
import { DEFAULT_DEDUCTION_BPS } from './constants.js';

/** Tạo input mặc định: đã chốt, % trừ 10%, không thưởng */
function input(over: Partial<CommissionInput>): CommissionInput {
  return {
    price: 0,
    rateBps: 0,
    deductionBps: DEFAULT_DEDUCTION_BPS,
    bonus: 0,
    status: 'DA_CHOT',
    isOwner: false,
    ...over,
  };
}

/**
 * 16 phòng tháng 11/2026 lấy từ file Excel "Hoa hồng phòng nhóm - T11_2026".
 * [giá, % gốc (phần vạn), là chủ nhóm, HH nhận về (cột G), HH CTV (cột E)]
 */
const EXCEL_T11: Array<[number, number, boolean, number, number]> = [
  [4_600_000, 4000, false, 1_840_000, 1_380_000],
  [2_200_000, 1500, false, 330_000, 110_000],
  [4_100_000, 2000, false, 820_000, 410_000],
  [6_200_000, 3000, false, 1_860_000, 1_240_000],
  [5_200_000, 4000, false, 2_080_000, 1_560_000],
  [6_200_000, 4000, false, 2_480_000, 1_860_000],
  [3_700_000, 4000, false, 1_480_000, 1_110_000],
  [3_400_000, 5500, false, 1_870_000, 1_530_000],
  [3_300_000, 3000, true, 990_000, 0],
  [4_600_000, 3000, false, 1_380_000, 920_000],
  [5_400_000, 3000, false, 1_620_000, 1_080_000],
  [2_300_000, 3500, false, 805_000, 575_000],
  [5_000_000, 3000, false, 1_500_000, 1_000_000],
  [3_000_000, 3000, true, 900_000, 0],
  [4_000_000, 4000, false, 1_600_000, 1_200_000],
  [3_900_000, 4000, false, 1_560_000, 1_170_000],
];

describe('calcCommission', () => {
  it.each(EXCEL_T11)('khớp Excel: giá %i, %%gốc %i, chủ nhóm %s', (price, rateBps, isOwner, gross, ctv) => {
    const r = calcCommission(input({ price, rateBps, isOwner }));
    expect(r.grossCommission).toBe(gross);
    expect(r.ctvCommission).toBe(ctv);
    expect(r.profit).toBe(gross - ctv);
  });

  it('tổng tháng 11 khớp sheet Tổng hợp: nhận về 23.115.000, HH CTV 15.145.000', () => {
    const results = EXCEL_T11.map(([price, rateBps, isOwner]) => calcCommission(input({ price, rateBps, isOwner })));
    expect(results.reduce((s, r) => s + r.grossCommission, 0)).toBe(23_115_000);
    expect(results.reduce((s, r) => s + r.ctvCommission, 0)).toBe(15_145_000);
  });

  it('thưởng cộng vào tổng trả CTV và trừ vào lãi', () => {
    const r = calcCommission(input({ price: 6_200_000, rateBps: 4000, bonus: 100_000 }));
    expect(r.ctvTotal).toBe(1_960_000);
    expect(r.profit).toBe(520_000);
  });

  it('% trừ riêng của CTV', () => {
    const r = calcCommission(input({ price: 5_000_000, rateBps: 4000, deductionBps: 500 }));
    expect(r.ctvRateBps).toBe(3500);
    expect(r.ctvCommission).toBe(1_750_000);
  });

  it('% trừ lớn hơn % gốc thì CTV nhận 0, không âm', () => {
    const r = calcCommission(input({ price: 5_000_000, rateBps: 500, deductionBps: 1000 }));
    expect(r.ctvRateBps).toBe(0);
    expect(r.ctvCommission).toBe(0);
    expect(r.profit).toBe(250_000);
  });

  it.each(['CHO_CHOT', 'KHONG_CHOT', 'BO_COC'] as const)('trạng thái %s: mọi khoản bằng 0', (status) => {
    const r = calcCommission(input({ price: 6_200_000, rateBps: 4000, bonus: 100_000, status }));
    expect(r).toEqual({
      counted: false,
      grossCommission: 0,
      ctvRateBps: 0,
      ctvCommission: 0,
      bonus: 0,
      ctvTotal: 0,
      profit: 0,
    });
  });

  it('từ chối số âm hoặc số lẻ', () => {
    expect(() => calcCommission(input({ price: -1 }))).toThrow(RangeError);
    expect(() => calcCommission(input({ price: 1000.5 }))).toThrow(RangeError);
  });
});
