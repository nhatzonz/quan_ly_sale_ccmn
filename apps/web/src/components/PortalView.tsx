import { useState } from 'react'
import { CheckCircleFilled, SearchOutlined } from '@ant-design/icons'
import { Button, Card, Empty, Input, List, Skeleton, Tag, Typography } from 'antd'
import dayjs from 'dayjs'
import { formatMonthVN, formatVND, type PortalDealDto, type PortalOverviewDto } from '@ccmn/shared'
import { formatPercent } from './PercentInput'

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
  CHO_TIEN: { label: 'Chờ nhận tiền', color: 'orange' },
  DA_NHAN: { label: 'Đã nhận tiền', color: 'green' },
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

/** Một phòng: hiện như mẫu form phòng CTV gửi, chỉ có trường server trả về (được admin cho xem) */
function DealCard({ deal }: { deal: PortalDealDto }) {
  const stage = ctvStage(deal)
  const lost = deal.status === 'BO_COC' || deal.status === 'KHONG_CHOT'
  const customer = [deal.customerPhone, deal.customerName].filter(Boolean).join(' / ')
  const lines: Array<[string, React.ReactNode]> = []
  if (deal.address !== undefined)
    lines.push([
      'Địa chỉ',
      <b key="a">
        {deal.address}
        {deal.area && !deal.address.includes(deal.area) ? ` - ${deal.area}` : ''}
      </b>,
    ])
  if (deal.price !== undefined) lines.push(['Giá', <span key="p" className="money">{formatVND(deal.price)}</span>])
  if (customer) lines.push(['Sdt khách', customer])
  if (deal.viewDate) lines.push(['Thời gian xem', `ngày ${fmtDate(deal.viewDate)}`])

  const hasMoney = deal.status === 'DA_CHOT' && deal.ctvTotal !== undefined
  const parts = [
    deal.ctvCommission !== undefined && {
      label: deal.ctvRateBps !== undefined ? `HH ${formatPercent(deal.ctvRateBps)}` : 'HH',
      value: deal.ctvCommission,
    },
    deal.bonus !== undefined && deal.bonus > 0 && { label: 'Thưởng', value: deal.bonus },
  ].filter(Boolean) as Array<{ label: string; value: number }>

  return (
    <div className={`portal-card${lost ? ' is-lost' : ''}`}>
      <div className="portal-card-head">
        <Tag color={CTV_STAGE[stage].color} style={{ marginInlineEnd: 0 }}>
          {CTV_STAGE[stage].label}
        </Tag>
        {deal.paidAt && (
          <span className="portal-paid">
            <CheckCircleFilled /> Nhận ngày {dayjs(deal.paidAt).format('DD/MM')}
          </span>
        )}
      </div>
      <div className="room-form">
        {deal.roomCode && <div className="room-form-code">🏆 MÃ PHÒNG: {deal.roomCode}</div>}
        {lines.map(([label, value]) => (
          <div key={label} className="room-form-line">
            <span className="room-form-icon">☘️</span>
            <span className="room-form-label">{label}:</span> {value}
          </div>
        ))}
        {deal.note && <div className="room-form-note">📝 {deal.note}</div>}
      </div>
      {hasMoney && (
        <div className="portal-money">
          <span className="portal-money-parts">
            {parts.length > 1 && parts.map((p) => `${p.label} ${formatVND(p.value)}`).join(' + ')}
            {parts.length === 1 && parts[0].label.replace(/^HH/, 'Hoa hồng')}
          </span>
          <b className="money" style={{ color: stage === 'CHO_TIEN' ? '#d46b08' : '#237804' }}>
            {formatVND(deal.ctvTotal!)} đ
          </b>
        </div>
      )}
    </div>
  )
}

/**
 * Nội dung CTV được xem: tiền còn được nhận, tóm tắt tháng, danh sách phòng, lịch sử nhận tiền.
 * Dùng chung cho trang của CTV và nút "Xem như CTV" của admin, để admin thấy đúng như CTV.
 */
export function PortalView({ data, loading }: Props) {
  const [filter, setFilter] = useState<CtvStage | 'ALL'>('ALL')
  const [search, setSearch] = useState('')
  if (!data) return loading ? <Skeleton active /> : <Empty />
  const { summary } = data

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

  const breakdown =
    summary.ctvCommission !== undefined && summary.bonus
      ? `HH ${formatVND(summary.ctvCommission)} + thưởng ${formatVND(summary.bonus)}`
      : undefined
  const tiles = (
    summary.dealCount === 0
      ? []
      : [
          summary.ctvTotal !== undefined && { title: 'Tiền tháng này', value: summary.ctvTotal, strong: true },
          summary.paid !== undefined && { title: 'Đã nhận', value: summary.paid },
          summary.unpaid !== undefined && { title: 'Chưa nhận', value: summary.unpaid, warn: summary.unpaid > 0 },
        ]
  ).filter(Boolean) as Array<{ title: string; value: number; strong?: boolean; warn?: boolean }>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {summary.unpaidAllTime !== undefined && (
        <div className={`portal-hero${summary.unpaidAllTime > 0 ? ' is-owed' : ''}`}>
          {summary.unpaidAllTime > 0 ? (
            <>
              <div className="portal-hero-label">Bạn còn được nhận</div>
              <div className="portal-hero-value money">{formatVND(summary.unpaidAllTime)} đ</div>
              <div className="portal-hero-sub">Cộng tất cả các tháng, các phòng đã chốt chưa chuyển tiền</div>
            </>
          ) : (
            <>
              <div className="portal-hero-value">
                <CheckCircleFilled /> Đã nhận đủ tiền
              </div>
              <div className="portal-hero-sub">Không còn phòng nào chờ chuyển tiền</div>
            </>
          )}
        </div>
      )}

      <Card size="small">
        <div style={{ fontSize: 15, marginBottom: tiles.length ? 10 : 0 }}>
          <Typography.Text type="secondary">{formatMonthVN(data.month)}: </Typography.Text>
          <b>{summary.dealCount}</b> phòng · <b style={{ color: '#237804' }}>{summary.closedCount}</b> đã chốt
          {summary.depositLostCount > 0 && (
            <>
              {' '}
              · <b style={{ color: '#cf1322' }}>{summary.depositLostCount}</b> bỏ cọc
            </>
          )}
        </div>
        {tiles.length > 0 && (
          <div className="portal-tiles">
            {tiles.map((t) => (
              <div key={t.title} className={t.strong ? 'portal-tile is-strong' : 'portal-tile'}>
                <div className="portal-tile-label">{t.title}</div>
                <div
                  className="money portal-tile-value"
                  style={{ color: t.strong ? '#237804' : t.warn ? '#d46b08' : undefined }}
                >
                  {formatVND(t.value)}
                </div>
              </div>
            ))}
          </div>
        )}
        {tiles.length > 0 && breakdown && (
          <div style={{ fontSize: 12, color: '#595959', marginTop: 6 }}>Tiền tháng này gồm {breakdown}</div>
        )}
      </Card>

      {data.deals.length > 0 && (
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
        <div className="portal-grid">
          {shown.map((d) => (
            <DealCard key={d.id} deal={d} />
          ))}
        </div>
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
                    description={`${p.dealCount} phòng${p.note ? ` · ${p.note}` : ''}`}
                  />
                </List.Item>
              )}
            />
          )}
        </Card>
      )}
    </div>
  )
}
