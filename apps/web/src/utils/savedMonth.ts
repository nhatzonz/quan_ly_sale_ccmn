import { currentMonth, MONTH_PATTERN } from '@ccmn/shared'

/** Tháng đang xem, nhớ trên máy (localStorage) để mở lại web hoặc sang trang khác vẫn đúng tháng. Đăng xuất thì quên */
const KEY = 'nvn-thang-dang-xem'

/** Tháng đã nhớ. null = chưa chọn, dùng tháng hiện tại */
export function getSavedMonth(): string | null {
  try {
    const v = localStorage.getItem(KEY)
    return v && MONTH_PATTERN.test(v) ? v : null
  } catch {
    // Trình duyệt chặn lưu trữ (ẩn danh): coi như chưa chọn
    return null
  }
}

/** Nhớ tháng đang xem. Tháng hiện tại thì không cần nhớ, để sang tháng mới tự chuyển theo */
export function saveMonth(month: string): void {
  if (month === currentMonth()) return clearSavedMonth()
  try {
    localStorage.setItem(KEY, month)
  } catch {
    // Không lưu được thì vẫn dùng bình thường trong trang
  }
}

/** Quên tháng đã nhớ (đăng xuất, đặt lại bộ lọc) */
export function clearSavedMonth(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Không có gì để quên
  }
}
