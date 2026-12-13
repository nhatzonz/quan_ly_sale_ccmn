import { useState } from 'react'
import { ArrowDownOutlined, ArrowUpOutlined, GiftOutlined, RightOutlined } from '@ant-design/icons'
import { Alert, Card, Empty, Segmented, Skeleton, Typography } from 'antd'
import dayjs from 'dayjs'
import { useNavigate } from 'react-router'
import { formatMonthVN, formatVND, type MoneyHistoryItem } from '@ccmn/shared'
import { useMoneyHistory } from '../../api/business'
import { CompanyBonusModal } from '../../components/CompanyBonusModal'
import { useMonthParam } from '../../components/MonthPicker'
import { MonthSwitcher } from '../../components/MonthSwitcher'
import { SumCard } from '../../components/SumCard'
import { HeaderPortal } from '../../layouts/HeaderSlot'
import { errorMessage } from '../../utils/form'
import { countLabel } from '../../utils/money'
import { useIsMobile } from '../../utils/responsive'

type Filter = 'ALL' | 'IN' | 'PAID'

const WEEKDAYS = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']

const roomName = (d: MoneyHistoryItem['deals'][number]) => `${d.roomCode ? `${d.roomCode} · ` : ''}${d.address}`

/** Một khoản tiền. Nhận tiền: bấm mở phòng hoặc khoản thưởng công ty. Trả CTV: bấm xem các phòng và thưởng ngoài trong lần trả */
function MoneyRow({ item, onOpenBonus }: { item: MoneyHistoryItem; onOpenBonus: () => void }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const companyBonus = item.type === 'COMPANY_BONUS'
  const received = item.type !== 'PAID'
  const onClick = () => {
    if (companyBonus) onOpenBonus()
    else if (received) navigate(`/admin/phong/${item.id}`)
    else setOpen(!open)
  }
  return (
    <div className={`money-item ${received ? 'money-in' : 'money-out'}`}>
      <button
        type="button"
        className="money-row"
        aria-expanded={received ? undefined : open}
        onClick={onClick}
      >
        <span className="money-row-icon">{received ? <ArrowDownOutlined /> : <ArrowUpOutlined />}</span>
        <span className="money-row-main">
          <b>{companyBonus ? 'Công ty thưởng' : received ? 'Nhận từ công ty' : `Trả ${item.ctvName}`}</b>
          <span className="m-sub">
            {companyBonus
              ? `${formatMonthVN(item.bonuses[0].month)}${item.note ? ` · ${item.note}` : ''}`
              : received
                ? `${item.ctvName} · ${roomName(item.deals[0])}`
                : `${countLabel(item.deals.length, item.bonuses.length)}${item.note ? ` · ${item.note}` : ''}`}
          </span>
        </span>
        <b className="money money-row-amount">
          {received ? '+' : '−'}
          {formatVND(item.amount)}
        </b>
        <RightOutlined className={`money-row-arrow${open ? ' is-open' : ''}`} />
      </button>
      {open && (
        <div className="money-rooms">
          {item.deals.map((d) => (
            <div key={d.id} className="pay-deal">
              <div className="pay-deal-info">
                <Typography.Link onClick={() => navigate(`/admin/phong/${d.id}`)}>{roomName(d)}</Typography.Link>
              </div>
              <span className="money">{formatVND(d.amount)}</span>
            </div>
          ))}
          {item.bonuses.map((b) => (
            <div key={`b${b.id}`} className="pay-deal">
              <div className="pay-deal-info">
                <GiftOutlined /> Thưởng ngoài {formatMonthVN(b.month).toLowerCase()}
                {b.note && <div className="m-sub">{b.note}</div>}
              </div>
              <span className="money">{formatVND(b.amount)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** Lịch sử tiền (/admin/lich-su): ngày nào nhận tiền của phòng nào, ngày nào trả CTV nào */
export function MoneyHistoryPage() {
  const [month, setMonth] = useMonthParam()
  const [filter, setFilter] = useState<Filter>('ALL')
  const [bonusItem, setBonusItem] = useState<MoneyHistoryItem | null>(null)
  const isMobile = useIsMobile()
  const { data, isPending, error } = useMoneyHistory(month)

  // Dữ liệu đã xếp mới nhất lên đầu nên gom theo ngày vẫn giữ đúng thứ tự
  const days = new Map<string, MoneyHistoryItem[]>()
  for (const it of data?.items ?? []) {
    if (filter !== 'ALL' && (filter === 'PAID') !== (it.type === 'PAID')) continue
    days.set(it.date, [...(days.get(it.date) ?? []), it])
  }

  return (
    <>
      {isMobile ? (
        <div className="mobile-header-month">
          <MonthSwitcher value={month} onChange={setMonth} />
        </div>
      ) : (
        <HeaderPortal>
          <div className="header-tools">
            <h1 className="header-title">Lịch sử tiền</h1>
            <MonthSwitcher value={month} onChange={setMonth} />
          </div>
        </HeaderPortal>
      )}

      {error && <Alert type="error" showIcon title={errorMessage(error)} style={{ marginBottom: 16 }} />}
      {isPending && <Skeleton active />}
      {data && (
        <>
          <div className="sum-grid">
            <SumCard
              group={{
                title: 'Tiền trong tháng',
                note: 'Theo ngày nhận, ngày trả',
                accent: 'green',
                cells: [
                  { title: 'Đã nhận', value: data.received, tone: 'good' },
                  { title: 'Đã trả CTV', value: data.paid, tone: 'warn' },
                  { title: 'Nhận trừ trả', value: data.received - data.paid, tone: 'plain' },
                ],
              }}
            />
          </div>
          <Card styles={{ body: { padding: 0 } }}>
            <div style={{ padding: isMobile ? '8px 12px' : 12 }}>
              <Segmented<Filter>
                block={isMobile}
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'ALL', label: 'Tất cả' },
                  { value: 'IN', label: 'Nhận tiền' },
                  { value: 'PAID', label: 'Trả CTV' },
                ]}
              />
            </div>
            {days.size === 0 && (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  filter === 'IN'
                    ? 'Tháng này chưa nhận khoản nào'
                    : filter === 'PAID'
                      ? 'Tháng này chưa trả CTV lần nào'
                      : 'Tháng này chưa nhận hay trả khoản nào'
                }
                style={{ padding: 16 }}
              />
            )}
            {[...days].map(([date, items]) => (
              <section key={date}>
                <div className="money-day">
                  <b>
                    {WEEKDAYS[dayjs(date).day()]}, {dayjs(date).format('DD/MM/YYYY')}
                  </b>
                  <span>{items.length} khoản</span>
                </div>
                {items.map((it) => (
                  <MoneyRow key={`${it.type}-${it.id}`} item={it} onOpenBonus={() => setBonusItem(it)} />
                ))}
              </section>
            ))}
          </Card>
        </>
      )}
      {bonusItem && (
        <CompanyBonusModal
          bonus={{ ...bonusItem.bonuses[0], receivedAt: bonusItem.date }}
          month={month}
          onClose={() => setBonusItem(null)}
        />
      )}
    </>
  )
}
