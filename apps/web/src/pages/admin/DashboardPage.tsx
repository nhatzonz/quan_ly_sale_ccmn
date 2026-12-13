import { CrownFilled, GiftOutlined, PlusOutlined } from '@ant-design/icons'
import { Alert, Button, Card, Empty, Skeleton, Table, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useNavigate } from 'react-router'
import { formatVND, type CtvReportRow } from '@ccmn/shared'
import { useDashboard } from '../../api/business'
import { downloadFile } from '../../api/client'
import { ExcelIcon } from '../../components/ExcelIcon'
import { useMonthParam } from '../../components/MonthPicker'
import { MonthSwitcher } from '../../components/MonthSwitcher'
import { SumCard, type SumGroup } from '../../components/SumCard'
import { HeaderPortal } from '../../layouts/HeaderSlot'
import { errorMessage } from '../../utils/form'
import { useIsMobile } from '../../utils/responsive'

const money = (v: number) => (
  <span className="money">{v ? formatVND(v) : <span style={{ color: '#595959' }}>0</span>}</span>
)

/** 6 số cần xem của một CTV trên điện thoại */
const ctvCells = (r: CtvReportRow) => [
  { title: 'Đã chốt', value: `${r.closed} phòng`, tone: 'plain', zero: r.closed === 0 },
  ...[
    { title: 'Tổng nhận về', amount: r.grossCommission, tone: 'plain' },
    { title: 'HH CTV', amount: r.ctvCommission, tone: 'plain' },
    { title: 'Thưởng CTV', amount: r.bonus + r.extraBonus, tone: 'plain' },
    { title: 'Đã trả CTV', amount: r.paid, tone: 'good' },
    { title: 'Còn nợ CTV', amount: r.owed, tone: 'warn' },
  ].map(({ amount, ...c }) => ({ ...c, value: formatVND(amount), zero: amount === 0 })),
]

/**
 * Ghép các phần bằng dấu +. Trong mỗi phần dùng khoảng trắng không ngắt:
 * dài quá thì xuống dòng ở dấu +, không tách chữ khỏi số.
 */
const joinParts = (parts: Array<string | false>) =>
  parts
    .filter((v) => v !== false)
    .map((v) => v.replaceAll(' ', '\u00a0'))
    .join(' + ')

/**
 * Tổng quan tháng: 3 nhóm số liệu (công ty trả, trả CTV, lãi), mỗi nhóm 3 ô,
 * và số liệu từng CTV.
 */
export function DashboardPage() {
  const [month, setMonth] = useMonthParam()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const { data, isPending, error } = useDashboard(month)

  /** Xuất file tổng hợp tháng */
  const exportSummary = () => downloadFile('/reports/export/summary', { month })

  const t = data?.totals
  // Tiền công ty trả = HH các phòng + thưởng công ty
  const companyTotal = t ? t.grossCommission + t.companyBonus : 0
  const companyReceived = t ? t.grossReceived + t.companyBonusReceived : 0
  // Số của tháng: 3 nhóm, mỗi nhóm tổng = đã xong + còn lại. Bấm thẻ Công ty trả, Trả CTV để xem chi tiết
  const groups: SumGroup[] = t
    ? [
        {
          title: 'Công ty trả',
          note: t.companyBonus
            ? joinParts([
                `HH ${formatVND(t.grossCommission)}`,
                `thưởng ${formatVND(t.companyBonus)}`,
              ])
            : `${t.closed} phòng đã chốt`,
          accent: 'blue',
          to: `/admin/tong-quan/cong-ty?thang=${month}`,
          cells: [
            { title: 'Tổng nhận về', value: companyTotal, tone: 'plain' },
            { title: 'Đã nhận', value: companyReceived, tone: 'good' },
            { title: 'Chưa nhận', value: companyTotal - companyReceived, tone: 'warn' },
          ],
        },
        {
          title: 'Trả CTV',
          note:
            t.bonus || t.extraBonus
              ? joinParts([
                  `HH ${formatVND(t.ctvCommission)}`,
                  t.bonus > 0 && `thưởng ${formatVND(t.bonus)}`,
                  t.extraBonus > 0 && `thưởng ngoài ${formatVND(t.extraBonus)}`,
                ])
              : 'Hoa hồng, chưa có thưởng',
          accent: 'orange',
          to: `/admin/tong-quan/tra-ctv?thang=${month}`,
          cells: [
            { title: 'Tổng phải trả', value: t.ctvTotal, tone: 'plain' },
            { title: 'Đã trả', value: t.paid, tone: 'good' },
            { title: 'Còn nợ', value: t.owed, tone: 'warn' },
          ],
        },
        {
          title: 'Lãi của tôi',
          note: 'Nhận về − trả CTV',
          accent: 'green',
          cells: [
            { title: 'Tổng lãi', value: t.profit, tone: 'plain' },
            { title: 'Đã nhận', value: t.profitReceived, tone: 'good' },
            { title: 'Chưa nhận', value: t.profitPending, tone: 'warn' },
          ],
        },
      ]
    : []

  const columns: ColumnsType<CtvReportRow> = [
    {
      title: 'CTV',
      dataIndex: 'ctvName',
      fixed: 'left',
      render: (v: string, r) => (
        <Typography.Link onClick={() => navigate(`/admin/phong?thang=${month}&ctv=${r.ctvId}`)}>
          {v} {r.isOwner && <CrownFilled style={{ color: '#d4a017' }} />}
          {!r.active && <Typography.Text type="secondary"> (nghỉ)</Typography.Text>}
        </Typography.Link>
      ),
    },
    { title: 'Phòng', dataIndex: 'totalDeals', align: 'right', width: 70 },
    { title: 'Đã chốt', dataIndex: 'closed', align: 'right', width: 80 },
    {
      title: 'Tỷ lệ chốt',
      dataIndex: 'closeRate',
      align: 'right',
      width: 90,
      render: (v: number, r) =>
        r.closed + r.rejected + r.depositLost > 0 ? (
          `${Math.round(v * 100)}%`
        ) : (
          <span style={{ color: '#595959' }}>—</span>
        ),
    },
    {
      title: 'Bỏ cọc',
      dataIndex: 'depositLost',
      align: 'right',
      width: 70,
      render: (v: number) => (v ? <span style={{ color: '#cf1322' }}>{v}</span> : ''),
    },
    { title: 'Tổng nhận về', dataIndex: 'grossCommission', align: 'right', render: money },
    { title: 'HH CTV', dataIndex: 'ctvCommission', align: 'right', render: money },
    { title: 'Thưởng', dataIndex: 'bonus', align: 'right', render: money },
    { title: 'Thưởng ngoài', dataIndex: 'extraBonus', align: 'right', render: money },
    { title: 'Đã trả', dataIndex: 'paid', align: 'right', render: money },
    {
      title: 'Còn nợ',
      dataIndex: 'owed',
      align: 'right',
      render: (v: number) => (
        <span className="money" style={{ color: v ? '#d46b08' : '#595959', fontWeight: v ? 600 : 400 }}>
          {formatVND(v)}
        </span>
      ),
    },
    {
      title: 'Lãi',
      dataIndex: 'profit',
      align: 'right',
      render: (v: number) => (
        <b className="money" style={{ color: v < 0 ? '#cf1322' : '#237804' }}>
          {formatVND(v)}
        </b>
      ),
    },
  ]

  return (
    <>
      <HeaderPortal>
        <div className="header-tools">
          {!isMobile && <h1 className="header-title">Tổng quan</h1>}
          <MonthSwitcher value={month} onChange={setMonth} />
          {isMobile ? (
            <Button
              shape="circle"
              className="header-filter"
              icon={<ExcelIcon />}
              aria-label="Xuất tổng hợp"
              onClick={exportSummary}
            />
          ) : (
            <>
              <span style={{ flex: 1 }} />
              <Button icon={<ExcelIcon />} onClick={exportSummary}>
                Xuất tổng hợp
              </Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => navigate(`/admin/phong/them?thang=${month}`)}
              >
                Thêm phòng
              </Button>
            </>
          )}
        </div>
      </HeaderPortal>
      {isMobile && (
        <Button
          type="primary"
          shape="circle"
          className="fab"
          icon={<PlusOutlined />}
          aria-label="Thêm phòng"
          onClick={() => navigate(`/admin/phong/them?thang=${month}`)}
        />
      )}

      {error && <Alert type="error" showIcon title={errorMessage(error)} style={{ marginBottom: 16 }} />}

      {isPending ? (
        <Skeleton active />
      ) : (
        data && (
          <>
            <div className="sum-grid">
              {groups.map((g) => (
                <SumCard key={g.title} group={g} />
              ))}
            </div>

            {isMobile ? (
              <>
                <Typography.Title level={5} style={{ margin: '4px 0 8px' }}>
                  Theo CTV
                </Typography.Title>
                {data.rows.length === 0 ? (
                  <Card size="small">
                    <Empty description="Tháng này chưa có phòng" />
                  </Card>
                ) : (
                  <div className="m-list">
                    {data.rows.map((r) => (
                      <div
                        key={r.ctvId}
                        className="m-card"
                        style={{ cursor: 'pointer' }}
                        onClick={() => navigate(`/admin/phong?thang=${month}&ctv=${r.ctvId}`)}
                      >
                        <div className="m-row">
                          <span>
                            <b>
                              {r.ctvName} {r.isOwner && <CrownFilled style={{ color: '#d4a017' }} />}
                            </b>
                            {!r.active && <span className="m-sub"> (nghỉ)</span>}
                            {r.depositLost > 0 && <span className="m-sub"> · {r.depositLost} bỏ cọc</span>}
                          </span>
                          {r.totalDeals > 0 || r.extraBonus > 0 ? (
                            <span className="m-sub">
                              Lãi{' '}
                              <b className="money" style={{ color: r.profit < 0 ? '#cf1322' : '#237804' }}>
                                {formatVND(r.profit)}
                              </b>
                            </span>
                          ) : (
                            <span className="m-sub">Chưa có phòng</span>
                          )}
                        </div>
                        {(r.totalDeals > 0 || r.extraBonus > 0) && (
                          <div className="ctv-cells">
                            {ctvCells(r).map((c) => (
                              <div key={c.title} className={`sum-cell tone-${c.tone}${c.zero ? ' zero' : ''}`}>
                                <span className="sum-cell-label">{c.title}</span>
                                <span className="sum-cell-value money">{c.value}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        {r.extraBonus > 0 && (
                          <div className="m-sub">Thưởng CTV gồm {formatVND(r.extraBonus)} thưởng ngoài</div>
                        )}
                      </div>
                    ))}
                    {t!.companyBonus > 0 && (
                      <div
                        className="m-card"
                        style={{ cursor: 'pointer' }}
                        onClick={() => navigate(`/admin/tong-quan/cong-ty?thang=${month}`)}
                      >
                        <div className="m-row">
                          <b>
                            <GiftOutlined /> Thưởng công ty
                          </b>
                          <span className="m-sub">
                            Lãi{' '}
                            <b className="money" style={{ color: '#237804' }}>
                              {formatVND(t!.companyBonus)}
                            </b>
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <Card title="Theo CTV" styles={{ body: { padding: 0 } }}>
                <Table<CtvReportRow>
                  rowKey="ctvId"
                  size="small"
                  columns={columns}
                  dataSource={data.rows}
                  pagination={false}
                  scroll={{ x: 1000 }}
                  locale={{ emptyText: <Empty description="Tháng này chưa có phòng" /> }}
                  summary={() =>
                    data.rows.length > 1 || t!.companyBonus > 0 ? (
                      <Table.Summary fixed>
                        {t!.companyBonus > 0 && (
                          <Table.Summary.Row>
                            <Table.Summary.Cell index={0} colSpan={5}>
                              <Typography.Link onClick={() => navigate(`/admin/tong-quan/cong-ty?thang=${month}`)}>
                                <GiftOutlined /> Thưởng công ty
                              </Typography.Link>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={5} align="right">
                              <span className="money">{formatVND(t!.companyBonus)}</span>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={6} colSpan={5} />
                            <Table.Summary.Cell index={11} align="right">
                              <b className="money" style={{ color: '#237804' }}>
                                {formatVND(t!.companyBonus)}
                              </b>
                            </Table.Summary.Cell>
                          </Table.Summary.Row>
                        )}
                        <Table.Summary.Row style={{ fontWeight: 600, background: '#fafafa' }}>
                          <Table.Summary.Cell index={0}>Tổng</Table.Summary.Cell>
                          <Table.Summary.Cell index={1} align="right">
                            {t!.totalDeals}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={2} align="right">
                            {t!.closed}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={3} align="right">
                            {t!.closed + t!.rejected + t!.depositLost > 0 ? `${Math.round(t!.closeRate * 100)}%` : '—'}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={4} align="right">
                            {t!.depositLost || ''}
                          </Table.Summary.Cell>
                          {[companyTotal, t!.ctvCommission, t!.bonus, t!.extraBonus, t!.paid, t!.owed, t!.profit].map((v, i) => (
                            <Table.Summary.Cell key={i} index={5 + i} align="right">
                              <span className="money">{formatVND(v)}</span>
                            </Table.Summary.Cell>
                          ))}
                        </Table.Summary.Row>
                      </Table.Summary>
                    ) : null
                  }
                />
              </Card>
            )}
          </>
        )
      )}
    </>
  )
}
