import { useEffect, useState } from 'react'
import { Input, type InputProps } from 'antd'
import { formatVND, parseMoneyVN } from '@ccmn/shared'

type Props = Omit<InputProps, 'value' | 'onChange'> & {
  value?: number | null
  onChange?: (value: number | null) => void
  /** Số nhỏ hiểu là triệu (gõ 6.2 = 6.200.000). Dùng cho giá phòng */
  smallNumberAsMillion?: boolean
}

/**
 * Ô nhập tiền gõ nhanh kiểu Việt Nam: 6tr2, 6.2tr, 500k, 4.100.000.
 * Khi rời ô thì hiện lại dạng 6.200.000.
 */
export function MoneyInput({ value, onChange, smallNumberAsMillion, onBlur, ...rest }: Props) {
  const [text, setText] = useState(value == null ? '' : formatVND(value))

  // Giá trị đổi từ bên ngoài (đổ dữ liệu vào form) thì cập nhật chữ đang hiện
  useEffect(() => {
    setText((current) => {
      const parsed = parseMoneyVN(current, { smallNumberAsMillion })
      if (parsed === (value ?? null)) return current
      return value == null ? '' : formatVND(value)
    })
  }, [value, smallNumberAsMillion])

  return (
    <Input
      inputMode="text"
      autoComplete="off"
      suffix="đ"
      {...rest}
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        onChange?.(e.target.value.trim() ? parseMoneyVN(e.target.value, { smallNumberAsMillion }) : null)
      }}
      onBlur={(e) => {
        if (value != null) setText(formatVND(value))
        onBlur?.(e)
      }}
    />
  )
}
