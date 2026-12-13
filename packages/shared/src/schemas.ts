import { z } from 'zod';
import { BPS_SCALE, DEAL_STATUSES, type DealStatus } from './constants.js';
import { DATE_PATTERN, MONTH_PATTERN } from './dates.js';
import { DEAL_STAGES, type DealStage } from './stage.js';

/**
 * Chuỗi tuỳ chọn: chuỗi rỗng đổi thành null (xoá giá trị).
 * Không gửi (undefined) thì giữ undefined để khi sửa không ghi đè trường đó.
 */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Tối đa ${max} ký tự`)
    .nullish()
    .transform((v) => (v === '' ? null : v));

/** Tỷ lệ phần vạn 0 - 100% */
const bps = z.number().int('Phải là số nguyên').min(0, 'Không được âm').max(BPS_SCALE, 'Tối đa 100%');

export const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1, 'Nhập tên đăng nhập'),
  password: z.string().min(1, 'Nhập mật khẩu'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const PASSWORD_MIN_LENGTH = 8;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Nhập mật khẩu hiện tại'),
    newPassword: z.string().min(PASSWORD_MIN_LENGTH, `Mật khẩu mới tối thiểu ${PASSWORD_MIN_LENGTH} ký tự`).max(100),
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    message: 'Mật khẩu mới phải khác mật khẩu cũ',
    path: ['newPassword'],
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const ctvCreateSchema = z.object({
  name: z.string().trim().min(1, 'Nhập tên CTV').max(100, 'Tối đa 100 ký tự'),
  phone: optionalText(20),
  bankName: optionalText(100),
  bankAccount: optionalText(50),
  bankAccountName: optionalText(100),
  /** % trừ riêng của CTV. null = dùng % trừ mặc định trong cài đặt */
  deductionBps: bps.nullish(),
  /** Không gửi thì DB dùng mặc định: không phải chủ nhóm */
  isOwner: z.boolean().optional(),
  /** Không gửi thì DB dùng mặc định: đang hoạt động */
  active: z.boolean().optional(),
  note: optionalText(1000),
});
export type CtvCreateInput = z.input<typeof ctvCreateSchema>;

/** Sửa CTV: chỉ cập nhật các trường được gửi lên */
export const ctvUpdateSchema = ctvCreateSchema.partial();
export type CtvUpdateInput = z.input<typeof ctvUpdateSchema>;

export const USERNAME_PATTERN = /^[a-z0-9._]{3,30}$/;

export const createAccountSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(USERNAME_PATTERN, 'Tên đăng nhập 3-30 ký tự: chữ thường không dấu, số, dấu chấm, gạch dưới'),
});
export type CreateAccountInput = z.infer<typeof createAccountSchema>;

export const setAccountActiveSchema = z.object({
  active: z.boolean(),
});
export type SetAccountActiveInput = z.infer<typeof setAccountActiveSchema>;

export const settingsSchema = z.object({
  defaultDeductionBps: bps,
});
export type SettingsInput = z.infer<typeof settingsSchema>;

export const idParamSchema = z.coerce.number().int().positive('Mã không hợp lệ');

// ---------- Phòng (deal) ----------

const dateOnly = z.string().regex(DATE_PATTERN, 'Ngày không hợp lệ (YYYY-MM-DD)');
const money = z.number().int('Phải là số nguyên').min(0, 'Không được âm').max(2_000_000_000, 'Số tiền quá lớn');

export const dealCreateSchema = z.object({
  ctvId: z.number().int().positive('Chọn CTV'),
  status: z.enum(DEAL_STATUSES, 'Trạng thái không hợp lệ'),
  roomCode: optionalText(50),
  address: z.string().trim().min(1, 'Nhập địa chỉ').max(500, 'Tối đa 500 ký tự'),
  area: optionalText(100),
  price: money.min(1, 'Nhập giá phòng'),
  priceText: optionalText(100),
  customerPhone: optionalText(20),
  /** SĐT khác, ngăn cách dấu phẩy */
  customerPhonesExtra: optionalText(200),
  customerName: optionalText(100),
  viewDate: dateOnly,
  viewTimeText: optionalText(200),
  rawMessage: optionalText(5000),
  rateBps: bps,
  /** Không gửi / null = lấy % trừ của CTV hoặc mặc định trong cài đặt */
  deductionBps: bps.nullish(),
  bonus: money.optional(),
  /** Ngày thu HH từ chủ nhà. null = chưa thu */
  commissionReceivedAt: dateOnly.nullish(),
  /** CTV của phòng đọc được */
  note: optionalText(2000),
  /** Chỉ admin thấy */
  internalNote: optionalText(2000),
});
export type DealCreateInput = z.input<typeof dealCreateSchema>;

export const dealUpdateSchema = dealCreateSchema.partial();
export type DealUpdateInput = z.input<typeof dealUpdateSchema>;

/** Khách hẹn xem phòng: chỉ tin nhắn và ghi chú, ngày xem server tự đọc từ tin nhắn */
export const viewingSchema = z.object({
  rawMessage: z.string().trim().min(1, 'Dán tin nhắn vào đây').max(5000, 'Tối đa 5000 ký tự'),
  note: optionalText(2000),
});
export type ViewingInput = z.infer<typeof viewingSchema>;

const yesNo = z.enum(['yes', 'no']).optional();

export const dealListQuerySchema = z.object({
  month: z.string().regex(MONTH_PATTERN, 'Tháng không hợp lệ (YYYY-MM)').optional(),
  ctvId: z.coerce.number().int().positive().optional(),
  /** Nhiều trạng thái ngăn cách dấu phẩy */
  status: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(',').filter((s): s is DealStatus => (DEAL_STATUSES as readonly string[]).includes(s)) : undefined)),
  /** Nhiều tiến độ ngăn cách dấu phẩy */
  stage: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(',').filter((s): s is DealStage => (DEAL_STAGES as readonly string[]).includes(s)) : undefined)),
  received: yesNo,
  paid: yesNo,
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(500).optional(),
});
export type DealListQuery = z.output<typeof dealListQuerySchema>;

export const DEAL_BULK_ACTIONS = ['MARK_RECEIVED', 'UNMARK_RECEIVED', 'SET_STATUS', 'DELETE'] as const;

export const dealBulkSchema = z
  .object({
    ids: z.array(z.number().int().positive()).min(1, 'Chọn ít nhất 1 phòng').max(500),
    action: z.enum(DEAL_BULK_ACTIONS),
    status: z.enum(DEAL_STATUSES).optional(),
    date: dateOnly.optional(),
  })
  .refine((v) => v.action !== 'SET_STATUS' || v.status, { message: 'Chọn trạng thái', path: ['status'] });
export type DealBulkInput = z.infer<typeof dealBulkSchema>;

// ---------- Thanh toán CTV ----------

export const payoutCreateSchema = z
  .object({
    ctvId: z.number().int().positive('Chọn CTV'),
    dealIds: z.array(z.number().int().positive()).max(500).default([]),
    extraBonusIds: z.array(z.number().int().positive()).max(500).default([]),
    paidAt: dateOnly,
    note: optionalText(500),
  })
  .refine((v) => v.dealIds.length + v.extraBonusIds.length > 0, {
    message: 'Chọn ít nhất 1 khoản để trả',
    path: ['dealIds'],
  });
export type PayoutCreateInput = z.infer<typeof payoutCreateSchema>;

// ---------- Thưởng ngoài ----------

const bonusMonth = z.string().regex(MONTH_PATTERN, 'Tháng không hợp lệ (YYYY-MM)');
const bonusAmount = z
  .number('Nhập số tiền')
  .int('Phải là số nguyên')
  .min(1, 'Nhập số tiền lớn hơn 0')
  .max(1_000_000_000, 'Số tiền quá lớn');

export const extraBonusCreateSchema = z.object({
  ctvId: z.number('Chọn CTV').int().positive('Chọn CTV'),
  month: bonusMonth,
  amount: bonusAmount,
  note: optionalText(500),
  /** Ngày đã chuyển. null = chưa chuyển */
  paidAt: dateOnly.nullable().default(null),
});
export type ExtraBonusCreateInput = z.infer<typeof extraBonusCreateSchema>;

/** Sửa: không đổi được CTV. Có paidAt thì ghi nhận đã chuyển */
export const extraBonusUpdateSchema = extraBonusCreateSchema.omit({ ctvId: true });
export type ExtraBonusUpdateInput = z.infer<typeof extraBonusUpdateSchema>;

export const extraBonusListQuerySchema = z.object({
  ctvId: z.coerce.number().int().positive().optional(),
  month: bonusMonth.optional(),
  payoutId: z.coerce.number().int().positive().optional(),
  paid: z.enum(['yes', 'no']).optional(),
});
export type ExtraBonusListQuery = z.infer<typeof extraBonusListQuerySchema>;

// ---------- Thưởng công ty ----------

export const companyBonusSchema = z.object({
  month: bonusMonth,
  amount: bonusAmount,
  note: optionalText(500),
  /** Ngày đã nhận. null = chưa nhận */
  receivedAt: dateOnly.nullable().default(null),
});
export type CompanyBonusInput = z.infer<typeof companyBonusSchema>;

export const companyBonusListQuerySchema = z.object({ month: bonusMonth });

export const payoutListQuerySchema = z.object({
  ctvId: z.coerce.number().int().positive().optional(),
  month: z.string().regex(MONTH_PATTERN).optional(),
});

// ---------- Quyền xem của CTV ----------

export const viewPolicySchema = z.object({
  showRoomCode: z.boolean(),
  showAddress: z.boolean(),
  showPrice: z.boolean(),
  showViewDate: z.boolean(),
  showCustomerName: z.boolean(),
  showCustomerPhone: z.boolean(),
  showCtvRate: z.boolean(),
  showCtvCommission: z.boolean(),
  showBonus: z.boolean(),
  showPaymentStatus: z.boolean(),
  showPayoutHistory: z.boolean(),
  showNote: z.boolean(),
  visibleStatuses: z.array(z.enum(DEAL_STATUSES)).min(1, 'Chọn ít nhất 1 trạng thái'),
  visibleFrom: dateOnly.nullable(),
});
export type ViewPolicyInput = z.infer<typeof viewPolicySchema>;

export const monthQuerySchema = z.object({
  month: z.string().regex(MONTH_PATTERN, 'Tháng không hợp lệ (YYYY-MM)').optional(),
});

// ---------- Nhập Excel ----------

export const importOptionsSchema = z.object({
  /** Ngày xem dùng khi tin nhắn không ghi ngày */
  fallbackDate: dateOnly,
  /** Tên CTV là chủ nhóm trong file (ví dụ "Nhất") */
  ownerName: z.string().trim().max(100).nullish(),
  /** true = chỉ xem trước, không ghi DB */
  dryRun: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => v === true || v === 'true'),
});
export type ImportOptionsInput = z.input<typeof importOptionsSchema>;
