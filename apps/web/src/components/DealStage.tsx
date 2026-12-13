import { CheckCircleFilled, CloseCircleFilled } from '@ant-design/icons'
import { Tag, Tooltip } from 'antd'
import dayjs from 'dayjs'
import { DEAL_STAGE_HINT, DEAL_STAGE_LABEL, formatVND, type DealDto, type DealStage } from '@ccmn/shared'

/** Màu theo tiến độ */
export const STAGE_COLOR: Record<DealStage, string> = {
  CHO_CHOT: 'gold',
  CHO_NHAN_HH: 'blue',
  CHUA_TRA_CTV: 'orange',
  UNG_TRUOC: 'purple',
  HOAN_TAT: 'green',
  KHONG_CHOT: 'default',
  BO_COC: 'red',
}

/** Nhãn tiến độ có màu */
export function StageTag({ stage }: { stage: DealStage }) {
  return (
    <Tooltip title={DEAL_STAGE_HINT[stage]}>
      <Tag color={STAGE_COLOR[stage]} style={{ marginInlineEnd: 0 }}>
        {DEAL_STAGE_LABEL[stage]}
      </Tag>
    </Tooltip>
  )
}

const fmt = (d: string) => dayjs(d).format('DD/MM')

/**
 * 3 bước của một phòng như 3 cột trong file Excel cũ:
 * Khách chốt → Nhận HH từ công ty → Chuyển HH cho CTV.
 */
export function StageSteps({ deal }: { deal: DealDto }) {
  if (deal.status === 'KHONG_CHOT' || deal.status === 'BO_COC') {
    return (
      <span style={{ color: deal.status === 'BO_COC' ? '#cf1322' : '#595959', fontSize: 13 }}>
        <CloseCircleFilled /> {DEAL_STAGE_LABEL[deal.stage]}
      </span>
    )
  }
  const closed = deal.status === 'DA_CHOT'
  const needPay = deal.ctvTotal > 0 || !closed
  const steps = [
    { label: 'Chốt', done: closed, hint: closed ? 'Khách đã chốt' : 'Khách chưa chốt' },
    {
      label: 'Nhận HH',
      done: !!deal.commissionReceivedAt,
      hint: deal.commissionReceivedAt
        ? `Nhận HH từ công ty ngày ${dayjs(deal.commissionReceivedAt).format('DD/MM/YYYY')}`
        : 'Chưa nhận HH từ công ty',
      date: deal.commissionReceivedAt,
    },
    ...(needPay
      ? [
          {
            label: 'Trả CTV',
            done: !!deal.payout,
            hint: deal.payout
              ? `Đã chuyển ${formatVND(deal.ctvTotal)} cho CTV ngày ${dayjs(deal.payout.paidAt).format('DD/MM/YYYY')}`
              : 'Chưa chuyển tiền cho CTV',
            date: deal.payout?.paidAt ?? null,
          },
        ]
      : []),
  ]
  return (
    <div className="stage-steps">
      {steps.map((s, i) => (
        <Tooltip key={s.label} title={s.hint}>
          <span className={`stage-step ${s.done ? 'done' : ''}`}>
            {i > 0 && <span className="stage-line" />}
            {s.done ? <CheckCircleFilled /> : <span className="stage-dot" />}
            <span>
              {s.label}
              {'date' in s && s.date && <span className="stage-date"> {fmt(s.date)}</span>}
            </span>
          </span>
        </Tooltip>
      ))}
    </div>
  )
}

/**
 * Phòng hiển thị đúng như mẫu form CTV gửi (Mã phòng, Địa chỉ, Giá, SĐT khách, Thời gian xem, CTV),
 * để nhìn là nhận ra ngay tin nhắn nào.
 */
export function RoomForm({ deal, onOpen }: { deal: DealDto; onOpen?: () => void }) {
  const phones = [deal.customerPhone, deal.customerPhonesExtra].filter(Boolean).join(', ')
  const customer = [phones, deal.customerName].filter(Boolean).join(' / ')
  const time = [deal.viewTimeText, `ngày ${dayjs(deal.viewDate).format('DD/MM/YYYY')}`].filter(Boolean).join(' · ')
  const lines: Array<[string, React.ReactNode]> = [
    ['Địa chỉ', <b key="a">{deal.address}{deal.area && !deal.address.includes(deal.area) ? ` - ${deal.area}` : ''}</b>],
    ['Giá', <span key="p" className="money">{formatVND(deal.price)}{deal.priceText ? ` (${deal.priceText})` : ''}</span>],
    ['Sdt khách', customer || '—'],
    ['Thời gian xem', time],
    ['CTV', <b key="c">{deal.ctvName}</b>],
  ]
  return (
    <div className="room-form" onClick={onOpen} style={onOpen ? { cursor: 'pointer' } : undefined}>
      {deal.roomCode && <div className="room-form-code">🏆 MÃ PHÒNG: {deal.roomCode}</div>}
      {lines.map(([label, value]) => (
        <div key={label} className="room-form-line">
          <span className="room-form-icon">☘️</span>
          <span className="room-form-label">{label}:</span> {value}
        </div>
      ))}
      {deal.note && <div className="room-form-note">📝 {deal.note}</div>}
      {deal.internalNote && <div className="room-form-note is-internal">🔒 {deal.internalNote}</div>}
    </div>
  )
}
