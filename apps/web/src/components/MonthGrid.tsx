import { useState } from 'react'
import { LeftOutlined, RightOutlined } from '@ant-design/icons'
import { Button } from 'antd'
import { currentMonth } from '@ccmn/shared'

interface Props {
  value: string
  onChange: (month: string) => void
}

/** Chọn tháng dạng lưới 12 ô, đổi năm bằng nút hai bên: bấm một chạm trên điện thoại */
export function MonthGrid({ value, onChange }: Props) {
  const [year, setYear] = useState(Number(value.slice(0, 4)))
  const today = currentMonth()

  return (
    <div className="month-grid-wrap">
      <div className="month-grid-year">
        <Button type="text" icon={<LeftOutlined />} aria-label="Năm trước" onClick={() => setYear((y) => y - 1)} />
        <b>{year}</b>
        <Button type="text" icon={<RightOutlined />} aria-label="Năm sau" onClick={() => setYear((y) => y + 1)} />
      </div>
      <div className="month-grid">
        {Array.from({ length: 12 }, (_, i) => {
          const m = `${year}-${String(i + 1).padStart(2, '0')}`
          const cls = ['month-cell', m === value && 'active', m === today && 'today'].filter(Boolean).join(' ')
          return (
            <button key={m} type="button" className={cls} onClick={() => onChange(m)}>
              Th {i + 1}
            </button>
          )
        })}
      </div>
    </div>
  )
}
