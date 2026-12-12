export const APP_NAME = 'NVN HOME'

/** Màu thương hiệu lấy từ logo */
export const BRAND = {
  green: '#258255',
  greenDark: '#17402c',
  greenLight: '#7bca9d',
}

interface Props {
  /** Cỡ icon (px) */
  size?: number
  /** Màu chữ tên web. Không truyền thì chỉ hiện icon */
  textColor?: string
  /** Dòng chữ nhỏ dưới tên */
  subtitle?: string
}

/** Logo NVN HOME: icon và tên web */
export function Logo({ size = 36, textColor, subtitle }: Props) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <img src="/logo.svg" width={size} height={size} alt={APP_NAME} style={{ display: 'block', flexShrink: 0 }} />
      {textColor && (
        <div style={{ lineHeight: 1.2, color: textColor }}>
          <div style={{ fontWeight: 800, fontSize: size * 0.48, letterSpacing: 0.5 }}>{APP_NAME}</div>
          {subtitle && <div style={{ fontSize: 12, opacity: 0.75 }}>{subtitle}</div>}
        </div>
      )}
    </div>
  )
}
