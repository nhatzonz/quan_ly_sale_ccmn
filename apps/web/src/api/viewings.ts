import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ViewingDto, ViewingInput } from '@ccmn/shared'
import { api } from './client'

/** Khách hẹn xem phòng: dữ liệu riêng, không liên quan tới các nhóm dữ liệu phòng và tiền */
const KEY = ['viewings'] as const

/** Lịch hẹn của người đang đăng nhập */
export function useViewings() {
  return useQuery({ queryKey: KEY, queryFn: () => api<ViewingDto[]>('/viewings') })
}

/** Thêm (không có id) hoặc sửa lịch hẹn */
export function useSaveViewing() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: ViewingInput }) =>
      id === undefined
        ? api<ViewingDto>('/viewings', { method: 'POST', body: input })
        : api<ViewingDto>(`/viewings/${id}`, { method: 'PUT', body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}

/** Xoá lịch hẹn */
export function useDeleteViewing() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/viewings/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}
