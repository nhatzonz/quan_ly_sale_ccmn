import type { DealStatus, Role } from './constants.js';
import type { DealStage, StageCounts } from './stage.js';

/** Người dùng đang đăng nhập */
export interface MeDto {
  id: number;
  username: string;
  role: Role;
  ctvId: number | null;
  displayName: string;
  mustChangePassword: boolean;
}

/** Thông tin tài khoản đăng nhập gắn với CTV */
export interface CtvAccountDto {
  userId: number;
  username: string;
  active: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  /** Mật khẩu tạm admin đã cấp, chỉ có khi CTV chưa đổi mật khẩu lần đầu */
  tempPassword: string | null;
}

export interface CtvDto {
  id: number;
  name: string;
  phone: string | null;
  bankName: string | null;
  bankAccount: string | null;
  bankAccountName: string | null;
  /** % trừ riêng, null = dùng mặc định */
  deductionBps: number | null;
  isOwner: boolean;
  active: boolean;
  note: string | null;
  createdAt: string;
  account: CtvAccountDto | null;
}

/** Mật khẩu tạm trả về một lần khi tạo hoặc đặt lại tài khoản */
export interface AccountCredentialsDto {
  username: string;
  password: string;
}

export interface SettingsDto {
  defaultDeductionBps: number;
}

// ---------- Phòng ----------

export interface DealDto {
  id: number;
  ctvId: number;
  ctvName: string;
  status: DealStatus;
  roomCode: string | null;
  address: string;
  area: string | null;
  price: number;
  priceText: string | null;
  customerPhone: string | null;
  customerPhonesExtra: string | null;
  customerName: string | null;
  /** yyyy-MM-dd */
  viewDate: string;
  viewTimeText: string | null;
  rawMessage: string | null;
  rateBps: number;
  deductionBps: number;
  isOwnerSnapshot: boolean;
  bonus: number;
  grossCommission: number;
  ctvCommission: number;
  ctvTotal: number;
  profit: number;
  /** yyyy-MM-dd hoặc null */
  commissionReceivedAt: string | null;
  payout: { id: number; paidAt: string } | null;
  /** Tiến độ: chờ chốt, chờ nhận HH, chưa trả CTV, hoàn tất... */
  stage: DealStage;
  /** Ghi chú CTV của phòng đọc được */
  note: string | null;
  /** Ghi chú nội bộ: chỉ admin thấy */
  internalNote: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Khách hẹn xem phòng, ghi nhớ riêng của từng tài khoản */
export interface ViewingDto {
  id: number;
  rawMessage: string;
  note: string | null;
  /** yyyy-MM-dd, đọc từ tin nhắn */
  viewDate: string;
}

/** Tổng tiền của danh sách phòng đang lọc */
export interface DealTotals {
  count: number;
  closedCount: number;
  grossCommission: number;
  ctvCommission: number;
  bonus: number;
  ctvTotal: number;
  profit: number;
}

export interface DealListResponse {
  items: DealDto[];
  total: number;
  page: number;
  pageSize: number;
  totals: DealTotals;
  /** Số phòng theo từng tiến độ (theo tháng, CTV, tìm kiếm; không tính bộ lọc tiến độ) */
  stageCounts: StageCounts;
}

/** Phòng khác có cùng SĐT khách */
export interface DuplicateDealDto {
  id: number;
  ctvName: string;
  viewDate: string;
  status: DealStatus;
  address: string;
  roomCode: string | null;
}

export interface BulkResultDto {
  updated: number;
  /** Phòng bỏ qua kèm lý do */
  skipped: Array<{ id: number; reason: string }>;
}

// ---------- Thanh toán ----------

export interface PayoutDto {
  id: number;
  ctvId: number;
  ctvName: string;
  /** yyyy-MM-dd */
  paidAt: string;
  amount: number;
  note: string | null;
  dealCount: number;
  /** Số khoản thưởng ngoài trả trong đợt này */
  bonusCount: number;
  createdAt: string;
}

/** Thưởng ngoài: chủ nhóm thưởng riêng cho CTV, không gắn với phòng, trừ vào lãi của tháng tính thưởng */
export interface ExtraBonusDto {
  id: number;
  ctvId: number;
  ctvName: string;
  /** Tháng tính thưởng yyyy-MM */
  month: string;
  amount: number;
  note: string | null;
  /** Đợt trả tiền. null = chưa chuyển */
  payoutId: number | null;
  /** yyyy-MM-dd, null = chưa chuyển */
  paidAt: string | null;
}

/** Thưởng công ty trả cho chủ nhóm: cộng vào tiền nhận về và lãi của tháng tính thưởng. CTV không thấy */
export interface CompanyBonusDto {
  id: number;
  /** Tháng tính thưởng yyyy-MM */
  month: string;
  amount: number;
  note: string | null;
  /** yyyy-MM-dd, null = chưa nhận */
  receivedAt: string | null;
}

/** CTV đang được nợ tiền */
export interface OutstandingDto {
  ctvId: number;
  ctvName: string;
  dealCount: number;
  /** Số khoản thưởng ngoài chưa chuyển */
  bonusCount: number;
  amount: number;
  /** Phần trả được ngay: phòng đã thu được HH từ công ty, và thưởng ngoài (không phải chờ công ty) */
  receivedAmount: number;
  bankName: string | null;
  bankAccount: string | null;
  bankAccountName: string | null;
}

// ---------- Báo cáo ----------

export interface CtvReportRow {
  ctvId: number;
  ctvName: string;
  isOwner: boolean;
  active: boolean;
  totalDeals: number;
  closed: number;
  pending: number;
  rejected: number;
  depositLost: number;
  /** Tỷ lệ chốt 0..1 trên số phòng đã có kết quả (chốt + không chốt + bỏ cọc) */
  closeRate: number;
  grossCommission: number;
  /** HH đã nhận từ công ty */
  grossReceived: number;
  ctvCommission: number;
  /** Thưởng theo phòng */
  bonus: number;
  /** Thưởng ngoài của tháng, không gắn với phòng */
  extraBonus: number;
  /** HH + thưởng phòng + thưởng ngoài */
  ctvTotal: number;
  paid: number;
  owed: number;
  profit: number;
  profitReceived: number;
  profitPending: number;
}

export interface DashboardDto {
  month: string;
  totals: Omit<CtvReportRow, 'ctvId' | 'ctvName' | 'isOwner' | 'active'> & {
    /** HH CTV của phòng đã thu tiền chủ nhà nhưng chưa trả CTV */
    holdingForCtv: number;
    /**
     * Thưởng công ty của tháng, không thuộc CTV nào. Đã cộng sẵn vào profit, profitReceived, profitPending;
     * chưa cộng vào grossCommission, grossReceived (hai số này chỉ là HH của phòng).
     */
    companyBonus: number;
    /** Phần thưởng công ty đã nhận */
    companyBonusReceived: number;
  };
  rows: CtvReportRow[];
}

/** Một lần tiền vào (nhận HH của một phòng, nhận thưởng công ty) hoặc tiền ra (một lần trả CTV) */
export interface MoneyHistoryItem {
  type: 'RECEIVED' | 'COMPANY_BONUS' | 'PAID';
  /** id phòng (RECEIVED), id khoản thưởng (COMPANY_BONUS) hoặc id lần trả (PAID) */
  id: number;
  /** yyyy-MM-dd: ngày nhận hoặc ngày trả do admin ghi */
  date: string;
  amount: number;
  /** Rỗng với thưởng công ty */
  ctvName: string;
  note: string | null;
  /** Các phòng của khoản tiền này. RECEIVED luôn có đúng 1 phòng, COMPANY_BONUS không có */
  deals: Array<{ id: number; roomCode: string | null; address: string; amount: number }>;
  /** PAID: thưởng ngoài trong lần trả. COMPANY_BONUS: chính khoản thưởng đó. RECEIVED: rỗng */
  bonuses: Array<{ id: number; month: string; note: string | null; amount: number }>;
}

/** Lịch sử nhận / trả tiền của một tháng, tính theo ngày tiền vào, ra (không theo ngày xem phòng) */
export interface MoneyHistoryDto {
  month: string;
  received: number;
  paid: number;
  /** Mới nhất lên đầu */
  items: MoneyHistoryItem[];
}

// ---------- Quyền xem & cổng CTV ----------

export interface ViewPolicyDto {
  showRoomCode: boolean;
  showAddress: boolean;
  showPrice: boolean;
  showViewDate: boolean;
  showCustomerName: boolean;
  showCustomerPhone: boolean;
  showCtvRate: boolean;
  showCtvCommission: boolean;
  showBonus: boolean;
  showPaymentStatus: boolean;
  showPayoutHistory: boolean;
  showNote: boolean;
  visibleStatuses: DealStatus[];
  visibleFrom: string | null;
}

export interface CtvViewPolicyDto {
  /** true = CTV có quyền riêng, false = dùng mặc định */
  custom: boolean;
  policy: ViewPolicyDto;
}

/** Phòng CTV được xem. Trường không được phép xem thì không có trong dữ liệu */
export interface PortalDealDto {
  id: number;
  status: DealStatus;
  /** Nguyên văn form phòng CTV đã gửi (có cả SĐT khách). null = phòng nhập tay, không có form */
  form: string | null;
  roomCode?: string | null;
  address?: string;
  area?: string | null;
  price?: number;
  viewDate?: string;
  /** Giờ xem ghi trong form, ví dụ "2r chiều 3/11". Đi cùng quyền xem ngày */
  viewTimeText?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  ctvRateBps?: number;
  ctvCommission?: number;
  bonus?: number;
  ctvTotal?: number;
  paid?: boolean;
  paidAt?: string | null;
  note?: string | null;
}

export interface PortalPayoutDto {
  id: number;
  paidAt: string;
  amount: number;
  dealCount: number;
  bonusCount: number;
  note: string | null;
}

/** Thưởng ngoài CTV được xem (cùng quyền với tiền thưởng) */
export interface PortalExtraBonusDto {
  id: number;
  amount: number;
  note: string | null;
  /** Chỉ có khi được xem trạng thái nhận tiền */
  paid?: boolean;
  paidAt?: string | null;
}

export interface PortalOverviewDto {
  ctvName: string;
  month: string;
  policy: Pick<
    ViewPolicyDto,
    'showCtvCommission' | 'showBonus' | 'showPaymentStatus' | 'showPayoutHistory' | 'showCtvRate'
  >;
  summary: {
    dealCount: number;
    closedCount: number;
    depositLostCount: number;
    ctvCommission?: number;
    bonus?: number;
    extraBonus?: number;
    ctvTotal?: number;
    paid?: number;
    unpaid?: number;
    /** Còn được nhận ở mọi tháng (theo quyền xem). Chỉ có khi được xem trạng thái nhận tiền */
    unpaidAllTime?: number;
  };
  deals: PortalDealDto[];
  /** Chỉ có khi được xem tiền thưởng */
  extraBonuses?: PortalExtraBonusDto[];
  payouts?: PortalPayoutDto[];
}

// ---------- Nhập Excel ----------

export type ImportRowStatus = 'ok' | 'error' | 'duplicate';

export interface ImportRowDto {
  row: number;
  status: ImportRowStatus;
  message: string | null;
  ctvName: string;
  dealStatus: DealStatus | null;
  address: string | null;
  price: number | null;
  rateBps: number | null;
  viewDate: string | null;
  viewDateGuessed: boolean;
  received: boolean;
  transferred: boolean;
  bonus: number;
  grossCommission: number;
  ctvCommission: number;
}

export interface ImportResultDto {
  dryRun: boolean;
  rows: ImportRowDto[];
  ctvNames: string[];
  newCtvNames: string[];
  okCount: number;
  errorCount: number;
  duplicateCount: number;
  /** Số phòng đã ghi (khi không phải xem trước) */
  imported: number;
  payoutsCreated: number;
}

/** Lỗi API trả về */
export interface ApiErrorBody {
  statusCode: number;
  message: string;
  /** Lỗi theo từng trường khi dữ liệu không hợp lệ */
  fieldErrors?: Record<string, string>;
}
