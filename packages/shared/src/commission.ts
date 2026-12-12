import type { DealStatus } from './constants.js';
import { applyBps } from './money.js';

export interface CommissionInput {
  /** Giá phòng (đồng) */
  price: number;
  /** % hoa hồng gốc chủ nhà trả, phần vạn (40% = 4000) */
  rateBps: number;
  /** % trừ của chủ nhóm, phần vạn (10% = 1000) */
  deductionBps: number;
  /** Thưởng cho CTV (đồng) */
  bonus: number;
  status: DealStatus;
  /** CTV là chủ nhóm thì không trả hoa hồng CTV */
  isOwner: boolean;
}

export interface CommissionResult {
  /** Có tính tiền hay không: chỉ phòng "Đã chốt" mới tính */
  counted: boolean;
  /** Hoa hồng chủ nhóm nhận về từ chủ nhà */
  grossCommission: number;
  /** % CTV được hưởng, phần vạn */
  ctvRateBps: number;
  /** Hoa hồng CTV */
  ctvCommission: number;
  /** Thưởng được tính */
  bonus: number;
  /** Tổng phải trả CTV = hoa hồng CTV + thưởng */
  ctvTotal: number;
  /** Lãi của chủ nhóm = nhận về - tổng trả CTV */
  profit: number;
}

const ZERO: CommissionResult = {
  counted: false,
  grossCommission: 0,
  ctvRateBps: 0,
  ctvCommission: 0,
  bonus: 0,
  ctvTotal: 0,
  profit: 0,
};

/** Kiểm tra số nguyên không âm */
function assertNonNegativeInt(name: string, value: number): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} phải là số nguyên không âm, nhận được ${value}`);
  }
}

/**
 * Tính hoa hồng cho một phòng. Nguồn duy nhất cho cả giao diện và server.
 *
 * - Chỉ phòng "Đã chốt" mới tính tiền. Chờ chốt, Không chốt, Bỏ cọc: mọi khoản = 0.
 * - Nhận về  = giá × %gốc
 * - %CTV     = %gốc − %trừ (không âm)
 * - HH CTV   = giá × %CTV, chủ nhóm thì = 0
 * - Tổng trả = HH CTV + thưởng
 * - Lãi      = nhận về − tổng trả
 */
export function calcCommission(input: CommissionInput): CommissionResult {
  assertNonNegativeInt('Giá phòng', input.price);
  assertNonNegativeInt('% hoa hồng', input.rateBps);
  assertNonNegativeInt('% trừ', input.deductionBps);
  assertNonNegativeInt('Thưởng', input.bonus);

  if (input.status !== 'DA_CHOT') return { ...ZERO };

  const grossCommission = applyBps(input.price, input.rateBps);
  const ctvRateBps = input.isOwner ? 0 : Math.max(0, input.rateBps - input.deductionBps);
  const ctvCommission = applyBps(input.price, ctvRateBps);
  const ctvTotal = ctvCommission + input.bonus;

  return {
    counted: true,
    grossCommission,
    ctvRateBps,
    ctvCommission,
    bonus: input.bonus,
    ctvTotal,
    profit: grossCommission - ctvTotal,
  };
}
