import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  BulkResultDto,
  CompanyBonusDto,
  CompanyBonusInput,
  CtvViewPolicyDto,
  DashboardDto,
  DealBulkInput,
  DealCreateInput,
  DealDto,
  DealListResponse,
  DealStage,
  DealStatus,
  DealUpdateInput,
  DuplicateDealDto,
  ExtraBonusCreateInput,
  ExtraBonusDto,
  ExtraBonusListQuery,
  ImportResultDto,
  MoneyHistoryDto,
  OutstandingDto,
  PayoutCreateInput,
  PayoutDto,
  PortalOverviewDto,
  ViewPolicyDto,
  ViewPolicyInput,
} from '@ccmn/shared'
import { api } from './client'

/** Các nhóm dữ liệu phụ thuộc vào phòng: đổi phòng thì tải lại hết */
const MONEY_KEYS = ['deals', 'dashboard', 'outstanding', 'unpaid', 'payouts', 'extra-bonuses', 'company-bonuses', 'money-history', 'portal'] as const

/** Tải lại mọi dữ liệu liên quan đến tiền */
function useInvalidateMoney() {
  const qc = useQueryClient()
  return () => Promise.all(MONEY_KEYS.map((key) => qc.invalidateQueries({ queryKey: [key] })))
}

// ---------- Phòng ----------

export interface DealFilter {
  month?: string
  ctvId?: number
  status?: DealStatus[]
  stage?: DealStage[]
  received?: 'yes' | 'no'
  paid?: 'yes' | 'no'
  search?: string
  page?: number
  pageSize?: number
}

/** Chuyển bộ lọc thành tham số gửi API */
export function dealFilterQuery(f: DealFilter) {
  return {
    month: f.month,
    ctvId: f.ctvId,
    status: f.status?.length ? f.status.join(',') : undefined,
    stage: f.stage?.length ? f.stage.join(',') : undefined,
    received: f.received,
    paid: f.paid,
    search: f.search,
    page: f.page,
    pageSize: f.pageSize,
  }
}

/** Danh sách phòng theo bộ lọc, kèm tổng tiền */
export function useDeals(filter: DealFilter) {
  return useQuery({
    queryKey: ['deals', 'list', filter],
    queryFn: () => api<DealListResponse>('/deals', { query: dealFilterQuery(filter) }),
    placeholderData: keepPreviousData,
  })
}

/**
 * Một phòng để sửa. Không tự tải lại khi quay lại cửa sổ, để không xoá phần đang sửa dở.
 * null = thêm mới, không gọi API.
 */
export function useDeal(id: number | null) {
  return useQuery({
    queryKey: ['deals', 'one', id],
    queryFn: () => api<DealDto>(`/deals/${id}`),
    enabled: id !== null,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })
}

/** Phòng khác có cùng SĐT khách (cảnh báo trùng) */
export function useDuplicateDeals(phone: string | null | undefined, excludeId?: number) {
  const clean = (phone ?? '').replace(/\D/g, '')
  return useQuery({
    queryKey: ['deals', 'duplicates', clean, excludeId],
    queryFn: () => api<DuplicateDealDto[]>('/deals/duplicates', { query: { phone: clean, excludeId } }),
    enabled: clean.length >= 9,
    staleTime: 30_000,
  })
}

/** Thêm phòng */
export function useCreateDeal() {
  const invalidate = useInvalidateMoney()
  return useMutation({
    mutationFn: (input: DealCreateInput) => api<DealDto>('/deals', { method: 'POST', body: input }),
    onSuccess: invalidate,
  })
}

/** Sửa phòng */
export function useUpdateDeal() {
  const invalidate = useInvalidateMoney()
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: DealUpdateInput }) =>
      api<DealDto>(`/deals/${id}`, { method: 'PATCH', body: input }),
    onSuccess: invalidate,
  })
}

/** Xoá phòng */
export function useDeleteDeal() {
  const invalidate = useInvalidateMoney()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/deals/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  })
}

/** Thao tác hàng loạt trên nhiều phòng */
export function useBulkDeals() {
  const invalidate = useInvalidateMoney()
  return useMutation({
    mutationFn: (input: DealBulkInput) => api<BulkResultDto>('/deals/bulk', { method: 'POST', body: input }),
    onSuccess: invalidate,
  })
}

// ---------- Thanh toán ----------

/** CTV đang được nợ tiền */
export function useOutstanding() {
  return useQuery({ queryKey: ['outstanding'], queryFn: () => api<OutstandingDto[]>('/payouts/outstanding') })
}

/** Phòng chưa trả tiền của một CTV */
export function useUnpaidDeals(ctvId: number | null) {
  return useQuery({
    queryKey: ['unpaid', ctvId],
    queryFn: () => api<DealDto[]>(`/payouts/unpaid/${ctvId}`),
    enabled: ctvId !== null,
  })
}

/** Lịch sử nhận tiền từ công ty và trả CTV trong một tháng */
export function useMoneyHistory(month: string) {
  return useQuery({
    queryKey: ['money-history', month],
    queryFn: () => api<MoneyHistoryDto>('/reports/money-history', { query: { month } }),
  })
}

/** Lịch sử thanh toán */
export function usePayouts(filter: { ctvId?: number; month?: string }) {
  return useQuery({
    queryKey: ['payouts', filter],
    queryFn: () => api<PayoutDto[]>('/payouts', { query: filter }),
    placeholderData: keepPreviousData,
  })
}

/** Các phòng thuộc một đợt thanh toán */
export function usePayoutDeals(payoutId: number | null) {
  return useQuery({
    queryKey: ['payouts', 'deals', payoutId],
    queryFn: () => api<DealDto[]>(`/payouts/${payoutId}/deals`),
    enabled: payoutId !== null,
  })
}

/** Ghi nhận đã trả tiền cho CTV */
export function useCreatePayout() {
  const invalidate = useInvalidateMoney()
  return useMutation({
    mutationFn: (input: PayoutCreateInput) => api<PayoutDto>('/payouts', { method: 'POST', body: input }),
    onSuccess: invalidate,
  })
}

/** Huỷ đợt thanh toán: các phòng trở lại chưa trả */
export function useDeletePayout() {
  const invalidate = useInvalidateMoney()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/payouts/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  })
}

// ---------- Thưởng ngoài ----------

/** Các khoản thưởng ngoài theo tháng, CTV, đợt trả hoặc đã chuyển hay chưa */
export function useExtraBonuses(filter: ExtraBonusListQuery) {
  return useQuery({
    queryKey: ['extra-bonuses', filter],
    queryFn: () => api<ExtraBonusDto[]>('/extra-bonuses', { query: filter }),
  })
}

/** Thêm (không có id) hoặc sửa khoản thưởng ngoài */
export function useSaveExtraBonus() {
  const invalidate = useInvalidateMoney()
  return useMutation({
    mutationFn: ({ id, input: { ctvId, ...rest } }: { id?: number; input: ExtraBonusCreateInput }) =>
      id === undefined
        ? api<ExtraBonusDto>('/extra-bonuses', { method: 'POST', body: { ctvId, ...rest } })
        : api<ExtraBonusDto>(`/extra-bonuses/${id}`, { method: 'PATCH', body: rest }),
    onSuccess: invalidate,
  })
}

/** Xoá khoản thưởng ngoài chưa chuyển */
export function useDeleteExtraBonus() {
  const invalidate = useInvalidateMoney()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/extra-bonuses/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  })
}

// ---------- Thưởng công ty ----------

/** Các khoản công ty thưởng chủ nhóm trong tháng */
export function useCompanyBonuses(month: string) {
  return useQuery({
    queryKey: ['company-bonuses', month],
    queryFn: () => api<CompanyBonusDto[]>('/company-bonuses', { query: { month } }),
  })
}

/** Thêm (không có id) hoặc sửa khoản thưởng công ty */
export function useSaveCompanyBonus() {
  const invalidate = useInvalidateMoney()
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: CompanyBonusInput }) =>
      id === undefined
        ? api<CompanyBonusDto>('/company-bonuses', { method: 'POST', body: input })
        : api<CompanyBonusDto>(`/company-bonuses/${id}`, { method: 'PUT', body: input }),
    onSuccess: invalidate,
  })
}

/** Xoá khoản thưởng công ty */
export function useDeleteCompanyBonus() {
  const invalidate = useInvalidateMoney()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/company-bonuses/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  })
}

// ---------- Báo cáo ----------

/** Số liệu tổng quan của tháng */
export function useDashboard(month: string) {
  return useQuery({
    queryKey: ['dashboard', month],
    queryFn: () => api<DashboardDto>('/reports/dashboard', { query: { month } }),
    placeholderData: keepPreviousData,
  })
}

// ---------- Quyền xem & cổng CTV ----------

/** Quyền xem mặc định cho mọi CTV */
export function useDefaultViewPolicy() {
  return useQuery({ queryKey: ['view-policy', 'default'], queryFn: () => api<ViewPolicyDto>('/view-policy/default') })
}

/** Lưu quyền xem mặc định */
export function useSaveDefaultViewPolicy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ViewPolicyInput) => api<ViewPolicyDto>('/view-policy/default', { method: 'PUT', body: input }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['view-policy'] })
      void qc.invalidateQueries({ queryKey: ['portal'] })
    },
  })
}

/** Quyền xem của một CTV */
export function useCtvViewPolicy(ctvId: number | null) {
  return useQuery({
    queryKey: ['view-policy', 'ctv', ctvId],
    queryFn: () => api<CtvViewPolicyDto>(`/ctvs/${ctvId}/view-policy`),
    enabled: ctvId !== null,
  })
}

/** Lưu quyền riêng, hoặc gỡ quyền riêng (input null) để dùng lại mặc định */
export function useSaveCtvViewPolicy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ ctvId, input }: { ctvId: number; input: ViewPolicyInput | null }) =>
      input
        ? api<CtvViewPolicyDto>(`/ctvs/${ctvId}/view-policy`, { method: 'PUT', body: input })
        : api<CtvViewPolicyDto>(`/ctvs/${ctvId}/view-policy`, { method: 'DELETE' }),
    onSuccess: (data, { ctvId }) => {
      qc.setQueryData(['view-policy', 'ctv', ctvId], data)
      void qc.invalidateQueries({ queryKey: ['portal'] })
    },
  })
}

/** Dữ liệu CTV đang đăng nhập được xem */
export function useMyOverview(month: string) {
  return useQuery({
    queryKey: ['portal', 'me', month],
    queryFn: () => api<PortalOverviewDto>('/me/overview', { query: { month } }),
    placeholderData: keepPreviousData,
  })
}

/** Admin xem trước đúng những gì CTV thấy */
export function usePortalPreview(ctvId: number | null, month: string) {
  return useQuery({
    queryKey: ['portal', 'preview', ctvId, month],
    queryFn: () => api<PortalOverviewDto>(`/ctvs/${ctvId}/portal-preview`, { query: { month } }),
    enabled: ctvId !== null,
    placeholderData: keepPreviousData,
  })
}

// ---------- Nhập Excel ----------

export interface ImportExcelInput {
  file: File
  fallbackDate: string
  ownerName?: string | null
  dryRun: boolean
}

/** Nhập file Excel cũ: xem trước (dryRun) hoặc ghi thật */
export function useImportExcel() {
  const qc = useQueryClient()
  const invalidate = useInvalidateMoney()
  return useMutation({
    mutationFn: ({ file, fallbackDate, ownerName, dryRun }: ImportExcelInput) => {
      const form = new FormData()
      form.append('fallbackDate', fallbackDate)
      if (ownerName) form.append('ownerName', ownerName)
      form.append('dryRun', String(dryRun))
      form.append('file', file)
      return api<ImportResultDto>('/import/excel', { method: 'POST', body: form })
    },
    onSuccess: (result) => {
      if (result.dryRun) return
      void invalidate()
      void qc.invalidateQueries({ queryKey: ['ctvs'] })
    },
  })
}
