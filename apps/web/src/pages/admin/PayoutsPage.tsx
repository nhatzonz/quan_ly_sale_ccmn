import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CopyOutlined, DeleteOutlined, DownloadOutlined, QrcodeOutlined, RightOutlined } from '@ant-design/icons'
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  DatePicker,
  Drawer,
  Empty,
  Input,
  List,
  QRCode,
  Row,
  Segmented,
  Skeleton,
  Space,
  Table,
  Tag,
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
import { MonthSwitcher } from '../../components/MonthSwitcher'
import { SumCard } from '../../components/SumCard'
import { HeaderPortal } from '../../layouts/HeaderSlot'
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

interface PayPanelProps {
  ctv: OutstandingDto
  /** Điện thoại: hiện dạng tấm trượt từ dưới lên, đóng thì về lại danh sách */
  open: boolean
  onClose: () => void
}

/** Khu trả tiền cho một CTV, 3 bước: chọn phòng, chuyển khoản, ghi nhận đã chuyển */
function PayPanel({ ctv, open, onClose }: PayPanelProps) {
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

  /** Ghi nhận đã chuyển tiền. Dùng mutateAsync vì trả hết nợ thì khu này bị gỡ trước khi callback của mutate chạy */
  const confirm = async () => {
    try {
      const p = await create.mutateAsync({
        ctvId: ctv.ctvId,
        dealIds: selected,
        paidAt: paidAt.format('YYYY-MM-DD'),
        note: note || null,
      })
      message.success(`Đã ghi nhận trả ${formatVND(p.amount)} đ cho ${ctv.ctvName}`)
      setNote('')
      onClose()
    } catch (e) {
      message.error(errorMessage(e))
    }
  }

  /** Bấm cả dòng để chọn / bỏ chọn phòng */
  const toggle = (id: number) =>
    setSelected((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  const waitingTag = (
    <Tag color="orange" style={{ marginInlineStart: 6, marginInlineEnd: 0 }}>
      Công ty chưa trả
    </Tag>
  )

  const columns: ColumnsType<DealDto> = [
    { title: 'Ngày xem', dataIndex: 'viewDate', width: 90, render: fmt },
    {
      title: 'Phòng',
      dataIndex: 'address',
      render: (v: string, d) => (
        <>
          {v}
          {!d.commissionReceivedAt && waitingTag}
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
            {!d.commissionReceivedAt && waitingTag}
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
    a.download = `QR-${ctv.ctvName}-${total}.png`
    a.click()
  }

  /** Sao chép tin đối soát gửi CTV */
  const copyReconcile = async () => {
    const ok = await copyText(buildReconcileText(ctv.ctvName, picked, total, paidAt))
    if (ok) message.success('Đã sao chép tin đối soát, dán gửi CTV qua Zalo')
    else message.error('Không sao chép được')
  }

  const count = deals?.length ?? 0
  const confirmButton = (
    <Button
      type="primary"
      size="large"
      block
      disabled={picked.length === 0}
      loading={create.isPending}
      onClick={() => void confirm()}
    >
      {picked.length === 0 ? 'Chọn phòng để trả' : `Đã chuyển ${formatVND(total)} đ`}
    </Button>
  )

  const body = (
    <>
      <div className="pay-step">
        <b>1. Chọn phòng trả lần này</b>
        {receivedIds.length < count && (
          <Space size={6}>
            {receivedIds.length > 0 && (
              <Button size="small" onClick={() => setSelected(receivedIds)}>
                Trả được ngay ({receivedIds.length})
              </Button>
            )}
            <Button size="small" onClick={() => setSelected((deals ?? []).map((d) => d.id))}>
              Tất cả ({count})
            </Button>
          </Space>
        )}
      </div>
      <Table<DealDto>
        rowKey="id"
        size="small"
        columns={isMobile ? mobileColumns : columns}
        showHeader={!isMobile}
        dataSource={deals}
        loading={isPending}
        pagination={false}
        scroll={isMobile ? undefined : { x: 520 }}
        onRow={(d) => ({ onClick: () => toggle(d.id), style: { cursor: 'pointer' } })}
        rowSelection={{
          columnWidth: isMobile ? 34 : undefined,
          selectedRowKeys: selected,
          onChange: (k) => setSelected(k as number[]),
        }}
      />
      {advance.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginTop: 10 }}
          title={`Ứng trước ${formatVND(advance.reduce((s, d) => s + d.ctvTotal, 0))} đ: ${advance.length} phòng công ty chưa trả tiền cho bạn`}
        />
      )}

      <div className="pay-step">
        <b>2. Chuyển khoản cho {ctv.ctvName}</b>
      </div>
      <div className="pay-transfer">
        <div className="pay-transfer-info">
          <div className="pay-bank">
            {ctv.bankAccount ? (
              <>
                <div>
                  <b>{ctv.bankName ?? 'Số tài khoản'}</b>
                  {ctv.bankAccountName && <span> · {ctv.bankAccountName}</span>}
                </div>
                <Typography.Text copyable strong style={{ fontSize: 16 }}>
                  {ctv.bankAccount}
                </Typography.Text>
              </>
            ) : (
              <span>
                Chưa có số tài khoản · <Link to={`/admin/ctv/${ctv.ctvId}`}>Thêm để có mã QR</Link>
              </span>
            )}
          </div>
          <Space wrap size={8}>
            {isMobile && qr && (
              <Button icon={<QrcodeOutlined />} onClick={() => setQrOpen((v) => !v)}>
                {qrOpen ? 'Ẩn mã QR' : 'Mã QR'}
              </Button>
            )}
            <Button icon={<CopyOutlined />} disabled={picked.length === 0} onClick={() => void copyReconcile()}>
              Sao chép tin đối soát
            </Button>
          </Space>
          {!bin && ctv.bankAccount && <div className="pay-qr-hint">Chưa nhận ra ngân hàng nên chưa có mã QR</div>}
        </div>
        {qr && (!isMobile || qrOpen) && (
          <div className="pay-qr">
            <div id="payout-qr">
              <QRCode value={qr} size={isMobile ? 200 : 150} bordered={false} style={{ margin: '0 auto' }} />
            </div>
            <div className="pay-qr-hint">
              {isMobile ? 'Lưu ảnh rồi quét từ ảnh trong app ngân hàng' : 'Quét bằng app ngân hàng, tự điền số tiền'}
            </div>
            <Button size="small" icon={<DownloadOutlined />} onClick={saveQr}>
              Lưu ảnh QR
            </Button>
          </div>
        )}
      </div>

      <div className="pay-step">
        <b>3. Chuyển xong thì ghi nhận</b>
      </div>
      <div className="pay-inputs">
        <DatePicker
          value={paidAt}
          onChange={(d) => d && setPaidAt(d)}
          format="DD/MM/YYYY"
          allowClear={false}
          inputReadOnly={isMobile}
          style={{ width: 140, flex: 'none' }}
          aria-label="Ngày chuyển"
        />
        <Input
          placeholder="Ghi chú (không bắt buộc)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
        />
      </div>
    </>
  )

  if (isMobile) {
    return (
      <Drawer
        placement="bottom"
        size="88%"
        open={open}
        onClose={onClose}
        title={`Trả tiền ${ctv.ctvName}`}
        footer={confirmButton}
        styles={{ body: { padding: '0 12px 12px' }, footer: { padding: 12 } }}
      >
        {body}
      </Drawer>
    )
  }
  return (
    <Card title={`Trả tiền ${ctv.ctvName}`} styles={{ body: { padding: '4px 16px 16px' } }}>
      {body}
      {confirmButton}
    </Card>
  )
}

/** Dòng phụ dưới tên CTV: bao nhiêu trả được ngay, bao nhiêu còn chờ công ty */
function owedHint(o: OutstandingDto): ReactNode {
  const waiting = o.amount - o.receivedAmount
  if (waiting === 0) return <span className="owed-ready">{o.dealCount} phòng · trả được ngay</span>
  if (o.receivedAmount === 0) return `${o.dealCount} phòng · chờ công ty trả`
  return (
    <>
      {o.dealCount} phòng · <span className="owed-ready">trả được ngay {formatVND(o.receivedAmount)}</span>
    </>
  )
}

/**
 * Trả tiền CTV: ai đang được nợ bao nhiêu (mọi tháng), trả theo từng phòng, lịch sử các đợt đã trả.
 * Điện thoại tách 2 tab Cần trả / Đã trả, bấm vào CTV mở tấm trượt để trả.
 * Phòng đã trả thì bị khoá tiền, không thể chuyển sang bỏ cọc.
 */
export function PayoutsPage() {
  const { message, modal } = App.useApp()
  const { data: outstanding, isPending, error } = useOutstanding()
  const [params] = useSearchParams()
  // Mở từ trang khác với ?ctv=id thì chọn sẵn CTV đó
  const [ctvId, setCtvId] = useState<number | null>(() => Number(params.get('ctv')) || null)
  const [open, setOpen] = useState(ctvId !== null)
  const [tab, setTab] = useState<'owed' | 'history'>('owed')
  const [month, setMonth] = useMonthParam()
  const history = usePayouts({ month })
  const remove = useDeletePayout()
  const isMobile = useIsMobile()

  // Người trả được ngay nhiều nhất lên đầu
  const owed = useMemo(
    () => [...(outstanding ?? [])].sort((a, b) => b.receivedAmount - a.receivedAmount || b.amount - a.amount),
    [outstanding],
  )
  const current = owed.find((o) => o.ctvId === ctvId) ?? null
  const totalOwed = owed.reduce((s, o) => s + o.amount, 0)
  const totalReady = owed.reduce((s, o) => s + o.receivedAmount, 0)
  const historyTotal = (history.data ?? []).reduce((s, r) => s + r.amount, 0)

  // Máy tính: tự chọn CTV đầu tiên; khi CTV đang chọn hết nợ thì chuyển sang người kế tiếp
  useEffect(() => {
    if (!isMobile && outstanding && !current) setCtvId(owed[0]?.ctvId ?? null)
  }, [isMobile, outstanding, current, owed])

  /** Huỷ đợt thanh toán (hỏi lại trước) */
  const confirmRemove = (p: PayoutDto) =>
    modal.confirm({
      title: 'Huỷ lần trả này?',
      content: `${p.ctvName} · ${formatVND(p.amount)} đ. Các phòng sẽ trở lại "chưa trả" để sửa hoặc trả lại.`,
      okText: 'Huỷ lần trả',
      okButtonProps: { danger: true },
      cancelText: 'Đóng',
      onOk: () =>
        remove.mutateAsync(p.id).then(
          () => message.success('Đã huỷ, các phòng trở lại chưa trả'),
          (e) => message.error(errorMessage(e)),
        ),
    })

  /** Chọn CTV để trả */
  const pick = (id: number) => {
    setCtvId(id)
    setOpen(true)
  }

  const removeButton = (p: PayoutDto) => (
    <Button
      type="text"
      danger
      size="small"
      icon={<DeleteOutlined />}
      aria-label="Huỷ lần trả"
      onClick={(e) => {
        e.stopPropagation()
        confirmRemove(p)
      }}
    />
  )

  const mobileHistoryColumns: ColumnsType<PayoutDto> = [
    {
      key: 'card',
      render: (_, p) => (
        <div className="m-row" style={{ alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <b>{p.ctvName}</b>
            <div className="m-sub">
              {dayjs(p.paidAt).format('DD/MM/YYYY')} · {p.dealCount} phòng{p.note ? ` · ${p.note}` : ''}
            </div>
          </div>
          <b className="money">{formatVND(p.amount)}</b>
          {removeButton(p)}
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
    { key: 'x', width: 60, render: (_, p) => removeButton(p) },
  ]

  const summary = owed.length > 0 && (
    <div className="sum-grid">
      <SumCard
        group={{
          title: 'Còn nợ CTV',
          note: `${owed.length} người, tất cả các tháng`,
          accent: 'orange',
          cells: [
            { title: 'Tổng còn nợ', value: totalOwed, tone: 'plain' },
            { title: 'Trả được ngay', value: totalReady, tone: 'good' },
            { title: 'Chờ công ty', value: totalOwed - totalReady, tone: 'warn' },
          ],
        }}
      />
    </div>
  )

  const owedList = (
    <Card title={isMobile ? undefined : 'Chọn CTV để trả'} styles={{ body: { padding: isMobile ? 0 : 8 } }}>
      {error ? (
        <Alert type="error" showIcon title={errorMessage(error)} />
      ) : isPending ? (
        <Skeleton active style={{ padding: 12 }} />
      ) : owed.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Đã trả hết, không nợ CTV nào"
          style={{ padding: 16 }}
        />
      ) : (
        owed.map((o) => (
          <button
            key={o.ctvId}
            type="button"
            className={`owed-row${!isMobile && o.ctvId === ctvId ? ' is-active' : ''}`}
            onClick={() => pick(o.ctvId)}
          >
            <span className="owed-row-main">
              <b>{o.ctvName}</b>
              <span className="m-sub">{owedHint(o)}</span>
            </span>
            <b className="money">{formatVND(o.amount)}</b>
            {isMobile && <RightOutlined className="owed-row-arrow" />}
          </button>
        ))
      )}
    </Card>
  )

  const historyTable = (
    <Table<PayoutDto>
      rowKey="id"
      size="small"
      columns={isMobile ? mobileHistoryColumns : historyColumns}
      showHeader={!isMobile}
      dataSource={history.data}
      loading={history.isFetching && !history.data}
      pagination={false}
      scroll={isMobile ? undefined : { x: 600 }}
      rowClassName="pay-row"
      expandable={{
        expandRowByClick: true,
        columnWidth: isMobile ? 34 : 48,
        expandedRowRender: (p) => <PayoutDealsRow payoutId={p.id} />,
      }}
      locale={{ emptyText: <Empty description="Tháng này chưa trả lần nào" /> }}
      summary={(rows) =>
        rows.length > 0 && !isMobile ? (
          <Table.Summary.Row>
            <Table.Summary.Cell index={0} colSpan={4}>
              <b>Tổng</b>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={1} align="right">
              <b className="money">{formatVND(historyTotal)}</b>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={2} colSpan={2} />
          </Table.Summary.Row>
        ) : null
      }
    />
  )

  if (isMobile) {
    return (
      <>
        <HeaderPortal>
          <Segmented<'owed' | 'history'>
            block
            value={tab}
            onChange={setTab}
            style={{ flex: 1 }}
            options={[
              { value: 'owed', label: owed.length ? `Cần trả (${owed.length})` : 'Cần trả' },
              { value: 'history', label: 'Đã trả' },
            ]}
          />
        </HeaderPortal>
        {tab === 'owed' ? (
          <>
            {summary}
            {owedList}
            {current && (
              <PayPanel key={current.ctvId} ctv={current} open={open} onClose={() => setOpen(false)} />
            )}
          </>
        ) : (
          <>
            <div className="mobile-header-month">
              <MonthSwitcher value={month} onChange={setMonth} />
            </div>
            <Card
              size="small"
              title="Đã trả trong tháng"
              extra={<b className="money">{formatVND(historyTotal)} đ</b>}
              styles={{ body: { padding: 0 } }}
            >
              {historyTable}
            </Card>
          </>
        )}
      </>
    )
  }

  return (
    <>
      <div className="page-header">
        <h1>Trả tiền CTV</h1>
      </div>
      {summary}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={owed.length ? 8 : 24}>
          {owedList}
        </Col>
        <Col xs={24} lg={16}>
          {current && <PayPanel key={current.ctvId} ctv={current} open onClose={() => undefined} />}
        </Col>
      </Row>
      <Card
        title={`Lịch sử đã trả · ${formatMonthVN(month)}`}
        extra={<MonthPicker value={month} onChange={setMonth} />}
        style={{ marginTop: 16 }}
        styles={{ body: { padding: 0 } }}
      >
        {historyTable}
      </Card>
    </>
  )
}
