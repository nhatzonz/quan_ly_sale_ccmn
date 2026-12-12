import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CopyOutlined, DeleteOutlined, DownloadOutlined, QrcodeOutlined } from '@ant-design/icons'
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Input,
  List,
  QRCode,
  Row,
  Skeleton,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs, { type Dayjs } from 'dayjs'
import {
  buildVietQrPayload,
  findBankBin,
  formatMonthVN,
  formatVND,
  type DealDto,
  type OutstandingDto,
  type PayoutDto,
} from '@ccmn/shared'
import {
  useCreatePayout,
  useDeletePayout,
  useOutstanding,
  usePayoutDeals,
  usePayouts,
  useUnpaidDeals,
} from '../../api/business'
import { APP_NAME } from '../../components/Logo'
import { MonthPicker, useMonthParam } from '../../components/MonthPicker'
import { copyText, errorMessage } from '../../utils/form'
import { useIsMobile } from '../../utils/responsive'

const fmt = (d: string) => dayjs(d).format('DD/MM')

/** Tin nhắn đối soát gửi CTV: liệt kê từng phòng và tổng tiền */
function buildReconcileText(ctvName: string, deals: DealDto[], total: number, paidAt: Dayjs): string {
  const lines = deals.map((d, i) => {
    const parts = [`HH ${formatVND(d.ctvCommission)}`]
    if (d.bonus) parts.push(`thưởng ${formatVND(d.bonus)}`)
    return `${i + 1}. ${fmt(d.viewDate)} ${d.address}: ${parts.join(' + ')} = ${formatVND(d.ctvTotal)}`
  })
  return [
    `${APP_NAME} - Đối soát hoa hồng ${ctvName}`,
    `Ngày chuyển: ${paidAt.format('DD/MM/YYYY')}`,
    ...lines,
    `TỔNG: ${formatVND(total)} đ`,
  ].join('\n')
}

/** Chi tiết đợt thanh toán: các phòng trong đợt */
function PayoutDealsRow({ payoutId }: { payoutId: number }) {
  const { data, isPending } = usePayoutDeals(payoutId)
  if (isPending) return <Skeleton active paragraph={{ rows: 2 }} />
  return (
    <List
      size="small"
      dataSource={data}
      renderItem={(d) => (
        <List.Item extra={<span className="money">{formatVND(d.ctvTotal)}</span>}>
          {fmt(d.viewDate)} · {d.address}
        </List.Item>
      )}
    />
  )
}

/** Khu trả tiền cho một CTV: chọn phòng, quét QR, xác nhận */
function PayPanel({ ctv }: { ctv: OutstandingDto }) {
  const { message } = App.useApp()
  const { data: deals, isPending } = useUnpaidDeals(ctv.ctvId)
  const create = useCreatePayout()
  const [selected, setSelected] = useState<number[]>([])
  const [paidAt, setPaidAt] = useState<Dayjs>(dayjs())
  const [note, setNote] = useState('')
  const isMobile = useIsMobile()
  const [qrOpen, setQrOpen] = useState(false)

  const receivedIds = useMemo(() => (deals ?? []).filter((d) => d.commissionReceivedAt).map((d) => d.id), [deals])

  // Mặc định chỉ chọn phòng đã nhận HH từ công ty; phòng chưa nhận phải tích tay (ứng trước)
  useEffect(() => {
    setSelected(receivedIds)
  }, [receivedIds])

  const picked = useMemo(() => (deals ?? []).filter((d) => selected.includes(d.id)), [deals, selected])
  const total = picked.reduce((s, d) => s + d.ctvTotal, 0)
  const advance = picked.filter((d) => !d.commissionReceivedAt)
  const bin = findBankBin(ctv.bankName)
  const qr =
    bin && ctv.bankAccount && total > 0
      ? buildVietQrPayload({
          bin,
          accountNumber: ctv.bankAccount,
          amount: total,
          message: `${APP_NAME} HH ${ctv.ctvName}`,
        })
      : null

  /** Ghi nhận đã chuyển tiền */
  const confirm = () =>
    create.mutate(
      { ctvId: ctv.ctvId, dealIds: selected, paidAt: paidAt.format('YYYY-MM-DD'), note: note || null },
      {
        onSuccess: (p) => {
          message.success(`Đã ghi nhận trả ${formatVND(p.amount)} đ cho ${ctv.ctvName}`)
          setNote('')
        },
        onError: (e) => message.error(errorMessage(e)),
      },
    )

  const columns: ColumnsType<DealDto> = [
    { title: 'Ngày xem', dataIndex: 'viewDate', width: 80, render: fmt },
    {
      title: 'Phòng',
      dataIndex: 'address',
      render: (v: string, d) => (
        <>
          {v}
          {!d.commissionReceivedAt && (
            <Tag color="orange" style={{ marginLeft: 6 }}>
              Chưa nhận HH
            </Tag>
          )}
        </>
      ),
    },
    {
      title: 'HH',
      dataIndex: 'ctvCommission',
      align: 'right',
      render: (v: number) => <span className="money">{formatVND(v)}</span>,
    },
    {
      title: 'Thưởng',
      dataIndex: 'bonus',
      align: 'right',
      render: (v: number) => <span className="money">{v ? formatVND(v) : ''}</span>,
    },
    {
      title: 'Cộng',
      dataIndex: 'ctvTotal',
      align: 'right',
      render: (v: number) => <b className="money">{formatVND(v)}</b>,
    },
  ]

  /** Điện thoại: mỗi phòng một dòng gọn */
  const mobileColumns: ColumnsType<DealDto> = [
    {
      key: 'card',
      render: (_, d) => (
        <div>
          <div className="m-row">
            <span>{d.address}</span>
            <b className="money">{formatVND(d.ctvTotal)}</b>
          </div>
          <div className="m-sub">
            {fmt(d.viewDate)} · HH {formatVND(d.ctvCommission)}
            {d.bonus ? ` + thưởng ${formatVND(d.bonus)}` : ''}
            {!d.commissionReceivedAt && (
              <Tag color="orange" style={{ marginLeft: 6 }}>
                Chưa nhận HH
              </Tag>
            )}
          </div>
        </div>
      ),
    },
  ]

  /** Lưu ảnh QR để mở bằng app ngân hàng */
  const saveQr = () => {
    const canvas = document.querySelector<HTMLCanvasElement>('#payout-qr canvas')
    if (!canvas) return
    const a = document.createElement('a')
    a.href = canvas.toDataURL('image/png')
    a.download = `QR-${ctv.ctvName}-${formatVND(total).replace(/./g, '')}.png`
    a.click()
  }

  /** Sao chép tin đối soát gửi CTV */
  const copyReconcile = async () => {
    const ok = await copyText(buildReconcileText(ctv.ctvName, picked, total, paidAt))
    if (ok) message.success('Đã sao chép tin đối soát, dán gửi CTV qua Zalo')
    else message.error('Không sao chép được')
  }

  const qrBlock = qr ? (
    <div className="pay-qr">
      <div id="payout-qr">
        <QRCode value={qr} size={isMobile ? 200 : 168} bordered={false} style={{ margin: '0 auto' }} />
      </div>
      <div className="pay-qr-hint">
        {isMobile ? 'Lưu ảnh rồi quét từ ảnh trong app ngân hàng' : 'Quét bằng app ngân hàng, tự điền số tiền'}
      </div>
      <Button size="small" icon={<DownloadOutlined />} onClick={saveQr}>
        Lưu ảnh QR
      </Button>
    </div>
  ) : null

  return (
    <Card
      size={isMobile ? 'small' : undefined}
      title={`Trả ${ctv.ctvName}`}
      extra={
        <b className="money" style={{ fontSize: 16, color: '#237804' }}>
          {formatVND(total)} đ
        </b>
      }
      styles={{ body: { padding: isMobile ? 10 : 16 } }}
    >
      {(deals?.length ?? 0) > 0 && receivedIds.length < (deals?.length ?? 0) && (
        <Space wrap size={6} style={{ marginBottom: 8 }}>
          <Button size="small" onClick={() => setSelected(receivedIds)}>
            Đã nhận HH ({receivedIds.length})
          </Button>
          <Button size="small" onClick={() => setSelected((deals ?? []).map((d) => d.id))}>
            Tất cả ({deals?.length})
          </Button>
        </Space>
      )}
      <Table<DealDto>
        rowKey="id"
        size="small"
        columns={isMobile ? mobileColumns : columns}
        showHeader={!isMobile}
        dataSource={deals}
        loading={isPending}
        pagination={false}
        scroll={isMobile ? undefined : { x: 520 }}
        rowSelection={{ selectedRowKeys: selected, onChange: (k) => setSelected(k as number[]) }}
      />
      {advance.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginTop: 10 }}
          title={`Ứng trước ${formatVND(advance.reduce((s, d) => s + d.ctvTotal, 0))} đ (${advance.length} phòng chưa nhận HH)`}
        />
      )}
      <Row gutter={[16, 12]} style={{ marginTop: 12 }}>
        <Col xs={24} md={qr ? 15 : 24}>
          <div className="pay-bank">
            {ctv.bankAccount ? (
              <>
                <b>{ctv.bankName ?? 'TK'}</b>{' '}
                <Typography.Text copyable strong>
                  {ctv.bankAccount}
                </Typography.Text>
                {ctv.bankAccountName && <span> · {ctv.bankAccountName}</span>}
              </>
            ) : (
              <span>
                Chưa có số tài khoản · <Link to={`/admin/ctv/${ctv.ctvId}`}>Thêm ở trang CTV</Link>
              </span>
            )}
          </div>
          <div className="pay-inputs">
            <DatePicker
              value={paidAt}
              onChange={(d) => d && setPaidAt(d)}
              format="DD/MM/YYYY"
              allowClear={false}
              style={{ width: 130, flex: 'none' }}
              aria-label="Ngày chuyển"
            />
            <Input placeholder="Ghi chú" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
          </div>
          <div className="pay-actions">
            <Button
              type="primary"
              size={isMobile ? 'large' : 'middle'}
              disabled={picked.length === 0}
              loading={create.isPending}
              onClick={confirm}
              style={{ flex: 1, minWidth: 0 }}
            >
              Đã chuyển {formatVND(total)} đ{isMobile ? '' : ` (${picked.length} phòng)`}
            </Button>
            <Tooltip title="Sao chép tin đối soát gửi CTV">
              <Button
                size={isMobile ? 'large' : 'middle'}
                icon={<CopyOutlined />}
                disabled={picked.length === 0}
                onClick={() => void copyReconcile()}
                aria-label="Sao chép tin đối soát"
              />
            </Tooltip>
            {isMobile && qr && (
              <Button size="large" icon={<QrcodeOutlined />} onClick={() => setQrOpen((v) => !v)} aria-label="Mã QR" />
            )}
          </div>
          {!qr && total > 0 && ctv.bankAccount && (
            <div className="pay-qr-hint">Chưa nhận ra ngân hàng nên chưa có mã QR</div>
          )}
        </Col>
        {qr && (!isMobile || qrOpen) && (
          <Col xs={24} md={9}>
            {qrBlock}
          </Col>
        )}
      </Row>
    </Card>
  )
}

/**
 * Thanh toán CTV: ai đang được nợ bao nhiêu, trả theo từng phòng, lịch sử các đợt đã trả.
 * Phòng đã trả thì bị khoá tiền, không thể chuyển sang bỏ cọc.
 */
export function PayoutsPage() {
  const { message, modal } = App.useApp()
  const { data: outstanding, isPending } = useOutstanding()
  const [params] = useSearchParams()
  // Mở từ trang Phòng với ?ctv=id thì chọn sẵn CTV đó
  const [ctvId, setCtvId] = useState<number | null>(() => Number(params.get('ctv')) || null)
  const [month, setMonth] = useMonthParam()
  const history = usePayouts({ month })
  const remove = useDeletePayout()
  const isMobile = useIsMobile()

  const current = outstanding?.find((o) => o.ctvId === ctvId) ?? null
  const totalOwed = (outstanding ?? []).reduce((s, o) => s + o.amount, 0)

  // Tự chọn CTV đầu tiên; khi CTV đang chọn hết nợ thì chuyển sang người kế tiếp
  useEffect(() => {
    if (outstanding && !outstanding.some((o) => o.ctvId === ctvId)) setCtvId(outstanding[0]?.ctvId ?? null)
  }, [outstanding, ctvId])

  /** Huỷ đợt thanh toán (hỏi lại trước) */
  const confirmRemove = (p: PayoutDto) =>
    modal.confirm({
      title: 'Huỷ đợt thanh toán này?',
      content: `${p.ctvName} · ${formatVND(p.amount)} đ. Các phòng sẽ trở lại "chưa trả" để sửa hoặc trả lại.`,
      okText: 'Huỷ đợt',
      okButtonProps: { danger: true },
      cancelText: 'Đóng',
      onOk: () =>
        remove.mutateAsync(p.id).then(
          () => message.success('Đã huỷ đợt thanh toán'),
          (e) => message.error(errorMessage(e)),
        ),
    })

  /** Chọn CTV để trả; trên điện thoại cuộn xuống khu trả tiền */
  const pick = (id: number) => {
    setCtvId(id)
    if (isMobile) setTimeout(() => document.getElementById('pay-panel')?.scrollIntoView({ behavior: 'smooth' }), 50)
  }

  const mobileHistoryColumns: ColumnsType<PayoutDto> = [
    {
      key: 'card',
      render: (_, p) => (
        <div className="m-row" style={{ alignItems: 'center' }}>
          <div>
            <b>{p.ctvName}</b> <b className="money">{formatVND(p.amount)} đ</b>
            <div className="m-sub">
              {dayjs(p.paidAt).format('DD/MM/YYYY')} · {p.dealCount} phòng{p.note ? ` · ${p.note}` : ''}
            </div>
          </div>
          <Button
            type="text"
            danger
            size="small"
            icon={<DeleteOutlined />}
            aria-label="Huỷ đợt"
            onClick={() => confirmRemove(p)}
          />
        </div>
      ),
    },
  ]

  const historyColumns: ColumnsType<PayoutDto> = [
    { title: 'Ngày', dataIndex: 'paidAt', width: 100, render: (v: string) => dayjs(v).format('DD/MM/YYYY') },
    { title: 'CTV', dataIndex: 'ctvName' },
    { title: 'Số phòng', dataIndex: 'dealCount', align: 'right', width: 90 },
    {
      title: 'Số tiền',
      dataIndex: 'amount',
      align: 'right',
      render: (v: number) => <b className="money">{formatVND(v)}</b>,
    },
    { title: 'Ghi chú', dataIndex: 'note', ellipsis: true },
    {
      key: 'x',
      width: 60,
      render: (_, p) => (
        <Button
          type="text"
          danger
          size="small"
          icon={<DeleteOutlined />}
          aria-label="Huỷ đợt"
          onClick={() => confirmRemove(p)}
        />
      ),
    },
  ]

  return (
    <>
      {!isMobile && (
        <div className="page-header">
          <h1>Trả CTV</h1>
        </div>
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={7}>
          <Card
            size={isMobile ? 'small' : undefined}
            title="Còn nợ CTV"
            extra={
              totalOwed > 0 && (
                <b className="money" style={{ color: '#d46b08' }}>
                  {formatVND(totalOwed)} đ
                </b>
              )
            }
            styles={{ body: { padding: 8 } }}
          >
            {isPending ? (
              <Skeleton active />
            ) : (outstanding ?? []).length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Đã trả hết, không nợ CTV nào" />
            ) : (
              <List
                dataSource={outstanding}
                renderItem={(o) => (
                  <List.Item
                    onClick={() => pick(o.ctvId)}
                    style={{
                      cursor: 'pointer',
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: o.ctvId === ctvId ? '#e8f4ed' : undefined,
                    }}
                  >
                    <List.Item.Meta
                      title={o.ctvName}
                      description={
                        o.receivedAmount < o.amount
                          ? `${o.dealCount} phòng · chưa nhận HH ${formatVND(o.amount - o.receivedAmount)}`
                          : `${o.dealCount} phòng`
                      }
                    />
                    <b className="money">{formatVND(o.amount)}</b>
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>
        <Col xs={24} lg={17} id="pay-panel" style={{ scrollMarginTop: 60 }}>
          {current ? (
            <PayPanel key={current.ctvId} ctv={current} />
          ) : (
            !isPending &&
            !isMobile &&
            (outstanding ?? []).length > 0 && (
              <Card>
                <Empty description="Chọn CTV bên trái để trả tiền" />
              </Card>
            )
          )}
        </Col>
      </Row>

      <Card
        size={isMobile ? 'small' : undefined}
        title={isMobile ? 'Lịch sử đã trả' : `Lịch sử đã trả · ${formatMonthVN(month)}`}
        extra={isMobile ? undefined : <MonthPicker value={month} onChange={setMonth} />}
        style={{ marginTop: 16 }}
        styles={{ body: { padding: 0 } }}
      >
        {isMobile && (
          <div
            style={{
              padding: '10px 12px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <MonthPicker value={month} onChange={setMonth} />
            <b className="money">{formatVND((history.data ?? []).reduce((s, r) => s + r.amount, 0))} đ</b>
          </div>
        )}
        <Table<PayoutDto>
          rowKey="id"
          size="small"
          columns={isMobile ? mobileHistoryColumns : historyColumns}
          showHeader={!isMobile}
          dataSource={history.data}
          loading={history.isFetching && !history.data}
          pagination={false}
          scroll={isMobile ? undefined : { x: 600 }}
          expandable={{ expandedRowRender: (p) => <PayoutDealsRow payoutId={p.id} /> }}
          locale={{ emptyText: <Empty description="Tháng này chưa trả đợt nào" /> }}
          summary={(rows) =>
            rows.length > 0 && !isMobile ? (
              <Table.Summary.Row>
                <Table.Summary.Cell index={0} colSpan={4}>
                  <b>Tổng</b>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={1} align="right">
                  <b className="money">{formatVND(rows.reduce((s, r) => s + r.amount, 0))}</b>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={2} colSpan={2} />
              </Table.Summary.Row>
            ) : null
          }
        />
      </Card>
    </>
  )
}
