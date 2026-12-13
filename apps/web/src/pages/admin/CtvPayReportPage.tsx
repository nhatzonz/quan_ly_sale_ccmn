import { ArrowLeftOutlined, CrownFilled, WalletOutlined } from '@ant-design/icons'
import { Alert, Button, Card, Empty, Skeleton, Table, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useNavigate } from 'react-router'
import { formatVND, type CtvReportRow } from '@ccmn/shared'
import { useDashboard, useDeals } from '../../api/business'
import { useMonthParam } from '../../components/MonthPicker'
import { MonthSwitcher } from '../../components/MonthSwitcher'
import { formatPercent } from '../../components/PercentInput'
import { SumCard } from '../../components/SumCard'
import { HeaderPortal } from '../../layouts/HeaderSlot'
import { errorMessage } from '../../utils/form'
import { useIsMobile } from '../../utils/responsive'

const money = (v: number) => <span className={`money${v ? '' : ' pay-zero'}`}>{formatVND(v)}</span>
const owedMoney = (v: number) => <b className={`money ${v ? 'pay-owed' : 'pay-zero'}`}>{formatVND(v)}</b>

/** Các phòng phải trả tiền của một CTV trong tháng: HH, thưởng, đã trả hay chưa */
function CtvDeals({ ctvId, month }: { ctvId: number; month: string }) {
  const navigate = useNavigate()
  const { data, isPending, error } = useDeals({ month, ctvId, status: ['DA_CHOT'], pageSize: 500 })
  if (error) return <Alert type="error" showIcon title={errorMessage(error)} />
  if (isPending) return <Skeleton active paragraph={{ rows: 2 }} />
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
              {d.payout ? (
                <Tag color="green">Đã trả {dayjs(d.payout.paidAt).format('DD/MM')}</Tag>
              ) : (
                <Tag color="orange">Chưa trả</Tag>
              )}
            </div>
          </div>
        ))}
    </div>
  )
}

/**
 * Báo cáo trả CTV của một tháng (/admin/tong-quan/tra-ctv), mở từ thẻ "Trả CTV" trên Tổng quan:
 * hoa hồng + thưởng = tổng phải trả, đã trả và còn nợ; theo từng CTV, bấm vào CTV để xem từng phòng.
 */
export function CtvPayReportPage() {
  const [month, setMonth] = useMonthParam()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const { data, isPending, error } = useDashboard(month)
  const t = data?.totals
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
    { title: 'Thưởng', dataIndex: 'bonus', align: 'right', render: money },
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
            <span>Thưởng</span>
            {money(r.bonus)}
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
                title: 'Phải trả CTV',
                note: 'Hoa hồng + thưởng',
                accent: 'orange',
                cells: [
                  { title: 'Hoa hồng', value: t.ctvCommission, tone: 'plain' },
                  { title: 'Thưởng', value: t.bonus, tone: 'plain' },
                  { title: 'Tổng phải trả', value: t.ctvTotal, tone: 'plain' },
                ],
              }}
            />
            <SumCard
              group={{
                title: 'Đã chuyển cho CTV',
                note: t.ctvTotal ? `Đã trả ${Math.floor((t.paid / t.ctvTotal) * 100)}%` : '',
                accent: 'green',
                cells: [
                  { title: 'Đã trả', value: t.paid, tone: 'good' },
                  { title: 'Còn nợ', value: t.owed, tone: 'warn' },
                ],
              }}
            />
          </div>

          <Card
            size={isMobile ? 'small' : undefined}
            title="Theo CTV"
            extra={<span className="m-sub">Bấm vào CTV để xem từng phòng</span>}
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
              scroll={isMobile ? undefined : { x: 820 }}
              expandable={{
                expandRowByClick: true,
                columnWidth: isMobile ? 34 : 48,
                expandedRowRender: (r) => <CtvDeals ctvId={r.ctvId} month={month} />,
              }}
              rowClassName="pay-row"
              locale={{ emptyText: <Empty description="Tháng này chưa có tiền phải trả CTV" /> }}
            />
          </Card>
          <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: 10 }}>
            Tính các phòng đã chốt có ngày xem trong tháng. “Đã trả” là tiền của những phòng này, kể cả khi bạn chuyển vào
            tháng sau.
          </Typography.Paragraph>
        </>
      )}
    </>
  )
}
