import { CrownFilled, FileExcelOutlined, PlusOutlined, RightOutlined } from '@ant-design/icons'
import { Alert, Button, Card, Empty, List, Skeleton, Table, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useNavigate } from 'react-router'
import { formatVND, type CtvReportRow } from '@ccmn/shared'
import { useDashboard } from '../../api/business'
import { downloadFile } from '../../api/client'
import { useMonthParam } from '../../components/MonthPicker'
import { MonthSwitcher } from '../../components/MonthSwitcher'
import { HeaderPortal } from '../../layouts/HeaderSlot'
import { errorMessage } from '../../utils/form'
import { useIsMobile } from '../../utils/responsive'

const money = (v: number) => (
  <span className="money">{v ? formatVND(v) : <span style={{ color: '#595959' }}>0</span>}</span>
)

/** Màu số của ô: thường, xanh (tiền đã có / lãi), cảnh báo (chưa nhận / còn nợ) */
type Tone = 'plain' | 'good' | 'warn'

/**
 * Tổng quan tháng: 12 ô số liệu (phòng chốt, tiền công ty, tiền CTV, lãi),
 * việc cần làm và bảng theo CTV.
 */
export function DashboardPage() {
  const [month, setMonth] = useMonthParam()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const { data, isPending, error } = useDashboard(month)

  /** Xuất file tổng hợp tháng */
  const exportSummary = () => downloadFile('/reports/export/summary', { month })

  const t = data?.totals
  // API cũ chưa có grossReceived thì coi như 0, tránh hiện NaN
  const grossReceived = t?.grossReceived ?? 0
  const phong = `/admin/phong?thang=${month}`
  // Số của tháng: 3 hàng x 4 ô (công ty, CTV, lãi). Ô có đường dẫn thì bấm để xem chi tiết
  const tiles: Array<{ title: string; value: string; tone: Tone; to?: string }> = t
    ? [
        { title: 'Đã chốt', value: String(t.closed), tone: 'plain', to: phong },
        { title: 'Tổng HH nhận về', value: formatVND(t.grossCommission), tone: 'plain' },
        { title: 'Đã nhận từ công ty', value: formatVND(grossReceived), tone: 'good' },
        {
          title: 'Chưa nhận từ công ty',
          value: formatVND(t.grossCommission - grossReceived),
          tone: 'warn',
          to: `${phong}&tien-do=CHO_NHAN_HH`,
        },
        { title: 'HH phải trả CTV', value: formatVND(t.ctvCommission), tone: 'plain' },
        { title: 'Thưởng phải trả CTV', value: formatVND(t.bonus), tone: 'plain' },
        { title: 'Đã trả CTV', value: formatVND(t.paid), tone: 'good' },
        { title: 'Còn nợ CTV', value: formatVND(t.owed), tone: 'warn', to: '/admin/thanh-toan' },
        { title: 'Tổng phải trả CTV', value: formatVND(t.ctvTotal), tone: 'plain' },
        { title: 'Lãi của tôi', value: formatVND(t.profit), tone: 'good' },
        { title: 'Lãi đã nhận', value: formatVND(t.profitReceived), tone: 'good' },
        { title: 'Lãi chưa nhận', value: formatVND(t.profitPending), tone: 'warn' },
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
    { title: 'Chốt', dataIndex: 'closed', align: 'right', width: 60 },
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
    { title: 'HH nhận về', dataIndex: 'grossCommission', align: 'right', render: money },
    { title: 'HH CTV', dataIndex: 'ctvCommission', align: 'right', render: money },
    { title: 'Thưởng', dataIndex: 'bonus', align: 'right', render: money },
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
        <b className="money" style={{ color: '#237804' }}>
          {formatVND(v)}
        </b>
      ),
    },
  ]

  const todo = data?.todo
  const todoItems = todo
    ? [
        todo.owedAllTime > 0 && {
          key: 'owed',
          text: `Còn nợ ${todo.owedCtvCount} CTV tổng ${formatVND(todo.owedAllTime)} đ (mọi tháng)`,
          to: '/admin/thanh-toan',
          type: 'warning' as const,
        },
        todo.overdueReceivableCount > 0 && {
          key: 'overdue',
          text: `${todo.overdueReceivableCount} phòng đã chốt quá 7 ngày chưa nhận HH từ công ty`,
          to: '/admin/phong?tien-do=CHO_NHAN_HH&thang=' + month,
          type: 'warning' as const,
          detail: todo.overdueReceivable,
        },
        todo.missingRateCount > 0 && {
          key: 'rate',
          text: `${todo.missingRateCount} phòng đã chốt chưa nhập % hoa hồng`,
          to: '/admin/phong?thang=' + month,
          type: 'error' as const,
        },
      ].filter(Boolean)
    : []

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
              icon={<FileExcelOutlined />}
              aria-label="Xuất tổng hợp"
              onClick={exportSummary}
            />
          ) : (
            <>
              <span style={{ flex: 1 }} />
              <Button icon={<FileExcelOutlined />} onClick={exportSummary}>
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
              {tiles.map((s) => (
                <div
                  key={s.title}
                  className={`sum-tile tone-${s.tone}${s.to ? ' link' : ''}${s.value === '0' ? ' zero' : ''}`}
                  onClick={s.to ? () => navigate(s.to!) : undefined}
                >
                  <span className="sum-tile-label">{s.title}</span>
                  <span className="sum-tile-value money">{s.value}</span>
                </div>
              ))}
            </div>

            {todoItems.length > 0 && (
              <Card size="small" title="Việc cần làm" style={{ marginBottom: 16 }}>
                <List
                  size="small"
                  dataSource={todoItems as Exclude<(typeof todoItems)[number], false>[]}
                  renderItem={(item) => (
                    <List.Item
                      onClick={isMobile ? () => navigate(item.to) : undefined}
                      style={isMobile ? { cursor: 'pointer' } : undefined}
                      actions={
                        isMobile
                          ? undefined
                          : [
                              <Button key="go" type="link" size="small" onClick={() => navigate(item.to)}>
                                Xem <RightOutlined />
                              </Button>,
                            ]
                      }
                      extra={isMobile ? <RightOutlined style={{ color: '#595959' }} /> : undefined}
                    >
                      <div style={{ flex: 1 }}>
                        <Typography.Text type={item.type === 'error' ? 'danger' : 'warning'}>● </Typography.Text>
                        {item.text}
                        {'detail' in item && item.detail && item.detail.length > 0 && (
                          <div style={{ fontSize: 12, color: '#595959', marginTop: 2 }}>
                            {item.detail
                              .slice(0, 5)
                              .map((d) => `${dayjs(d.viewDate).format('DD/MM')} ${d.ctvName} - ${d.address}`)
                              .join(' · ')}
                            {item.detail.length > 5 && ' …'}
                          </div>
                        )}
                      </div>
                    </List.Item>
                  )}
                />
              </Card>
            )}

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
                          <b>
                            {r.ctvName} {r.isOwner && <CrownFilled style={{ color: '#d4a017' }} />}
                            {!r.active && <Typography.Text type="secondary"> (nghỉ)</Typography.Text>}
                          </b>
                          <b className="money" style={{ color: '#237804' }}>
                            Lãi {formatVND(r.profit)}
                          </b>
                        </div>
                        <div className="m-sub">
                          {r.totalDeals} phòng · {r.closed} chốt
                          {r.closed + r.rejected + r.depositLost > 0 && ` (${Math.round(r.closeRate * 100)}%)`}
                          {r.depositLost > 0 && ` · ${r.depositLost} bỏ cọc`}
                        </div>
                        <div className="m-money">
                          <span>
                            Nhận về <b className="money">{formatVND(r.grossCommission)}</b>
                          </span>
                          <span>
                            Trả CTV <b className="money">{formatVND(r.ctvCommission + r.bonus)}</b>
                          </span>
                          {r.owed > 0 && (
                            <span style={{ color: '#d46b08' }}>
                              Còn nợ <b className="money">{formatVND(r.owed)}</b>
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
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
                    data.rows.length > 1 ? (
                      <Table.Summary fixed>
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
                          {[t!.grossCommission, t!.ctvCommission, t!.bonus, t!.paid, t!.owed, t!.profit].map((v, i) => (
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
