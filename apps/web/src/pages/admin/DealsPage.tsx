import { useDeferredValue, useEffect, useState } from 'react'
import {
  CalendarOutlined,
  CheckOutlined,
  CloseOutlined,
  CopyOutlined,
  DeleteOutlined,
  DownOutlined,
  FilterOutlined,
  MoreOutlined,
  PlusOutlined,
  SearchOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import {
  App,
  Button,
  Card,
  Drawer,
  Dropdown,
  Empty,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tooltip,
  Typography,
} from 'antd'
import type { MenuProps } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useNavigate, useSearchParams } from 'react-router'
import {
  currentMonth,
  DEAL_STAGE_LABEL,
  DEAL_STAGES,
  formatVND,
  todayDateOnly,
  type BulkResultDto,
  type DealDto,
  type DealStage,
  type DealStatus,
} from '@ccmn/shared'
import { useCtvs } from '../../api/hooks'
import {
  dealFilterQuery,
  useBulkDeals,
  useCreatePayout,
  useDeals,
  useDeleteDeal,
  useUpdateDeal,
  type DealFilter,
} from '../../api/business'
import { downloadFile } from '../../api/client'
import { ExcelIcon } from '../../components/ExcelIcon'
import { RoomForm, StageSteps, StageTag } from '../../components/DealStage'
import { MonthGrid } from '../../components/MonthGrid'
import { MonthPicker, useMonthParam } from '../../components/MonthPicker'
import { HeaderPortal } from '../../layouts/HeaderSlot'
import { formatPercent } from '../../components/PercentInput'
import { STATUS_OPTIONS } from '../../components/StatusTag'
import { copyText, errorMessage } from '../../utils/form'
import { useIsMobile } from '../../utils/responsive'
import { clearSavedMonth } from '../../utils/savedMonth'

const PAGE_SIZE = 50

/** Tab tiến độ, theo thứ tự công việc */
const STAGE_TABS: Array<DealStage | 'ALL'> = ['ALL', ...DEAL_STAGES]

/** Ô số tiền */
const Money = ({ value, strong, color }: { value: number; strong?: boolean; color?: string }) => (
  <span className="money" style={{ fontWeight: strong ? 600 : undefined, color }}>
    {value ? formatVND(value) : <span style={{ color: '#595959' }}>0</span>}
  </span>
)

/**
 * Danh sách phòng theo tháng (tính theo ngày xem).
 * Mỗi phòng hiện như form CTV gửi, kèm tiến độ 3 bước: chốt → nhận HH từ công ty → trả CTV,
 * và nút cho bước tiếp theo.
 */
export function DealsPage() {
  const { message, modal } = App.useApp()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [month, setMonth] = useMonthParam()
  const [params, setParams] = useSearchParams()
  const ctvParam = Number(params.get('ctv')) || undefined
  const page = Number(params.get('trang')) || 1
  const stageParam = params.get('tien-do')
  const stage = (DEAL_STAGES as readonly string[]).includes(stageParam ?? '') ? (stageParam as DealStage) : undefined

  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search.trim())
  const [selected, setSelected] = useState<number[]>([])
  const [filterOpen, setFilterOpen] = useState(false)

  const filter: DealFilter = {
    month,
    ctvId: ctvParam,
    stage: stage ? [stage] : undefined,
    search: deferredSearch || undefined,
    page,
    pageSize: PAGE_SIZE,
  }
  const { data, isFetching, error } = useDeals(filter)
  const { data: ctvs = [] } = useCtvs()
  const bulk = useBulkDeals()
  const updateDeal = useUpdateDeal()
  const deleteDeal = useDeleteDeal()
  const createPayout = useCreatePayout()
  const busy = bulk.isPending || updateDeal.isPending || createPayout.isPending

  /** Đổi một tham số trên URL, về trang 1 */
  const setParam = (key: string, value: string | undefined) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        if (key !== 'trang') next.delete('trang')
        return next
      },
      { replace: true },
    )

  /** Mở trang sửa phòng, hoặc trang thêm phòng khi deal = null (chọn sẵn CTV đang lọc) */
  const openDeal = (deal: DealDto | null) =>
    navigate(
      deal
        ? `/admin/phong/${deal.id}?thang=${month}`
        : `/admin/phong/them?thang=${month}${ctvParam ? `&ctv=${ctvParam}` : ''}`,
    )

  // Link cũ ?them=1: chuyển sang trang thêm phòng
  useEffect(() => {
    if (params.get('them') === '1') navigate(`/admin/phong/them?thang=${month}`, { replace: true })
  }, [params, month, navigate])
  const onError = (e: unknown) => message.error(errorMessage(e))

  /** Báo kết quả thao tác hàng loạt, kể cả phòng bị bỏ qua */
  const reportBulk = (r: BulkResultDto, done: string) => {
    setSelected([])
    if (r.skipped.length === 0) return message.success(`${done} ${r.updated} phòng`)
    const reasons = [...new Set(r.skipped.map((s) => s.reason))].join('; ')
    message.warning(`${done} ${r.updated} phòng, bỏ qua ${r.skipped.length} phòng (${reasons})`, 6)
  }

  /** Thao tác hàng loạt */
  const runBulk = (
    action: 'MARK_RECEIVED' | 'UNMARK_RECEIVED' | 'SET_STATUS' | 'DELETE',
    ids: number[],
    st?: DealStatus,
  ) => {
    const label = {
      MARK_RECEIVED: 'Đã ghi nhận HH cho',
      UNMARK_RECEIVED: 'Đã bỏ nhận HH cho',
      SET_STATUS: 'Đã đổi trạng thái',
      DELETE: 'Đã xoá',
    }[action]
    bulk.mutate({ ids, action, status: st, date: todayDateOnly() }, { onSuccess: (r) => reportBulk(r, label), onError })
  }

  /** Đổi trạng thái một phòng. Chốt mà chưa có % thì mở form để nhập */
  const setStatus = (d: DealDto, status: DealStatus) => {
    if (status === 'DA_CHOT' && !d.rateBps) {
      message.info('Nhập % hoa hồng để chốt phòng')
      return openDeal(d)
    }
    updateDeal.mutate(
      { id: d.id, input: { status } },
      {
        onSuccess: () => message.success(`Đã chuyển sang “${STATUS_OPTIONS.find((o) => o.value === status)?.label}”`),
        onError,
      },
    )
  }

  /**
   * Ghi nhận đã chuyển tiền cho CTV hôm nay. Nhiều phòng thì gộp mỗi CTV một lần chuyển.
   * Muốn quét QR hoặc chọn ngày khác thì sang trang Trả tiền CTV.
   */
  const payDeals = (deals: DealDto[]) => {
    const payable = deals.filter((d) => d.status === 'DA_CHOT' && !d.payout && d.ctvTotal > 0)
    if (payable.length === 0) return message.info('Không có phòng nào cần trả CTV trong các phòng đã chọn')
    const groups = new Map<number, { name: string; deals: DealDto[]; total: number }>()
    for (const d of payable) {
      const g = groups.get(d.ctvId) ?? { name: d.ctvName, deals: [], total: 0 }
      g.deals.push(d)
      g.total += d.ctvTotal
      groups.set(d.ctvId, g)
    }
    const list = [...groups.entries()]
    const notReceived = payable.filter((d) => !d.commissionReceivedAt).length
    modal.confirm({
      title: 'Ghi nhận đã chuyển tiền cho CTV hôm nay?',
      width: 440,
      content: (
        <div>
          {list.map(([id, g]) => (
            <div key={id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <span>
                {g.name} · {g.deals.length} phòng
              </span>
              <b className="money">{formatVND(g.total)} đ</b>
            </div>
          ))}
          {notReceived > 0 && (
            <Typography.Paragraph type="warning" style={{ marginTop: 8, marginBottom: 0, fontSize: 13 }}>
              {notReceived} phòng chưa nhận HH từ công ty: sẽ ghi là ứng trước cho CTV.
            </Typography.Paragraph>
          )}
          <Typography.Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0, fontSize: 12 }}>
            Cần mã QR chuyển khoản hoặc chọn ngày khác: dùng trang Trả tiền CTV.
          </Typography.Paragraph>
        </div>
      ),
      okText: 'Đã chuyển',
      cancelText: 'Huỷ',
      footer: (_, { OkBtn, CancelBtn }) => (
        <Space wrap style={{ justifyContent: 'flex-end', width: '100%' }}>
          {list.length === 1 && (
            <Button
              onClick={() => {
                Modal.destroyAll()
                navigate(`/admin/thanh-toan?ctv=${list[0][0]}`)
              }}
            >
              Mở trang Trả tiền
            </Button>
          )}
          <CancelBtn />
          <OkBtn />
        </Space>
      ),
      onOk: async () => {
        try {
          for (const [ctvId, g] of list) {
            await createPayout.mutateAsync({
              ctvId,
              dealIds: g.deals.map((d) => d.id),
              extraBonusIds: [],
              paidAt: todayDateOnly(),
              note: null,
            })
          }
          setSelected([])
          message.success(`Đã ghi nhận trả ${formatVND(list.reduce((s, [, g]) => s + g.total, 0))} đ cho CTV`)
        } catch (e) {
          onError(e)
        }
      },
    })
  }

  /** Xoá một phòng (hỏi lại trước) */
  const confirmDelete = (d: DealDto) =>
    modal.confirm({
      title: 'Xoá phòng này?',
      content: `${d.address} · ${d.ctvName} · xem ${dayjs(d.viewDate).format('DD/MM')}`,
      okText: 'Xoá',
      okButtonProps: { danger: true },
      cancelText: 'Huỷ',
      onOk: () => deleteDeal.mutateAsync(d.id).then(() => message.success('Đã xoá phòng'), onError),
    })

  /** Nút cho bước tiếp theo của phòng. Điện thoại chỉ hiện nút chốt, việc tiền nằm trong menu ⋮ */
  const nextActions = (d: DealDto) => {
    switch (d.stage) {
      case 'CHO_CHOT':
        return (
          <Space size={6} wrap>
            <Button
              size="small"
              type="primary"
              icon={<CheckOutlined />}
              disabled={busy}
              onClick={() => setStatus(d, 'DA_CHOT')}
            >
              Khách chốt
            </Button>
            <Button size="small" disabled={busy} onClick={() => setStatus(d, 'KHONG_CHOT')}>
              Không chốt
            </Button>
          </Space>
        )
      case 'CHO_NHAN_HH':
      case 'UNG_TRUOC':
        return (
          <Button
            size="small"
            type="primary"
            ghost
            icon={<CheckOutlined />}
            disabled={busy}
            onClick={() => runBulk('MARK_RECEIVED', [d.id])}
          >
            Đã nhận HH {formatVND(d.grossCommission)}
          </Button>
        )
      case 'CHUA_TRA_CTV':
        return (
          <Button size="small" type="primary" icon={<WalletOutlined />} disabled={busy} onClick={() => payDeals([d])}>
            Trả CTV {formatVND(d.ctvTotal)}
          </Button>
        )
      default:
        return null
    }
  }

  /** Menu thao tác khác của một phòng: chỉ các việc hay dùng, sửa chi tiết thì bấm vào phòng */
  const moreMenu = (d: DealDto): MenuProps => {
    const closed = d.status === 'DA_CHOT'
    return {
      items: [
        ...(d.rawMessage ? [{ key: 'copy', icon: <CopyOutlined />, label: 'Sao chép tin nhắn gốc' }] : []),
        ...(!closed && !d.payout ? [{ key: 'close', icon: <CheckOutlined />, label: 'Khách chốt' }] : []),
        ...(closed && !d.commissionReceivedAt
          ? [{ key: 'received', icon: <CheckOutlined />, label: 'Đã nhận tiền từ công ty' }]
          : []),
        ...(closed && !d.payout && d.ctvTotal > 0
          ? [{ key: 'pay', icon: <WalletOutlined />, label: 'Đã chuyển tiền cho CTV' }]
          : []),
        { type: 'divider' as const },
        { key: 'delete', icon: <DeleteOutlined />, label: 'Xoá phòng', danger: true, disabled: !!d.payout },
      ],
      onClick: async ({ key, domEvent }) => {
        domEvent.stopPropagation()
        if (key === 'copy') {
          const ok = await copyText(d.rawMessage ?? '')
          return ok ? message.success('Đã sao chép tin nhắn') : message.error('Không sao chép được')
        }
        if (key === 'close') return setStatus(d, 'DA_CHOT')
        if (key === 'received') return runBulk('MARK_RECEIVED', [d.id])
        if (key === 'pay') return payDeals([d])
        if (key === 'delete') return confirmDelete(d)
      },
    }
  }

  const moreButton = (d: DealDto) => (
    <Dropdown trigger={['click']} menu={moreMenu(d)}>
      <Button type="text" icon={<MoreOutlined />} aria-label="Thao tác khác" onClick={(e) => e.stopPropagation()} />
    </Dropdown>
  )

  const columns: ColumnsType<DealDto> = [
    {
      title: 'Phòng (form CTV gửi)',
      key: 'room',
      width: 360,
      render: (_, d) => <RoomForm deal={d} onOpen={() => openDeal(d)} />,
    },
    {
      title: 'Tiến độ',
      key: 'stage',
      width: 270,
      render: (_, d) => (
        <Space orientation="vertical" size={6}>
          <StageTag stage={d.stage} />
          <StageSteps deal={d} />
          {nextActions(d)}
        </Space>
      ),
    },
    {
      title: 'HH nhận về',
      dataIndex: 'grossCommission',
      align: 'right',
      width: 120,
      render: (v: number, d) => (
        <>
          <Money value={v} strong />
          <div className="m-sub">
            {d.rateBps ? `${formatPercent(d.rateBps)} giá` : <span style={{ color: '#d46b08' }}>thiếu %</span>}
          </div>
        </>
      ),
    },
    {
      title: 'Trả CTV',
      dataIndex: 'ctvTotal',
      align: 'right',
      width: 120,
      render: (v: number, d) => (
        <>
          <Money value={v} />
          {d.status === 'DA_CHOT' && (
            <div className="m-sub">
              {d.isOwnerSnapshot
                ? 'chủ nhóm'
                : `${formatPercent(Math.max(0, d.rateBps - d.deductionBps))}${d.bonus ? ` + ${formatVND(d.bonus)}` : ''}`}
            </div>
          )}
        </>
      ),
    },
    {
      title: 'Lãi',
      dataIndex: 'profit',
      align: 'right',
      width: 110,
      render: (v: number) => <Money value={v} strong color={v < 0 ? '#cf1322' : '#237804'} />,
    },
    { key: 'actions', width: 48, fixed: 'right', render: (_, d) => moreButton(d) },
  ]

  /**
   * Điện thoại: mỗi phòng một thẻ gọn để xem được nhiều phòng trên một màn hình.
   * Giờ xem chỉ hiện khi còn chờ chốt; ngày nhận HH, ngày trả CTV xem trong trang chi tiết.
   */
  const mobileColumns: ColumnsType<DealDto> = [
    {
      key: 'card',
      render: (_, d) => {
        const area = d.area && !d.address.toLowerCase().includes(d.area.toLowerCase()) ? ` - ${d.area}` : ''
        const info = [
          formatVND(d.price),
          [d.customerPhone, d.customerPhonesExtra?.replaceAll(',', ', ')].filter(Boolean).join(', '),
          d.customerName,
          d.stage === 'CHO_CHOT' && d.viewTimeText,
        ].filter(Boolean)
        return (
          <div className="deal-mini" onClick={() => openDeal(d)}>
            <div className="deal-mini-head">
              <span className="deal-mini-title">
                <b>{d.ctvName}</b>
                {d.roomCode && <b className="deal-mini-code"> · {d.roomCode}</b>}
                <span className="m-sub"> · {dayjs(d.viewDate).format('DD/MM')}</span>
              </span>
              <StageTag stage={d.stage} />
              <span onClick={(e) => e.stopPropagation()}>{moreButton(d)}</span>
            </div>
            <div className="deal-mini-address">
              {d.address}
              {area}
            </div>
            <div className="deal-mini-info">{info.join(' · ')}</div>
            {d.note && <div className="deal-mini-note">{d.note}</div>}
            {d.internalNote && <div className="deal-mini-note is-internal">🔒 {d.internalNote}</div>}
            {d.status === 'DA_CHOT' && (
              <div className="deal-mini-money">
                <span>
                  Nhận{' '}
                  {d.rateBps ? (
                    <b className="money">{formatVND(d.grossCommission)}</b>
                  ) : (
                    <b style={{ color: '#d46b08' }}>thiếu %</b>
                  )}
                </span>
                <span>
                  CTV <b className="money">{formatVND(d.ctvTotal)}</b>
                </span>
                <span>
                  Lãi{' '}
                  <b className="money" style={{ color: d.profit < 0 ? '#cf1322' : '#237804' }}>
                    {formatVND(d.profit)}
                  </b>
                </span>
              </div>
            )}
            {d.stage === 'CHO_CHOT' && (
              <div style={{ marginTop: 4 }} onClick={(e) => e.stopPropagation()}>
                {nextActions(d)}
              </div>
            )}
          </div>
        )
      },
    },
  ]

  const counts = data?.stageCounts
  const hasFilter = !!(ctvParam || stage || deferredSearch)
  const selectedDeals = (data?.items ?? []).filter((d) => selected.includes(d.id))
  const ctvName = ctvs.find((c) => c.id === ctvParam)?.name
  const thisMonth = currentMonth()
  // Số bộ lọc khác mặc định (tháng hiện tại, tất cả CTV), hiện trên nút lọc
  const filterCount = (month !== thisMonth ? 1 : 0) + (ctvParam ? 1 : 0)
  const monthLabel =
    month.slice(0, 4) === thisMonth.slice(0, 4)
      ? `Tháng ${Number(month.slice(5))}`
      : `${month.slice(5)}/${month.slice(0, 4)}`

  /** Về tháng hiện tại, bỏ lọc CTV */
  const resetFilter = () => {
    clearSavedMonth()
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        ;['thang', 'ctv', 'trang'].forEach((k) => next.delete(k))
        return next
      },
      { replace: true },
    )
  }

  /** Xuất Excel theo bộ lọc đang xem */
  const exportExcel = () =>
    downloadFile('/reports/export/deals', { ...dealFilterQuery(filter), page: undefined, pageSize: undefined })

  const searchBox = (
    <Input
      allowClear
      prefix={<SearchOutlined />}
      placeholder={isMobile ? 'Tìm phòng, SĐT, khách' : 'Tìm địa chỉ, SĐT, mã phòng, tên khách…'}
      value={search}
      className="header-search"
      onChange={(e) => {
        setSearch(e.target.value)
        if (page !== 1) setParam('trang', undefined)
      }}
    />
  )

  const ctvSelect = (
    <Select
      allowClear
      showSearch={{ optionFilterProp: 'label' }}
      placeholder="Tất cả CTV"
      style={{ width: isMobile ? '100%' : 170 }}
      // Trong tấm lọc ở đáy màn hình: danh sách mở lên trên để không bị che
      placement={isMobile ? 'topLeft' : undefined}
      listHeight={isMobile ? 240 : undefined}
      size={isMobile ? 'large' : undefined}
      value={ctvParam}
      onChange={(v) => setParam('ctv', v ? String(v) : undefined)}
      options={ctvs.map((c) => ({ value: c.id, label: c.name }))}
    />
  )

  return (
    <>
      <HeaderPortal>
        <div className="header-tools">
          {searchBox}
          {isMobile ? (
            <Button
              shape="circle"
              className={`header-filter${filterCount ? ' on' : ''}`}
              icon={<FilterOutlined />}
              aria-label="Bộ lọc"
              onClick={() => setFilterOpen(true)}
            >
              {filterCount > 0 && <span className="header-filter-count">{filterCount}</span>}
            </Button>
          ) : (
            <>
              <MonthPicker value={month} onChange={setMonth} />
              {ctvSelect}
              <Tooltip title="Xuất Excel">
                <Button icon={<ExcelIcon />} aria-label="Xuất Excel" onClick={exportExcel} />
              </Tooltip>
              <Button type="primary" icon={<PlusOutlined />} onClick={() => openDeal(null)}>
                Thêm phòng
              </Button>
            </>
          )}
        </div>
      </HeaderPortal>

      {isMobile && (
        <>
          <Button
            type="primary"
            shape="circle"
            className="fab"
            icon={<PlusOutlined />}
            aria-label="Thêm phòng"
            onClick={() => openDeal(null)}
          />
          <Drawer
            placement="bottom"
            size="auto"
            title="Bộ lọc"
            open={filterOpen}
            onClose={() => setFilterOpen(false)}
            extra={
              filterCount > 0 && (
                <Button type="link" onClick={resetFilter} style={{ paddingInline: 0 }}>
                  Đặt lại
                </Button>
              )
            }
            styles={{ body: { paddingTop: 4 } }}
          >
            <div className="filter-sheet">
              <div className="filter-sheet-label">Tháng xem phòng</div>
              <MonthGrid key={month} value={month} onChange={setMonth} />
              <div className="filter-sheet-label">CTV</div>
              {ctvSelect}
              <div className="filter-sheet-actions">
                <Button size="large" icon={<ExcelIcon />} onClick={exportExcel}>
                  Excel
                </Button>
                <Button size="large" type="primary" onClick={() => setFilterOpen(false)}>
                  Xem {data?.total ?? 0} phòng
                </Button>
              </div>
            </div>
          </Drawer>
        </>
      )}

      <div className="list-bar">
        {isMobile && (
          <>
            <Button
              shape="round"
              icon={<CalendarOutlined />}
              onClick={() => setFilterOpen(true)}
              className="list-bar-month"
            >
              {monthLabel} <DownOutlined style={{ fontSize: 10 }} />
            </Button>
            {ctvName && (
              <Button shape="round" className="list-bar-month" onClick={() => setParam('ctv', undefined)}>
                {ctvName} <CloseOutlined style={{ fontSize: 10 }} />
              </Button>
            )}
          </>
        )}
        {STAGE_TABS.filter((s) => s === 'ALL' || s === stage || (counts?.[s] ?? 0) > 0).map((s) => {
          const active = s === 'ALL' ? !stage : s === stage
          const count = s === 'ALL' ? Object.values(counts ?? {}).reduce((a, b) => a + b, 0) : (counts?.[s] ?? 0)
          return (
            <Button
              key={s}
              shape="round"
              type={active ? 'primary' : 'default'}
              onClick={() => setParam('tien-do', s === 'ALL' ? undefined : s)}
            >
              {s === 'ALL' ? 'Tất cả' : DEAL_STAGE_LABEL[s]} <b style={{ marginLeft: 4 }}>{count}</b>
            </Button>
          )
        })}
      </div>

      {selected.length > 0 && (
        <Card size="small" style={{ marginBottom: 12, background: '#f0f7f3', borderColor: '#b7dfc6' }}>
          <Space wrap>
            <b>Đã chọn {selected.length} phòng</b>
            <Button
              size="small"
              icon={<CheckOutlined />}
              onClick={() => runBulk('MARK_RECEIVED', selected)}
              disabled={busy}
            >
              Đã nhận HH
            </Button>
            <Button size="small" icon={<WalletOutlined />} onClick={() => payDeals(selectedDeals)} disabled={busy}>
              Trả CTV
            </Button>
            <Dropdown
              menu={{
                items: STATUS_OPTIONS.map((o) => ({ key: o.value, label: o.label })),
                onClick: ({ key }) => runBulk('SET_STATUS', selected, key as DealStatus),
              }}
            >
              <Button size="small">Đổi trạng thái</Button>
            </Dropdown>
            <Button
              size="small"
              danger
              onClick={() =>
                modal.confirm({
                  title: `Xoá ${selected.length} phòng đã chọn?`,
                  content: 'Phòng đã trả tiền cho CTV sẽ được giữ lại.',
                  okText: 'Xoá',
                  okButtonProps: { danger: true },
                  cancelText: 'Huỷ',
                  onOk: () => runBulk('DELETE', selected),
                })
              }
            >
              Xoá
            </Button>
            <Button size="small" type="link" onClick={() => setSelected([])}>
              Bỏ chọn
            </Button>
          </Space>
        </Card>
      )}

      <Card styles={{ body: { padding: 0 } }}>
        <Table<DealDto>
          rowKey="id"
          size="small"
          columns={isMobile ? mobileColumns : columns}
          showHeader={!isMobile}
          dataSource={data?.items}
          loading={isFetching && !data}
          scroll={isMobile ? undefined : { x: 1030 }}
          // Điện thoại: giữ bảng đúng bề ngang màn hình, ghi chú dài thì cắt bằng dấu … thay vì đẩy rộng bảng
          tableLayout={isMobile ? 'fixed' : undefined}
          rowClassName={(d) => (d.status === 'BO_COC' || d.status === 'KHONG_CHOT' ? 'row-inactive' : '')}
          rowSelection={{ columnWidth: isMobile ? 34 : undefined, selectedRowKeys: selected, onChange: (keys) => setSelected(keys as number[]) }}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total: data?.total,
            showSizeChanger: false,
            hideOnSinglePage: true,
            onChange: (p) => setParam('trang', p > 1 ? String(p) : undefined),
          }}
          locale={{
            emptyText: error ? (
              <Empty description={errorMessage(error)} />
            ) : (
              <Empty description={hasFilter ? 'Không có phòng khớp bộ lọc' : 'Tháng này chưa có phòng nào'}>
                {!hasFilter && (
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => openDeal(null)}>
                    Thêm phòng đầu tiên
                  </Button>
                )}
              </Empty>
            ),
          }}
        />
      </Card>
    </>
  )
}
