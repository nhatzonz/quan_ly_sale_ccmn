/** Vai trò người dùng */
export const ROLES = ['ADMIN', 'CTV'] as const;
export type Role = (typeof ROLES)[number];

/**
 * Trạng thái phòng (deal).
 * Lưu dạng chuỗi trong DB (không dùng enum của DB) để chạy được trên cả SQLite và MySQL.
 */
export const DEAL_STATUSES = ['CHO_CHOT', 'DA_CHOT', 'KHONG_CHOT', 'BO_COC'] as const;
export type DealStatus = (typeof DEAL_STATUSES)[number];

export const DEAL_STATUS_LABEL: Record<DealStatus, string> = {
  CHO_CHOT: 'Chờ chốt',
  DA_CHOT: 'Đã chốt',
  KHONG_CHOT: 'Không chốt',
  BO_COC: 'Bỏ cọc',
};

/** Tỷ lệ lưu bằng số nguyên phần vạn (basis points): 40% = 4000 */
export const BPS_SCALE = 10_000;

/** % trừ mặc định khi chưa cấu hình: 10% */
export const DEFAULT_DEDUCTION_BPS = 1_000;

/** Khoá cấu hình hệ thống trong bảng Setting */
export const SETTING_KEYS = {
  defaultDeductionBps: 'default_deduction_bps',
} as const;
