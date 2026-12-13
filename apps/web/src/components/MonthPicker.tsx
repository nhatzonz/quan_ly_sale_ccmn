import { useCallback, useEffect } from 'react'
import { LeftOutlined, RightOutlined } from '@ant-design/icons'
import { Button, DatePicker, Space } from 'antd'
import dayjs from 'dayjs'
import { currentMonth, MONTH_PATTERN } from '@ccmn/shared'
import { useLocation, useNavigationType, useSearchParams } from 'react-router'
import { getSavedMonth, saveMonth } from '../utils/savedMonth'

/**
 * Tháng đang xem: nằm trên URL (?thang=2026-11) và được nhớ trên máy tới khi đăng xuất,
 * nên sang trang khác hoặc mở lại web vẫn đúng tháng. Chưa chọn thì là tháng hiện tại theo giờ Việt Nam.
 */
export function useMonthParam(): [string, (month: string) => void] {
  const [params, setParams] = useSearchParams()
  const raw = params.get('thang')
  const urlMonth = raw && MONTH_PATTERN.test(raw) ? raw : null
  // Bấm quay lại: URL cũ có thể mang tháng trước khi đổi, nên theo tháng đã nhớ.
  // key 'default' là lần mở trang đầu tiên (ví dụ mở từ link), khi đó theo URL.
  const { key } = useLocation()
  const goingBack = useNavigationType() === 'POP' && key !== 'default'
  const month = (goingBack ? null : urlMonth) ?? getSavedMonth() ?? currentMonth()
  const setMonth = useCallback(
    (m: string) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set('thang', m)
          next.delete('trang')
          return next
        },
        { replace: true },
      ),
    [setParams],
  )
  useEffect(() => {
    if (raw === null) return
    if (raw === month) saveMonth(month)
    else setMonth(month)
  }, [raw, month, setMonth])
  return [month, setMonth]
}

interface Props {
  value: string
  onChange: (month: string) => void
}

/** Chọn tháng có nút lùi / tiến một tháng */
export function MonthPicker({ value, onChange }: Props) {
  const shift = (n: number) => onChange(dayjs(`${value}-01`).add(n, 'month').format('YYYY-MM'))
  return (
    <Space.Compact>
      <Button icon={<LeftOutlined />} onClick={() => shift(-1)} aria-label="Tháng trước" />
      <DatePicker
        picker="month"
        allowClear={false}
        value={dayjs(`${value}-01`)}
        format="[Tháng] MM/YYYY"
        onChange={(d) => d && onChange(d.format('YYYY-MM'))}
        style={{ width: 165 }}
        inputReadOnly
      />
      <Button icon={<RightOutlined />} onClick={() => shift(1)} aria-label="Tháng sau" />
    </Space.Compact>
  )
}
