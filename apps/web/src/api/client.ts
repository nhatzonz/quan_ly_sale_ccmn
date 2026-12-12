import type { ApiErrorBody } from '@ccmn/shared'

/** Lỗi khi gọi API, có lỗi theo từng trường để hiện dưới ô nhập */
export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly fieldErrors?: Record<string, string>

  constructor(status: number, body: Partial<ApiErrorBody> & { code?: string }) {
    const message = Array.isArray(body.message) ? body.message.join(', ') : body.message
    super(message || 'Có lỗi xảy ra, vui lòng thử lại')
    this.status = status
    this.code = body.code
    this.fieldErrors = body.fieldErrors
  }
}

/** Mã lỗi server trả khi người dùng phải đổi mật khẩu tạm */
export const MUST_CHANGE_PASSWORD_CODE = 'MUST_CHANGE_PASSWORD'

type Listener = (error: ApiError) => void
const authListeners = new Set<Listener>()

/** Đăng ký xử lý khi hết phiên (401) hoặc phải đổi mật khẩu (403 MUST_CHANGE_PASSWORD) */
export function onAuthError(listener: Listener): () => void {
  authListeners.add(listener)
  return () => authListeners.delete(listener)
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  query?: Record<string, string | number | boolean | undefined | null>
  /** Không phát sự kiện hết phiên (dùng cho lệnh lấy thông tin đăng nhập ban đầu) */
  silentAuth?: boolean
}

/** Tạo URL API kèm tham số, bỏ qua tham số rỗng */
export function apiUrl(path: string, query: RequestOptions['query'] = {}): URL {
  const url = new URL(`/api${path}`, window.location.origin)
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
  }
  return url
}

/** Tải file từ API (xuất Excel). Cookie phiên tự đi kèm vì cùng tên miền */
export function downloadFile(path: string, query: RequestOptions['query'] = {}): void {
  const a = document.createElement('a')
  a.href = apiUrl(path, query).toString()
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

/** Gọi API JSON. Cookie phiên được trình duyệt tự gửi kèm. body là FormData thì gửi dạng multipart */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const url = apiUrl(path, options.query)
  const isForm = options.body instanceof FormData

  let res: Response
  try {
    res = await fetch(url, {
      method: options.method ?? 'GET',
      credentials: 'same-origin',
      headers: options.body === undefined || isForm ? undefined : { 'Content-Type': 'application/json' },
      body: options.body === undefined ? undefined : isForm ? (options.body as FormData) : JSON.stringify(options.body),
    })
  } catch {
    throw new ApiError(0, { message: 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.' })
  }

  if (res.status === 204) return undefined as T
  const data: unknown = await res.json().catch(() => ({}))
  if (!res.ok) {
    const error = new ApiError(res.status, data as Partial<ApiErrorBody>)
    const isAuthError = res.status === 401 || (res.status === 403 && error.code === MUST_CHANGE_PASSWORD_CODE)
    if (isAuthError && !options.silentAuth) authListeners.forEach((l) => l(error))
    throw error
  }
  return data as T
}
