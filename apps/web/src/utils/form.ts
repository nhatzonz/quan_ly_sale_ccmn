import type { FormInstance } from 'antd'
import { ApiError } from '../api/client'

/**
 * Hiện lỗi server dưới đúng ô nhập. Trả về true nếu đã gắn được lỗi vào ô,
 * false nếu là lỗi chung (gọi nơi khác hiện thông báo).
 */
export function applyServerErrors(form: FormInstance, error: unknown): boolean {
  if (!(error instanceof ApiError) || !error.fieldErrors) return false
  const fields = Object.entries(error.fieldErrors)
    .filter(([name]) => name !== '_' && form.getFieldInstance(name) !== undefined)
    .map(([name, message]) => ({ name, errors: [message] }))
  form.setFields(fields)
  return fields.length > 0
}

/** Lấy nội dung lỗi để hiện thông báo */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Có lỗi xảy ra, vui lòng thử lại'
}

/**
 * Sao chép văn bản vào bộ nhớ tạm.
 * navigator.clipboard chỉ chạy trên HTTPS hoặc localhost, nên có cách dự phòng khi mở qua IP mạng LAN.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const el = document.createElement('textarea')
    el.value = text
    el.style.position = 'fixed'
    el.style.opacity = '0'
    document.body.appendChild(el)
    el.select()
    const ok = document.execCommand('copy')
    el.remove()
    return ok
  }
}
