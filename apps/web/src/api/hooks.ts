import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  AccountCredentialsDto,
  ChangePasswordInput,
  CreateAccountInput,
  CtvCreateInput,
  CtvDto,
  CtvUpdateInput,
  LoginInput,
  MeDto,
  SettingsDto,
  SettingsInput,
} from '@ccmn/shared'
import { clearSavedMonth } from '../utils/savedMonth'
import { api, ApiError } from './client'

export const queryKeys = {
  me: ['me'] as const,
  ctvs: (filter?: CtvListFilter) => (filter ? (['ctvs', filter] as const) : (['ctvs'] as const)),
  settings: ['settings'] as const,
}

// ---------- Đăng nhập ----------

/** Người dùng đang đăng nhập. null = chưa đăng nhập */
export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: async () => {
      try {
        return await api<MeDto>('/auth/me', { silentAuth: true })
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null
        throw error
      }
    },
    staleTime: 5 * 60_000,
  })
}

/** Đăng nhập */
export function useLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: LoginInput) => api<MeDto>('/auth/login', { method: 'POST', body: input }),
    onSuccess: (me) => {
      qc.clear()
      qc.setQueryData(queryKeys.me, me)
    },
  })
}

/** Đăng xuất: xoá toàn bộ dữ liệu đã tải và tháng đang nhớ */
export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api<void>('/auth/logout', { method: 'POST' }),
    onSettled: () => {
      clearSavedMonth()
      qc.clear()
      qc.setQueryData(queryKeys.me, null)
    },
  })
}

/** Đổi mật khẩu */
export function useChangePassword() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ChangePasswordInput) => api<MeDto>('/auth/change-password', { method: 'POST', body: input }),
    onSuccess: (me) => qc.setQueryData(queryKeys.me, me),
  })
}

// ---------- CTV ----------

export interface CtvListFilter {
  search?: string
  active?: boolean
}

/** Danh sách CTV */
export function useCtvs(filter: CtvListFilter = {}) {
  return useQuery({
    queryKey: queryKeys.ctvs(filter),
    queryFn: () => api<CtvDto[]>('/ctvs', { query: { search: filter.search, active: filter.active } }),
    placeholderData: (prev) => prev,
  })
}

/** Làm mới danh sách CTV sau khi thay đổi */
function useInvalidateCtvs() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: queryKeys.ctvs() })
}

/** Thêm CTV */
export function useCreateCtv() {
  const invalidate = useInvalidateCtvs()
  return useMutation({
    mutationFn: (input: CtvCreateInput) => api<CtvDto>('/ctvs', { method: 'POST', body: input }),
    onSuccess: invalidate,
  })
}

/** Sửa CTV */
export function useUpdateCtv() {
  const invalidate = useInvalidateCtvs()
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: CtvUpdateInput }) =>
      api<CtvDto>(`/ctvs/${id}`, { method: 'PATCH', body: input }),
    onSuccess: invalidate,
  })
}

/** Xoá CTV */
export function useDeleteCtv() {
  const invalidate = useInvalidateCtvs()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/ctvs/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  })
}

/** Tạo tài khoản cho CTV */
export function useCreateAccount() {
  const invalidate = useInvalidateCtvs()
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: CreateAccountInput }) =>
      api<AccountCredentialsDto>(`/ctvs/${id}/account`, { method: 'POST', body: input }),
    onSuccess: invalidate,
  })
}

/** Đặt lại mật khẩu cho CTV */
export function useResetPassword() {
  const invalidate = useInvalidateCtvs()
  return useMutation({
    mutationFn: (id: number) =>
      api<AccountCredentialsDto>(`/ctvs/${id}/account/reset-password`, { method: 'POST' }),
    onSuccess: invalidate,
  })
}

/** Khoá / mở khoá tài khoản CTV */
export function useSetAccountActive() {
  const invalidate = useInvalidateCtvs()
  return useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      api<CtvDto>(`/ctvs/${id}/account`, { method: 'PATCH', body: { active } }),
    onSuccess: invalidate,
  })
}

// ---------- Cài đặt ----------

/** Cấu hình hệ thống */
export function useSettings(enabled = true) {
  return useQuery({
    queryKey: queryKeys.settings,
    queryFn: () => api<SettingsDto>('/settings'),
    enabled,
  })
}

/** Lưu cấu hình */
export function useUpdateSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: SettingsInput) => api<SettingsDto>('/settings', { method: 'PATCH', body: input }),
    onSuccess: (data) => qc.setQueryData(queryKeys.settings, data),
  })
}
