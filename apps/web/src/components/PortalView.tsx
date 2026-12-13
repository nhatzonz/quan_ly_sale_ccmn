import { type ReactNode, useRef, useState } from 'react'
import { GiftOutlined, SearchOutlined } from '@ant-design/icons'
import { App, Button, Card, Drawer, Empty, Input, List, Modal, Skeleton, Tag, Typography } from 'antd'
import dayjs from 'dayjs'
import {
  formatMonthVN,
  formatVND,
  normalizePhone,
  parseRoomMessage,
  type PortalDealDto,
  type PortalExtraBonusDto,
  type PortalOverviewDto,
} from '@ccmn/shared'
import { ContactButtons } from './ContactButtons'
import { formatPercent } from './PercentInput'
import { SumCard, type SumGroup } from './SumCard'
import { copyText } from '../utils/form'
import { countLabel } from '../utils/money'
import { useIsMobile } from '../utils/responsive'

interface Props {
  data: PortalOverviewDto | undefined
  loading: boolean
}

/** Định dạng ngày yyyy-MM-dd thành dd/MM/yyyy */
const fmtDate = (d: string) => dayjs(d).format('DD/MM/YYYY')

/**
 * Tiến độ nhìn từ phía CTV. Không có bước "chủ nhóm nhận HH từ công ty" vì đó là việc nội bộ.
 * DA_CHOT dùng khi admin không cho xem trạng thái nhận tiền.
 */
type CtvStage = 'CHO_CHOT' | 'CHO_TIEN' | 'DA_NHAN' | 'DA_CHOT' | 'KHONG_CHOT' | 'BO_COC'

const CTV_STAGE: Record<CtvStage, { label: string; color: string }> = {
  CHO_CHOT: { label: 'Chờ chốt', color: 'gold' },
  CHO_TIEN: { label: 'Chưa nhận', color: 'orange' },
  DA_NHAN: { label: 'Đã nhận', color: 'green' },
  DA_CHOT: { label: 'Đã chốt', color: 'blue' },
  KHONG_CHOT: { label: 'Không chốt', color: 'default' },
  BO_COC: { label: 'Bỏ cọc', color: 'red' },
}
const STAGE_ORDER: CtvStage[] = ['CHO_CHOT', 'CHO_TIEN', 'DA_CHOT', 'DA_NHAN', 'KHONG_CHOT', 'BO_COC']

/** Tiến độ của một phòng theo cách CTV hiểu */
function ctvStage(d: PortalDealDto): CtvStage {
  if (d.status !== 'DA_CHOT') return d.status
  if (d.paid === undefined) return 'DA_CHOT'
  // Phòng chốt mà CTV không có tiền (ví dụ chủ nhóm tự đem về) coi như xong
  if (d.paid || d.ctvTotal === 0) return 'DA_NHAN'
  return 'CHO_TIEN'
}

/** Tên phòng hiện cho CTV: mã phòng và địa chỉ (phần được xem) */
function dealTitle(d: PortalDealDto): string {
  const area = d.area && !d.address?.toLowerCase().includes(d.area.toLowerCase()) ? ` - ${d.area}` : ''
  return [d.roomCode, d.address && `${d.address}${area}`].filter(Boolean).join(' · ') || `Phòng #${d.id}`
}

/** Cách cộng tiền một phòng, ví dụ "HH 1.000.000 + thưởng 100.000" */
function moneyParts(d: PortalDealDto): string {
  return [
    d.ctvCommission !== undefined &&
      `HH${d.ctvRateBps !== undefined ? ` ${formatPercent(d.ctvRateBps)}` : ''} ${formatVND(d.ctvCommission)}`,
    !!d.bonus && `thưởng ${formatVND(d.bonus)}`,
  ]
    .filter(Boolean)
    .join(' + ')
}

/** Một phòng trên một dòng gọn, bấm để xem chi tiết. Chỉ có trường server trả về (được admin cho xem) */
function DealRow({ deal, onOpen }: { deal: PortalDealDto; onOpen: () => void }) {
  const stage = ctvStage(deal)
  const lost = deal.status === 'BO_COC' || deal.status === 'KHONG_CHOT'
  const info = [
    deal.viewDate && `Xem ${dayjs(deal.viewDate).format('DD/MM')}`,
    deal.price !== undefined && `Giá ${formatVND(deal.price)}`,
    deal.customerName,
    deal.customerPhone,
  ].filter(Boolean)

  return (
    <button type="button" className={`portal-row${lost ? ' is-lost' : ''}`} onClick={onOpen}>
      <span className="portal-row-main">
        <b>{dealTitle(deal)}</b>
        <span className="m-sub">{info.join(' · ')}</span>
        {/* Ghi rõ cách cộng khi có thưởng */}
        {deal.status === 'DA_CHOT' && !!deal.bonus && <span className="m-sub">{moneyParts(deal)}</span>}
        {deal.note && <span className="portal-row-note">Ghi chú: {deal.note}</span>}
      </span>
      <span className="portal-row-side">
        {deal.status === 'DA_CHOT' && deal.ctvTotal !== undefined && (
          <b className="money" style={{ color: stage === 'CHO_TIEN' ? '#d46b08' : '#237804' }}>
            {formatVND(deal.ctvTotal)}
          </b>
        )}
        <Tag color={CTV_STAGE[stage].color} style={{ marginInlineEnd: 0 }}>
          {CTV_STAGE[stage].label}
          {deal.paidAt ? ` ${dayjs(deal.paidAt).format('DD/MM')}` : ''}
        </Tag>
      </span>
    </button>
  )
}

/** Khung chi tiết: trượt từ dưới lên trên điện thoại, hộp giữa màn hình trên máy tính */
function Sheet(props: { title: string; open: boolean; onClose: () => void; children: ReactNode }) {
  const isMobile = useIsMobile()
  return isMobile ? (
    <Drawer
      placement="bottom"
      size="auto"
      title={props.title}
      open={props.open}
      onClose={props.onClose}
      styles={{ wrapper: { maxHeight: '88dvh' }, body: { padding: '4px 16px 20px' } }}
    >
      {props.children}
    </Drawer>
  ) : (
    <Modal title={props.title} open={props.open} onCancel={props.onClose} footer={null} width={520}>
      {props.children}
    </Modal>
  )
}

/** Một dòng "nhãn: giá trị" trong chi tiết */
function Line({ label, strong, children }: { label: string; strong?: boolean; children: ReactNode }) {
  return (
    <div className={`portal-detail-line${strong ? ' is-total' : ''}`}>
      <span>{label}</span>
      <span>{children}</span>
    </div>
  )
}

/** Nút sao chép: hai ô vuông bo góc chồng nhau, chép xong đổi thành dấu tích trong 2 giây */
function CopyButton({ text }: { text: string }) {
  const { message } = App.useApp()
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const onCopy = async () => {
    if (!(await copyText(text))) {
      message.error('Không sao chép được, hãy bôi đen form để chép')
      return
    }
    message.success({ key: 'copy-form', content: 'Đã sao chép form' })
    setCopied(true)
    // Bấm lại thì tính lại 2 giây từ đầu
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 2000)
  }
  return (
    <button
      type="button"
      className={`copy-btn${copied ? ' is-done' : ''}`}
      aria-label="Sao chép form"
      title="Sao chép form"
      onClick={onCopy}
    >
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        {copied ? (
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        ) : (
          <>
            <rect x="9" y="9" width="12" height="12" rx="3" />
            <path d="M5.5 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v.5" />
          </>
        )}
      </svg>
    </button>
  )
}

/** Chi tiết một phòng: nguyên form đã gửi (kèm nút sao chép), trạng thái, hoa hồng và thưởng */
function DealDetail({ deal }: { deal: PortalDealDto }) {
  const stage = ctvStage(deal)
  // Admin không cho xem ô SĐT thì lấy số trong chính form CTV đã gửi
  const phone = normalizePhone(deal.customerPhone ?? '') ?? parseRoomMessage(deal.form ?? '').customerPhones[0]
  return (
    <div>
      {deal.form ? (
        <div className="portal-form">
          <CopyButton text={deal.form.trim()} />
          <pre>{deal.form.trim()}</pre>
        </div>
      ) : (
        // Phòng nhập tay không có form thì hiện từng thông tin
        <>
          {deal.roomCode && <Line label="Mã phòng">{deal.roomCode}</Line>}
          {deal.address && <Line label="Địa chỉ">{deal.address}</Line>}
          {deal.area && <Line label="Khu vực">{deal.area}</Line>}
          {deal.price !== undefined && (
            <Line label="Giá phòng">
              <span className="money">{formatVND(deal.price)}</span>
            </Line>
          )}
          {deal.viewDate && <Line label="Ngày xem">{fmtDate(deal.viewDate)}</Line>}
          {deal.viewTimeText && <Line label="Giờ xem ghi trong form">{deal.viewTimeText}</Line>}
          {deal.customerName && <Line label="Tên khách">{deal.customerName}</Line>}
          {deal.customerPhone && (
            <Line label="SĐT khách">
              <a href={`tel:${deal.customerPhone}`}>{deal.customerPhone}</a>
            </Line>
          )}
        </>
      )}
      {phone && (
        <div className="portal-detail-line is-contact">
          <span>Liên hệ khách</span>
          <ContactButtons phone={phone} />
        </div>
      )}
      {deal.note && <Line label="Ghi chú">{deal.note}</Line>}
      <Line label="Trạng thái">
        <Tag color={CTV_STAGE[stage].color} style={{ marginInlineEnd: 0 }}>
          {CTV_STAGE[stage].label}
          {deal.paidAt ? ` ${fmtDate(deal.paidAt)}` : ''}
        </Tag>
      </Line>
      {deal.status === 'DA_CHOT' && deal.ctvTotal !== undefined && (
        <div className="portal-detail-money">
          {deal.ctvCommission !== undefined && (
            <Line label={`Hoa hồng${deal.ctvRateBps !== undefined ? ` (${formatPercent(deal.ctvRateBps)})` : ''}`}>
              <span className="money">{formatVND(deal.ctvCommission)}</span>
            </Line>
          )}
          {!!deal.bonus && (
            <Line label="Thưởng thêm">
              <span className="money">+ {formatVND(deal.bonus)}</span>
            </Line>
          )}
          <Line label="Bạn được nhận" strong>
            <span className="money">{formatVND(deal.ctvTotal)}</span>
          </Line>
        </div>
      )}
    </div>
  )
}

/** Chi tiết tiền của tháng: chưa nhận phòng nào, đã nhận ngày nào phòng nào bao nhiêu (gồm thưởng) */
function MoneyDetail({ deals, bonuses }: { deals: PortalDealDto[]; bonuses: PortalExtraBonusDto[] }) {
  const groups = new Map<string, { deals: PortalDealDto[]; bonuses: PortalExtraBonusDto[] }>()
  // 'x' lớn hơn mọi ngày nên nhóm chưa nhận đứng đầu, sau đó tới ngày nhận mới nhất
  const groupOf = (v: { paid?: boolean; paidAt?: string | null }) => {
    const key = v.paid === undefined ? 'all' : v.paidAt ? v.paidAt : 'x'
    const group = groups.get(key) ?? { deals: [], bonuses: [] }
    groups.set(key, group)
    return group
  }
  for (const d of deals) {
    if (d.status === 'DA_CHOT' && d.ctvTotal) groupOf(d).deals.push(d)
  }
  for (const b of bonuses) groupOf(b).bonuses.push(b)
  if (groups.size === 0) return <Empty description="Chưa có khoản tiền nào trong tháng này" />
  return (
    <div>
      {[...groups.entries()]
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([key, rows]) => {
          const tone = key === 'x' ? 'is-owed' : 'is-paid'
          const label = key === 'x' ? 'Chưa nhận' : key === 'all' ? 'Các khoản' : `Nhận ${fmtDate(key)}`
          return (
            <section key={key} className={`portal-money-group ${tone}`}>
              <div className="portal-money-head">
                <b>{label}</b>
                <span className="m-sub">{countLabel(rows.deals.length, rows.bonuses.length)}</span>
                <b className="money">
                  {formatVND(
                    rows.deals.reduce((s, d) => s + (d.ctvTotal ?? 0), 0) + rows.bonuses.reduce((s, b) => s + b.amount, 0),
                  )}
                </b>
              </div>
              {rows.deals.map((d) => (
                <div key={d.id} className="portal-money-row">
                  <span>
                    {dealTitle(d)}
                    {!!d.bonus && (
                      <span className="m-sub">
                        {d.ctvCommission !== undefined && `Hoa hồng ${formatVND(d.ctvCommission)} + `}
                        <b className="portal-bonus">thưởng {formatVND(d.bonus)}</b>
                      </span>
                    )}
                  </span>
                  <span className="money">{formatVND(d.ctvTotal ?? 0)}</span>
                </div>
              ))}
              {rows.bonuses.map((b) => (
                <div key={`b${b.id}`} className="portal-money-row">
                  <span>
                    <b className="portal-bonus">
                      <GiftOutlined /> Thưởng ngoài
                    </b>
                    {b.note && <span className="m-sub">{b.note}</span>}
                  </span>
                  <span className="money">{formatVND(b.amount)}</span>
                </div>
              ))}
            </section>
          )
        })}
    </div>
  )
}

/**
 * Nội dung CTV được xem: tiền của tháng (tổng, đã nhận, chưa nhận), danh sách phòng, lịch sử nhận tiền.
 * Dùng chung cho trang của CTV và nút "Xem như CTV" của admin, để admin thấy đúng như CTV.
 */
export function PortalView({ data, loading }: Props) {
  const [filter, setFilter] = useState<CtvStage | 'ALL'>('ALL')
  const [search, setSearch] = useState('')
  const [moneyOpen, setMoneyOpen] = useState(false)
  // Giữ phòng đang xem tới khi khung đóng hẳn để nội dung không biến mất giữa chừng
  const [detail, setDetail] = useState<{ deal: PortalDealDto | null; open: boolean }>({ deal: null, open: false })
  if (!data) return loading ? <Skeleton active /> : <Empty />
  const { summary, extraBonuses = [] } = data

  const counts = new Map<CtvStage, number>()
  for (const d of data.deals) counts.set(ctvStage(d), (counts.get(ctvStage(d)) ?? 0) + 1)
  const activeFilter = filter !== 'ALL' && counts.has(filter) ? filter : 'ALL'
  const q = search.trim().toLowerCase()
  const shown = data.deals.filter(
    (d) =>
      (activeFilter === 'ALL' || ctvStage(d) === activeFilter) &&
      (!q ||
        [d.roomCode, d.address, d.area, d.customerName, d.customerPhone, d.note].some((v) =>
          v?.toLowerCase().includes(q),
        )),
  )

  const { unpaidAllTime } = summary
  const cells = [
    summary.ctvTotal !== undefined && { title: 'Tổng được nhận', value: summary.ctvTotal, tone: 'plain' },
    summary.paid !== undefined && { title: 'Đã nhận', value: summary.paid, tone: 'good' },
    summary.unpaid !== undefined && { title: 'Chưa nhận', value: summary.unpaid, tone: 'warn' },
  ].filter(Boolean) as SumGroup['cells']
  const counted = [
    `${summary.closedCount} phòng đã chốt`,
    summary.depositLostCount > 0 && `${summary.depositLostCount} bỏ cọc`,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="portal">
      {cells.length > 0 ? (
        <div className="sum-grid">
          <SumCard
            group={{ title: 'Tiền của bạn', note: counted, accent: 'green', cells, onClick: () => setMoneyOpen(true) }}
          />
          {!!(summary.bonus || summary.extraBonus) && summary.ctvCommission !== undefined && (
            <div className="portal-line">
              <span>Hoa hồng{summary.bonus ? ' + thưởng' : ''}{summary.extraBonus ? ' + thưởng ngoài' : ''}</span>
              <span className="money">
                {[summary.ctvCommission, summary.bonus, summary.extraBonus]
                  .filter((v) => !!v)
                  .map((v) => formatVND(v!))
                  .join(' + ')}
              </span>
            </div>
          )}
          {/* Chỉ hiện khi còn tiền ở tháng khác, tránh lặp lại số "Chưa nhận" của tháng */}
          {unpaidAllTime !== undefined && unpaidAllTime !== summary.unpaid && (
            <div className="portal-line">
              <span>Chưa nhận, cộng tất cả các tháng</span>
              <b className="money pay-owed">{formatVND(unpaidAllTime)}</b>
            </div>
          )}
        </div>
      ) : (
        <Typography.Text>
          {formatMonthVN(data.month)}: {counted}
        </Typography.Text>
      )}

      {extraBonuses.length > 0 && (
        <Card styles={{ body: { padding: 0 } }}>
          {extraBonuses.map((b) => (
            <div key={b.id} className="portal-row is-bonus">
              <span className="portal-row-main">
                <b>
                  <GiftOutlined /> Thưởng ngoài
                </b>
                {b.note && <span className="m-sub">{b.note}</span>}
              </span>
              <span className="portal-row-side">
                <b className="money" style={{ color: b.paid === false ? '#d46b08' : '#237804' }}>
                  {formatVND(b.amount)}
                </b>
                {b.paid !== undefined && (
                  <Tag color={b.paid ? 'green' : 'orange'} style={{ marginInlineEnd: 0 }}>
                    {b.paidAt ? `Đã nhận ${dayjs(b.paidAt).format('DD/MM')}` : 'Chưa nhận'}
                  </Tag>
                )}
              </span>
            </div>
          ))}
        </Card>
      )}

      {counts.size > 1 && (
        <div className="stage-tabs" style={{ marginBottom: 0, display: 'flex', gap: 6 }}>
          {(['ALL', ...STAGE_ORDER.filter((s) => counts.has(s))] as const).map((s) => (
            <Button
              key={s}
              shape="round"
              type={activeFilter === s ? 'primary' : 'default'}
              onClick={() => setFilter(s)}
            >
              {s === 'ALL' ? 'Tất cả' : CTV_STAGE[s].label}{' '}
              <b style={{ marginLeft: 4 }}>{s === 'ALL' ? data.deals.length : counts.get(s)}</b>
            </Button>
          ))}
        </div>
      )}
      {data.deals.length > 5 && (
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Tìm mã phòng, địa chỉ, khách..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      )}

      {data.deals.length === 0 ? (
        <Card size="small">
          <Empty description="Chưa có phòng nào trong tháng này" />
        </Card>
      ) : shown.length === 0 ? (
        <Card size="small">
          <Empty description="Không có phòng nào khớp" />
        </Card>
      ) : (
        <Card styles={{ body: { padding: 0 } }}>
          {shown.map((d) => (
            <DealRow key={d.id} deal={d} onOpen={() => setDetail({ deal: d, open: true })} />
          ))}
        </Card>
      )}

      {data.payouts && (
        <Card size="small" title="Lịch sử nhận tiền">
          {data.payouts.length === 0 ? (
            <Typography.Text type="secondary">Chưa có lần nhận tiền nào.</Typography.Text>
          ) : (
            <List
              size="small"
              dataSource={data.payouts}
              renderItem={(p) => (
                <List.Item extra={<b className="money">{formatVND(p.amount)} đ</b>}>
                  <List.Item.Meta
                    title={fmtDate(p.paidAt)}
                    description={`${countLabel(p.dealCount, p.bonusCount)}${p.note ? ` · ${p.note}` : ''}`}
                  />
                </List.Item>
              )}
            />
          )}
        </Card>
      )}

      <Sheet title={`Tiền ${formatMonthVN(data.month).toLowerCase()}`} open={moneyOpen} onClose={() => setMoneyOpen(false)}>
        <MoneyDetail deals={data.deals} bonuses={extraBonuses} />
      </Sheet>
      <Sheet title="Chi tiết phòng" open={detail.open} onClose={() => setDetail((v) => ({ ...v, open: false }))}>
        {detail.deal && <DealDetail key={detail.deal.id} deal={detail.deal} />}
      </Sheet>
    </div>
  )
}
