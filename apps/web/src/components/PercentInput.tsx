import { InputNumber, type InputNumberProps } from 'antd'
import { bpsToPercent, percentToBps } from '@ccmn/shared'

type Props = Omit<InputNumberProps<number>, 'value' | 'onChange'> & {
  /** Giá trị phần vạn (40% = 4000) */
  value?: number | null
  onChange?: (bps: number | null) => void
}

/** Ô nhập %: hiển thị theo %, lưu theo phần vạn */
export function PercentInput({ value, onChange, ...rest }: Props) {
  return (
    <InputNumber<number>
      min={0}
      max={100}
      step={0.5}
      precision={2}
      suffix="%"
      inputMode="decimal"
      style={{ width: 140 }}
      {...rest}
      value={value === null || value === undefined ? null : bpsToPercent(value)}
      onChange={(v) => onChange?.(v === null ? null : percentToBps(v))}
    />
  )
}

/** Hiển thị phần vạn thành chuỗi %: 4000 -> "40%" */
export function formatPercent(bps: number): string {
  return `${bpsToPercent(bps).toLocaleString('vi-VN')}%`
}
