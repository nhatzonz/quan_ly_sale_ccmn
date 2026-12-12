import { createContext, useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** Chỗ trống trên thanh header để trang con đặt thanh tìm kiếm, bộ lọc */
export const HeaderSlotContext = createContext<HTMLElement | null>(null)

/** Đưa nội dung lên thanh header của khung admin */
export function HeaderPortal({ children }: { children: ReactNode }) {
  const el = useContext(HeaderSlotContext)
  return el ? createPortal(children, el) : null
}
