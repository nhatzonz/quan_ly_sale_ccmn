import { Grid } from 'antd'

/** Màn hình điện thoại (rộng dưới 768px) */
export function useIsMobile(): boolean {
  const screens = Grid.useBreakpoint()
  // Lần render đầu chưa đo được thì đoán theo chiều rộng cửa sổ
  if (screens.md === undefined) return typeof window !== 'undefined' && window.innerWidth < 768
  return !screens.md
}
