import { useState } from 'react'
import { ArrowLeftOutlined, GiftOutlined, RightOutlined } from '@ant-design/icons'
import { Alert, Button, Card, Empty, Segmented, Skeleton, Tag, Typography } from 'antd'
import dayjs from 'dayjs'
import { useNavigate } from 'react-router'
import { formatVND, type CompanyBonusDto } from '@ccmn/shared'
import { useCompanyBonuses, useDashboard, useDeals } from '../../api/business'
import { CompanyBonusModal } from '../../components/CompanyBonusModal'
import { useMonthParam } from '../../components/MonthPicker'
import { MonthSwitcher } from '../../components/MonthSwitcher'
import { formatPercent } from '../../components/PercentInput'
import { SumCard } from '../../components/SumCard'
import { HeaderPortal } from '../../layouts/HeaderSlot'
import { errorMessage } from '../../utils/form'
import { useIsMobile } from '../../utils/responsive'

type Filter = 'ALL' | 'WAITING' | 'RECEIVED'

/** Đã nhận ngày nào hay chưa nhận */
const receivedTag = (date: string | null) =>
  date ? <Tag color="green">Đã nhận {dayjs(date).format('DD/MM')}</Tag> : <Tag color="orange">Chưa nhận</Tag>

/**
 * Chi tiết công ty trả trong một tháng (/admin/tong-quan/cong-ty), mở từ thẻ "Công ty trả" trên Tổng quan:
 * hoa hồng từng phòng + thưởng công ty, đã nhận hay chưa.
 */
export function CompanyPayReportPage() {
  const [month, setMonth] = useMonthParam()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [filter, setFilter] = useState<Filter>('ALL')
  const [editing, setEditing] = useState<{ bonus: CompanyBonusDto | null } | null>(null)
  const dashboard = useDashboard(month)
  const deals = useDeals({ month, status: ['DA_CHOT'], pageSize: 500 })
  const bonuses = useCompanyBonuses(month)
  const error = dashboard.error ?? deals.error ?? bonuses.error
  const t = dashboard.data?.totals

  const total = t ? t.grossCommission + t.companyBonus : 0
  const received = t ? t.grossReceived + t.companyBonusReceived : 0
  const match = (date: string | null) => filter === 'ALL' || (filter === 'RECEIVED') === !!date
  const allRooms = (deals.data?.items ?? []).filter((d) => d.grossCommission > 0)
  const allBonuses = bonuses.data ?? []
  const rooms = allRooms.filter((d) => match(d.commissionReceivedAt))
  const shownBonuses = allBonuses.filter((b) => match(b.receivedAt))
  const count = (has: boolean) =>
    allRooms.filter((d) => !!d.commissionReceivedAt === has).length +
    allBonuses.filter((b) => !!b.receivedAt === has).length

  return (
    <>
      {isMobile ? (
        <div className="mobile-header-month">
          <MonthSwitcher value={month} onChange={setMonth} />
        </div>
      ) : (
        <HeaderPortal>
          <div className="header-tools">
            <Button
              type="text"
              icon={<ArrowLeftOutlined />}
              aria-label="Về Tổng quan"
              onClick={() => navigate(`/admin/tong-quan?thang=${month}`)}
            />
            <h1 className="header-title">Chi tiết công ty trả</h1>
            <MonthSwitcher value={month} onChange={setMonth} />
          </div>
        </HeaderPortal>
      )}

      {error && <Alert type="error" showIcon title={errorMessage(error)} style={{ marginBottom: 16 }} />}
      {!error && (!t || !deals.data || !bonuses.data) && <Skeleton active />}
      {t && deals.data && bonuses.data && (
        <>
          <div className="sum-grid">
            <SumCard
              group={{
                title: 'Công ty trả',
                note: total ? `Đã nhận ${Math.floor((received / total) * 100)}%` : '',
                accent: 'blue',
                cells: [
                  { title: 'Tổng nhận về', value: total, tone: 'plain' },
                  { title: 'Đã nhận', value: received, tone: 'good' },
                  { title: 'Chưa nhận', value: total - received, tone: 'warn' },
                ],
              }}
            />
            <SumCard
              group={{
                title: 'Gồm những khoản',
                note: `${t.closed} phòng đã chốt`,
                accent: 'blue',
                cells: [
                  { title: 'Hoa hồng phòng', value: t.grossCommission, tone: 'plain' },
                  { title: 'Thưởng công ty', value: t.companyBonus, tone: 'plain' },
                ],
              }}
            />
          </div>

          <Card
            size={isMobile ? 'small' : undefined}
            title="Từng khoản"
            extra={
              <Button size="small" icon={<GiftOutlined />} onClick={() => setEditing({ bonus: null })}>
                Thêm thưởng công ty
              </Button>
            }
            styles={{ body: { padding: isMobile ? '8px 12px' : '12px 24px' } }}
          >
            <Segmented<Filter>
              block={isMobile}
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'ALL', label: `Tất cả (${allRooms.length + allBonuses.length})` },
                { value: 'WAITING', label: `Chưa nhận (${count(false)})` },
                { value: 'RECEIVED', label: `Đã nhận (${count(true)})` },
              ]}
            />
            {rooms.length + shownBonuses.length === 0 && (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  filter === 'WAITING'
                    ? 'Không còn khoản nào chưa nhận'
                    : filter === 'RECEIVED'
                      ? 'Chưa nhận khoản nào'
                      : 'Tháng này chưa có tiền công ty trả'
                }
              />
            )}
            {shownBonuses.map((b) => (
              <button key={`b${b.id}`} type="button" className="pay-deal pay-bonus" onClick={() => setEditing({ bonus: b })}>
                <span className="pay-deal-info">
                  <b>
                    <GiftOutlined /> Thưởng công ty <RightOutlined style={{ fontSize: 10 }} />
                  </b>
                  {b.note && <span className="m-sub">{b.note}</span>}
                </span>
                <span className="pay-deal-total">
                  <b className="money">{formatVND(b.amount)}</b>
                  {receivedTag(b.receivedAt)}
                </span>
              </button>
            ))}
            {rooms.map((d) => (
              <div key={d.id} className="pay-deal">
                <div className="pay-deal-info">
                  <Typography.Link onClick={() => navigate(`/admin/phong/${d.id}?thang=${month}`)}>
                    {d.roomCode ? `${d.roomCode} · ` : ''}
                    {d.address}
                  </Typography.Link>
                  <div className="m-sub">
                    {d.ctvName} · Xem {dayjs(d.viewDate).format('DD/MM')} · {formatPercent(d.rateBps)} của{' '}
                    <span className="money">{formatVND(d.price)}</span>
                  </div>
                </div>
                <div className="pay-deal-total">
                  <b className="money">{formatVND(d.grossCommission)}</b>
                  {receivedTag(d.commissionReceivedAt)}
                </div>
              </div>
            ))}
          </Card>
          <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: 10 }}>
            Tính các phòng đã chốt có ngày xem trong tháng và thưởng công ty của tháng, kể cả khi bạn nhận tiền vào tháng sau.
          </Typography.Paragraph>
        </>
      )}
      {editing && <CompanyBonusModal bonus={editing.bonus} month={month} onClose={() => setEditing(null)} />}
    </>
  )
}
