import { useState } from 'react'
import { ArrowLeftOutlined, CrownFilled, GiftOutlined, PlusOutlined, RightOutlined, WalletOutlined } from '@ant-design/icons'
import { Alert, Button, Card, Empty, Skeleton, Table, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useNavigate } from 'react-router'
import { formatVND, type CtvReportRow, type ExtraBonusDto } from '@ccmn/shared'
import { useDashboard, useDeals, useExtraBonuses } from '../../api/business'
import { ExtraBonusModal } from '../../components/ExtraBonusModal'
import { useMonthParam } from '../../components/MonthPicker'
import { MonthSwitcher } from '../../components/MonthSwitcher'
import { formatPercent } from '../../components/PercentInput'
import { SumCard } from '../../components/SumCard'
import { HeaderPortal } from '../../layouts/HeaderSlot'
import { errorMessage } from '../../utils/form'
import { useIsMobile } from '../../utils/responsive'

const money = (v: number) => <span className={`money${v ? '' : ' pay-zero'}`}>{formatVND(v)}</span>
const owedMoney = (v: number) => <b className={`money ${v ? 'pay-owed' : 'pay-zero'}`}>{formatVND(v)}</b>

/** Đã trả ngày nào hay chưa trả */
const paidTag = (paidAt: string | null | undefined) =>
  paidAt ? <Tag color="green">Đã trả {dayjs(paidAt).format('DD/MM')}</Tag> : <Tag color="orange">Chưa trả</Tag>

interface CtvDealsProps {
  ctvId: number
  month: string
  onEditBonus: (b: ExtraBonusDto) => void
  onAddBonus: () => void
}

/** Các khoản phải trả một CTV trong tháng: từng phòng (HH, thưởng) và thưởng ngoài, đã trả hay chưa */
function CtvDeals({ ctvId, month, onEditBonus, onAddBonus }: CtvDealsProps) {
  const navigate = useNavigate()
  const { data, error } = useDeals({ month, ctvId, status: ['DA_CHOT'], pageSize: 500 })
  const bonuses = useExtraBonuses({ month, ctvId })
  const failed = error ?? bonuses.error
  if (failed) return <Alert type="error" showIcon title={errorMessage(failed)} />
  if (!data || !bonuses.data) return <Skeleton active paragraph={{ rows: 2 }} />
  return (
    <div className="pay-deals">
      {data.items
        .filter((d) => d.ctvTotal > 0)
        .map((d) => (
          <div key={d.id} className="pay-deal">
            <div className="pay-deal-info">
              <Typography.Link onClick={() => navigate(`/admin/phong/${d.id}?thang=${month}`)}>
                {d.roomCode ? `${d.roomCode} · ` : ''}
                {d.address}
              </Typography.Link>
              <div className="m-sub">
                Xem {dayjs(d.viewDate).format('DD/MM')} · HH{' '}
                {d.isOwnerSnapshot ? '' : `${formatPercent(Math.max(0, d.rateBps - d.deductionBps))} `}
                <span className="money">{formatVND(d.ctvCommission)}</span>
                {d.bonus > 0 && (
                  <>
                    {' '}
                    + thưởng <span className="money">{formatVND(d.bonus)}</span>
                  </>
                )}
              </div>
            </div>
            <div className="pay-deal-total">
              <b className="money">{formatVND(d.ctvTotal)}</b>
              {paidTag(d.payout?.paidAt)}
            </div>
          </div>
        ))}
      {bonuses.data.map((b) => (
        <button key={b.id} type="button" className="pay-deal pay-bonus" onClick={() => onEditBonus(b)}>
          <span className="pay-deal-info">
            <b>
              <GiftOutlined /> Thưởng ngoài <RightOutlined style={{ fontSize: 10 }} />
            </b>
            {b.note && <span className="m-sub">{b.note}</span>}
          </span>
          <span className="pay-deal-total">
            <b className="money">{formatVND(b.amount)}</b>
            {paidTag(b.paidAt)}
          </span>
        </button>
      ))}
      <Button type="link" size="small" icon={<PlusOutlined />} onClick={onAddBonus} style={{ paddingInline: 0, marginTop: 4 }}>
        Thưởng ngoài
      </Button>
    </div>
  )
}

/**
 * Báo cáo trả CTV của một tháng (/admin/tong-quan/tra-ctv), mở từ thẻ "Trả CTV" trên Tổng quan:
 * hoa hồng + thưởng phòng + thưởng ngoài = tổng phải trả, đã trả và còn nợ; theo từng CTV, bấm vào CTV để xem từng phòng.
 */
export function CtvPayReportPage() {
  const [month, setMonth] = useMonthParam()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const { data, isPending, error } = useDashboard(month)
  const t = data?.totals
  const [editing, setEditing] = useState<{ bonus: ExtraBonusDto | null; ctvId?: number } | null>(null)
  // Chỉ CTV có tiền phải trả trong tháng, còn nợ nhiều lên đầu
  const rows = (data?.rows ?? [])
    .filter((r) => r.ctvTotal > 0)
    .sort((a, b) => b.owed - a.owed || b.ctvTotal - a.ctvTotal)

  const name = (r: CtvReportRow) => (
    <b>
      {r.ctvName} {r.isOwner && <CrownFilled style={{ color: '#d4a017' }} />}
      {!r.active && <Typography.Text type="secondary"> (nghỉ)</Typography.Text>}
    </b>
  )
  const payButton = (r: CtvReportRow) =>
    r.owed > 0 && (
      <Button
        size="small"
        icon={<WalletOutlined />}
        onClick={(e) => {
          e.stopPropagation()
          navigate(`/admin/thanh-toan?ctv=${r.ctvId}`)
        }}
      >
        Trả tiền
      </Button>
    )

  const columns: ColumnsType<CtvReportRow> = [
    { title: 'CTV', key: 'name', render: (_, r) => name(r) },
    { title: 'Phòng chốt', dataIndex: 'closed', align: 'right', width: 100 },
    { title: 'Hoa hồng', dataIndex: 'ctvCommission', align: 'right', render: money },
    { title: 'Thưởng phòng', dataIndex: 'bonus', align: 'right', render: money },
    { title: 'Thưởng ngoài', dataIndex: 'extraBonus', align: 'right', render: money },
    {
      title: 'Tổng phải trả',
      dataIndex: 'ctvTotal',
      align: 'right',
      render: (v: number) => <b className="money">{formatVND(v)}</b>,
    },
    { title: 'Đã trả', dataIndex: 'paid', align: 'right', render: money },
    { title: 'Còn nợ', dataIndex: 'owed', align: 'right', render: owedMoney },
    { key: 'pay', width: 120, align: 'right', render: (_, r) => payButton(r) },
  ]

  /** Điện thoại: mỗi CTV một thẻ, đủ 5 số, bấm để mở từng phòng */
  const mobileColumns: ColumnsType<CtvReportRow> = [
    {
      key: 'card',
      render: (_, r) => (
        <div>
          <div className="m-row" style={{ alignItems: 'center', minHeight: 24 }}>
            <span>
              {name(r)} <span className="m-sub">· {r.closed} phòng chốt</span>
            </span>
            {payButton(r)}
          </div>
          <div className="pay-lines">
            <span>Hoa hồng</span>
            {money(r.ctvCommission)}
            <span>Thưởng phòng</span>
            {money(r.bonus)}
            {r.extraBonus > 0 && (
              <>
                <span>Thưởng ngoài</span>
                {money(r.extraBonus)}
              </>
            )}
            <b>Tổng phải trả</b>
            <b className="money">{formatVND(r.ctvTotal)}</b>
            <span>Đã trả</span>
            {money(r.paid)}
            <span>Còn nợ</span>
            {owedMoney(r.owed)}
          </div>
        </div>
      ),
    },
  ]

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
            <h1 className="header-title">Báo cáo trả CTV</h1>
            <MonthSwitcher value={month} onChange={setMonth} />
          </div>
        </HeaderPortal>
      )}

      {error && <Alert type="error" showIcon title={errorMessage(error)} style={{ marginBottom: 16 }} />}
      {isPending && <Skeleton active />}
      {t && (
        <>
          <div className="sum-grid">
            <SumCard
              group={{
                title: 'Trả CTV',
                note: t.ctvTotal ? `Đã trả ${Math.floor((t.paid / t.ctvTotal) * 100)}%` : '',
                accent: 'orange',
                cells: [
                  { title: 'Tổng phải trả', value: t.ctvTotal, tone: 'plain' },
                  { title: 'Đã trả', value: t.paid, tone: 'good' },
                  { title: 'Còn nợ', value: t.owed, tone: 'warn' },
                ],
              }}
            />
            <SumCard
              group={{
                title: 'Gồm những khoản',
                note: 'Cộng lại ra tổng phải trả',
                accent: 'blue',
                cells: [
                  { title: 'Hoa hồng', value: t.ctvCommission, tone: 'plain' },
                  { title: 'Thưởng phòng', value: t.bonus, tone: 'plain' },
                  { title: 'Thưởng ngoài', value: t.extraBonus, tone: 'plain' },
                ],
              }}
            />
          </div>

          <Card
            size={isMobile ? 'small' : undefined}
            title="Theo CTV"
            extra={
              <Button size="small" icon={<GiftOutlined />} onClick={() => setEditing({ bonus: null })}>
                Thêm thưởng ngoài
              </Button>
            }
            styles={{ body: { padding: 0 } }}
          >
            <Table<CtvReportRow>
              // Đổi tháng thì đóng các dòng đang mở
              key={month}
              rowKey="ctvId"
              size="small"
              columns={isMobile ? mobileColumns : columns}
              showHeader={!isMobile}
              dataSource={rows}
              pagination={false}
              scroll={isMobile ? undefined : { x: 940 }}
              expandable={{
                expandRowByClick: true,
                columnWidth: isMobile ? 34 : 48,
                expandedRowRender: (r) => (
                  <CtvDeals
                    ctvId={r.ctvId}
                    month={month}
                    onEditBonus={(bonus) => setEditing({ bonus })}
                    onAddBonus={() => setEditing({ bonus: null, ctvId: r.ctvId })}
                  />
                ),
              }}
              rowClassName="pay-row"
              locale={{ emptyText: <Empty description="Tháng này chưa có tiền phải trả CTV" /> }}
            />
          </Card>
          <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: 10 }}>
            Bấm vào CTV để xem từng khoản. Tính các phòng đã chốt có ngày xem trong tháng và thưởng ngoài của tháng. “Đã
            trả” là tiền của những khoản này, kể cả khi bạn chuyển vào tháng sau.
          </Typography.Paragraph>
        </>
      )}
      {editing && (
        <ExtraBonusModal
          bonus={editing.bonus}
          ctvId={editing.ctvId}
          month={month}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}
