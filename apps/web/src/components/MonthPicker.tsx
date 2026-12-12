import { useCallback } from 'react'
import { LeftOutlined, RightOutlined } from '@ant-design/icons'
import { Button, DatePicker, Space } from 'antd'
import dayjs from 'dayjs'
import { currentMonth, MONTH_PATTERN } from '@ccmn/shared'
import { useSearchParams } from 'react-router'

/**
 * Tháng đang xem, lưu trên URL (?thang=2026-11) để tải lại trang hoặc gửi link vẫn giữ tháng.
 * Mặc định là tháng hiện tại theo giờ Việt Nam.
 */
export function useMonthParam(): [string, (month: string) => void] {
  const [params, setParams] = useSearchParams()
  const raw = params.get('thang')
  const month = raw && MONTH_PATTERN.test(raw) ? raw : currentMonth()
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
