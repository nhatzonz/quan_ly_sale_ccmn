import { RightOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router'
import { formatVND } from '@ccmn/shared'

/** Màu số của ô: thường, xanh (tiền đã có / lãi), cảnh báo (chưa nhận / còn nợ) */
type Tone = 'plain' | 'good' | 'warn'

/** Một nhóm số liệu: tiêu đề, chú thích cách tính và các ô số tiền */
export interface SumGroup {
  title: string
  note: string
  accent: 'blue' | 'orange' | 'green'
  /** Bấm vào bất kỳ chỗ nào trên thẻ thì mở trang này (khi đó các ô không có đường dẫn riêng) */
  to?: string
  /** Bấm vào thẻ thì chạy hàm này (mở chi tiết tại chỗ), dùng thay cho `to` */
  onClick?: () => void
  cells: Array<{ title: string; value: number; tone: Tone; to?: string }>
}

/** Thẻ số liệu dùng trên Tổng quan và báo cáo chi tiết */
export function SumCard({ group: g }: { group: SumGroup }) {
  const navigate = useNavigate()
  const { to: cardTo } = g
  const onCardClick = g.onClick ?? (cardTo ? () => navigate(cardTo) : undefined)
  const body = (
    <>
      <span className="sum-card-head">
        <b>
          {g.title}
          {onCardClick && <RightOutlined />}
        </b>
        <span>{g.note}</span>
      </span>
      <span className="sum-cells" style={{ gridTemplateColumns: `repeat(${g.cells.length}, 1fr)` }}>
        {g.cells.map((c) => {
          const cls = `sum-cell tone-${c.tone}${c.value === 0 ? ' zero' : ''}`
          const to = onCardClick ? undefined : c.to
          const content = (
            <>
              <span className="sum-cell-label">
                {c.title}
                {to && <RightOutlined />}
              </span>
              <span className="sum-cell-value money">{formatVND(c.value)}</span>
            </>
          )
          return to ? (
            <button key={c.title} type="button" className={cls} onClick={() => navigate(to)}>
              {content}
            </button>
          ) : (
            <span key={c.title} className={cls}>
              {content}
            </span>
          )
        })}
      </span>
    </>
  )
  const cls = `sum-card accent-${g.accent}`
  return onCardClick ? (
    <button type="button" className={cls} onClick={onCardClick}>
      {body}
    </button>
  ) : (
    <section className={cls}>{body}</section>
  )
}
