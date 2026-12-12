import type { DealStatus } from './constants.js';

/**
 * Tiến độ của một phòng, tính từ 3 thông tin đang lưu (giống 3 cột trong file Excel cũ):
 * khách đã chốt chưa, đã nhận HH từ công ty chưa, đã chuyển HH cho CTV chưa.
 */
export const DEAL_STAGES = [
  'CHO_CHOT',
  'CHO_NHAN_HH',
  'CHUA_TRA_CTV',
  'UNG_TRUOC',
  'HOAN_TAT',
  'KHONG_CHOT',
  'BO_COC',
] as const;
export type DealStage = (typeof DEAL_STAGES)[number];

export const DEAL_STAGE_LABEL: Record<DealStage, string> = {
  CHO_CHOT: 'Chờ chốt',
  CHO_NHAN_HH: 'Chờ nhận HH',
  CHUA_TRA_CTV: 'Chưa trả CTV',
  UNG_TRUOC: 'Ứng trước CTV',
  HOAN_TAT: 'Hoàn tất',
  KHONG_CHOT: 'Không chốt',
  BO_COC: 'Bỏ cọc',
};

/** Giải thích ngắn cho từng tiến độ */
export const DEAL_STAGE_HINT: Record<DealStage, string> = {
  CHO_CHOT: 'CTV đã gửi form, khách chưa chốt',
  CHO_NHAN_HH: 'Khách đã chốt, chưa nhận tiền HH từ công ty',
  CHUA_TRA_CTV: 'Đã nhận HH từ công ty, chưa chuyển tiền cho CTV',
  UNG_TRUOC: 'Đã chuyển tiền cho CTV trước, công ty chưa trả HH',
  HOAN_TAT: 'Đã nhận HH và đã trả CTV',
  KHONG_CHOT: 'Khách không chốt',
  BO_COC: 'Khách bỏ cọc, không ai nhận tiền',
};

export interface DealStageInput {
  status: DealStatus | string;
  /** Ngày nhận HH từ công ty, null = chưa nhận */
  commissionReceivedAt: unknown;
  /** Đã nằm trong một đợt trả CTV */
  paid: boolean;
  /** Tổng phải trả CTV (HH + thưởng). 0 = không phải trả (phòng chủ nhóm) */
  ctvTotal: number;
}

/** Tính tiến độ của phòng */
export function getDealStage(d: DealStageInput): DealStage {
  if (d.status === 'CHO_CHOT') return 'CHO_CHOT';
  if (d.status === 'KHONG_CHOT') return 'KHONG_CHOT';
  if (d.status === 'BO_COC') return 'BO_COC';
  const received = d.commissionReceivedAt !== null && d.commissionReceivedAt !== undefined;
  const needPay = d.ctvTotal > 0;
  if (!received) return d.paid ? 'UNG_TRUOC' : 'CHO_NHAN_HH';
  if (needPay && !d.paid) return 'CHUA_TRA_CTV';
  return 'HOAN_TAT';
}

/** Đếm số phòng theo tiến độ */
export type StageCounts = Record<DealStage, number>;

export function emptyStageCounts(): StageCounts {
  return Object.fromEntries(DEAL_STAGES.map((s) => [s, 0])) as StageCounts;
}
