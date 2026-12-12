import { useState } from 'react'
import { CalendarOutlined, DownOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons'
import { Drawer, Popover } from 'antd'
import dayjs from 'dayjs'
import { useIsMobile } from '../utils/responsive'
import { MonthGrid } from './MonthGrid'

interface Props {
  value: string
  onChange: (month: string) => void
}

/**
 * Chọn tháng dạng viên: nút lùi / tiến một tháng hai bên, bấm giữa mở lưới 12 tháng.
 * Máy tính mở dạng popup, điện thoại mở tấm trượt từ dưới lên.
 */
export function MonthSwitcher({ value, onChange }: Props) {
  const isMobile = useIsMobile()
  const [open, setOpen] = useState(false)
  const shift = (n: number) => onChange(dayjs(`${value}-01`).add(n, 'month').format('YYYY-MM'))

  /** Chọn tháng trong lưới rồi đóng */
  const pick = (m: string) => {
    onChange(m)
    setOpen(false)
  }

  const grid = <MonthGrid key={value} value={value} onChange={pick} />
  const label = (
    <button type="button" className="month-switch-label" onClick={() => setOpen(true)}>
      <CalendarOutlined />
      <span>
        Tháng {Number(value.slice(5))}/{value.slice(0, 4)}
      </span>
      <DownOutlined style={{ fontSize: 10 }} />
    </button>
  )

  return (
    <div className="month-switch">
      <button type="button" className="month-switch-arrow" aria-label="Tháng trước" onClick={() => shift(-1)}>
        <LeftOutlined />
      </button>
      {isMobile ? (
        label
      ) : (
        <Popover
          open={open}
          onOpenChange={setOpen}
          trigger="click"
          placement="bottom"
          content={<div style={{ width: 300 }}>{grid}</div>}
        >
          {label}
        </Popover>
      )}
      <button type="button" className="month-switch-arrow" aria-label="Tháng sau" onClick={() => shift(1)}>
        <RightOutlined />
      </button>
      {isMobile && (
        <Drawer placement="bottom" size="auto" title="Chọn tháng" open={open} onClose={() => setOpen(false)}>
          {grid}
        </Drawer>
      )}
    </div>
  )
}
