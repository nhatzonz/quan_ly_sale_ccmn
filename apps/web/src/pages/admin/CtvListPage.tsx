import { useDeferredValue, useEffect, useState } from 'react'
import {
  CrownFilled,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  HomeOutlined,
  KeyOutlined,
  LockOutlined,
  MoreOutlined,
  PlusOutlined,
  SearchOutlined,
  UnlockOutlined,
  UserAddOutlined,
} from '@ant-design/icons'
import {
  App,
  Button,
  Card,
  Dropdown,
  Empty,
  Input,
  Segmented,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useLocation, useNavigate } from 'react-router'
import type { AccountCredentialsDto, CtvDto } from '@ccmn/shared'
import {
  type CtvListFilter,
  useCtvs,
  useDeleteCtv,
  useResetPassword,
  useSetAccountActive,
  useSettings,
  useUpdateCtv,
} from '../../api/hooks'
import { formatPercent } from '../../components/PercentInput'
import { errorMessage } from '../../utils/form'
import { useIsMobile } from '../../utils/responsive'
import { CreateAccountModal, type CredentialsKind, CredentialsModal } from './ctv/AccountModals'
import type { CtvCreatedState } from './CtvFormPage'
import { CtvPreviewModal, CtvViewPolicyModal } from './ctv/CtvViewModals'

type StatusFilter = 'active' | 'inactive' | 'all'

const STATUS_FILTER: Record<StatusFilter, CtvListFilter['active']> = {
  active: true,
  inactive: false,
  all: undefined,
}

/** Danh sách CTV: tìm kiếm, thêm/sửa, bật tắt hoạt động, cấp và quản lý tài khoản */
export function CtvListPage() {
  const { message, modal } = App.useApp()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('active')
  const deferredSearch = useDeferredValue(search.trim())
  const { data: ctvs, isFetching } = useCtvs({ search: deferredSearch, active: STATUS_FILTER[status] })
  const { data: settings } = useSettings()

  const [accountFor, setAccountFor] = useState<CtvDto | null>(null)
  const [policyFor, setPolicyFor] = useState<CtvDto | null>(null)
  const [previewFor, setPreviewFor] = useState<CtvDto | null>(null)
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [credentials, setCredentials] = useState<{
    cred: AccountCredentialsDto
    ctv: CtvDto
    kind: CredentialsKind
  } | null>(null)

  /** Mở lại mật khẩu tạm của CTV chưa kích hoạt để sao chép gửi lại */
  const openResend = (c: CtvDto) => {
    if (c.account?.tempPassword) {
      setCredentials({
        cred: { username: c.account.username, password: c.account.tempPassword },
        ctv: c,
        kind: 'resend',
      })
    }
  }

  /** Dòng mật khẩu tạm của CTV chưa đổi mật khẩu lần đầu */
  const tempPasswordLine = (c: CtvDto) => {
    const a = c.account
    if (!a || !a.active || !a.mustChangePassword) return null
    if (!a.tempPassword) {
      return (
        <span className="temp-pass">
          {a.username} · <Typography.Link onClick={() => confirmReset(c)}>Đặt lại để lấy mật khẩu</Typography.Link>
        </span>
      )
    }
    return (
      <span className="temp-pass">
        {a.username} / <code>{a.tempPassword}</code>
        <Button
          size="small"
          type="link"
          icon={<CopyOutlined />}
          onClick={() => openResend(c)}
          style={{ paddingInline: 4, height: 22 }}
        >
          Gửi lại
        </Button>
      </span>
    )
  }

  // Vừa thêm CTV ở trang thêm: hỏi tạo tài khoản xem luôn
  const location = useLocation()
  const askId = (location.state as CtvCreatedState | null)?.askAccountFor
  useEffect(() => {
    if (!askId || !ctvs) return
    const created = ctvs.find((c) => c.id === askId)
    navigate('.', { replace: true, state: null })
    if (!created) return
    modal.confirm({
      title: `Tạo tài khoản cho ${created.name} luôn?`,
      content: 'CTV dùng tài khoản này để xem phòng và hoa hồng của mình. Có thể tạo sau.',
      okText: 'Tạo tài khoản',
      cancelText: 'Để sau',
      onOk: () => setAccountFor(created),
    })
  }, [askId, ctvs, navigate, modal])

  const updateCtv = useUpdateCtv()
  const deleteCtv = useDeleteCtv()
  const resetPassword = useResetPassword()
  const setAccountActive = useSetAccountActive()

  /** Bật / tắt CTV ngay trên bảng */
  const toggleActive = (ctv: CtvDto, active: boolean) => {
    updateCtv.mutate(
      { id: ctv.id, input: { active } },
      {
        onSuccess: () => message.success(active ? `Đã bật ${ctv.name}` : `Đã tạm ngưng ${ctv.name}`),
        onError: (e) => message.error(errorMessage(e)),
      },
    )
  }

  /** Xác nhận rồi xoá CTV */
  const confirmDelete = (ctv: CtvDto) => {
    modal.confirm({
      title: `Xoá CTV ${ctv.name}?`,
      content: 'CTV sẽ bị ẩn khỏi danh sách và tài khoản bị khoá. Lịch sử phòng của CTV vẫn được giữ.',
      okText: 'Xoá',
      okButtonProps: { danger: true },
      cancelText: 'Huỷ',
      onOk: () =>
        deleteCtv
          .mutateAsync(ctv.id)
          .then(() => message.success(`Đã xoá ${ctv.name}`))
          .catch((e: unknown) => message.error(errorMessage(e))),
    })
  }

  /** Xác nhận rồi đặt lại mật khẩu tạm */
  const confirmReset = (ctv: CtvDto) => {
    modal.confirm({
      title: `Đặt lại mật khẩu cho ${ctv.name}?`,
      content: 'Mật khẩu cũ hết hiệu lực, CTV bị đăng xuất và phải đăng nhập bằng mật khẩu tạm mới.',
      okText: 'Đặt lại',
      cancelText: 'Huỷ',
      onOk: () =>
        resetPassword
          .mutateAsync(ctv.id)
          .then((cred) => setCredentials({ cred, ctv, kind: 'reset' }))
          .catch((e: unknown) => message.error(errorMessage(e))),
    })
  }

  /** Khoá / mở khoá tài khoản */
  const toggleAccount = (ctv: CtvDto, active: boolean) => {
    setAccountActive.mutate(
      { id: ctv.id, active },
      {
        onSuccess: () => message.success(active ? 'Đã mở khoá tài khoản' : 'Đã khoá tài khoản, CTV bị đăng xuất'),
        onError: (e) => message.error(errorMessage(e)),
      },
    )
  }

  const columns: ColumnsType<CtvDto> = [
    {
      title: 'CTV',
      key: 'name',
      fixed: 'left',
      width: 180,
      render: (_, c) => (
        <Space orientation="vertical" size={0}>
          <Space size={6}>
            <Typography.Link strong onClick={() => navigate(`/admin/ctv/${c.id}`)}>
              {c.name}
            </Typography.Link>
            {c.isOwner && (
              <Tooltip title="Chủ nhóm: không nhận hoa hồng CTV">
                <CrownFilled style={{ color: '#d4a017' }} />
              </Tooltip>
            )}
          </Space>
          {c.phone && (
            <Typography.Text type="secondary" copyable={{ text: c.phone }} style={{ fontSize: 13 }}>
              {c.phone}
            </Typography.Text>
          )}
        </Space>
      ),
    },
    {
      title: 'Ngân hàng',
      key: 'bank',
      width: 200,
      render: (_, c) =>
        c.bankAccount ? (
          <Space orientation="vertical" size={0}>
            <Typography.Text copyable={{ text: c.bankAccount }}>{c.bankAccount}</Typography.Text>
            <Typography.Text type="secondary" style={{ fontSize: 13 }}>
              {[c.bankName, c.bankAccountName].filter(Boolean).join(' · ')}
            </Typography.Text>
          </Space>
        ) : (
          <Typography.Text type="secondary">Chưa có</Typography.Text>
        ),
    },
    {
      title: '% trừ',
      key: 'deduction',
      width: 110,
      render: (_, c) =>
        c.isOwner ? (
          <Typography.Text type="secondary">—</Typography.Text>
        ) : c.deductionBps === null ? (
          <Tooltip title="Theo % trừ mặc định trong Cài đặt">
            <Typography.Text type="secondary">
              {settings ? formatPercent(settings.defaultDeductionBps) : ''} (mặc định)
            </Typography.Text>
          </Tooltip>
        ) : (
          <Tag color="blue">{formatPercent(c.deductionBps)}</Tag>
        ),
    },
    {
      title: 'Tài khoản xem',
      key: 'account',
      width: 250,
      render: (_, c) => {
        if (c.isOwner) return <Typography.Text type="secondary">—</Typography.Text>
        if (!c.account) {
          return (
            <Button size="small" icon={<UserAddOutlined />} onClick={() => setAccountFor(c)} disabled={!c.active}>
              Tạo tài khoản
            </Button>
          )
        }
        const a = c.account
        return (
          <Space orientation="vertical" size={2}>
            <Space size={4}>
              {!(a.active && a.mustChangePassword) && <Typography.Text code>{a.username}</Typography.Text>}
              {!a.active ? (
                <Tag color="red">Đã khoá</Tag>
              ) : a.mustChangePassword ? (
                <Tooltip title="CTV chưa đăng nhập lần đầu / chưa đổi mật khẩu tạm">
                  <Tag color="orange">Chờ kích hoạt</Tag>
                </Tooltip>
              ) : (
                <Tag color="green">Hoạt động</Tag>
              )}
            </Space>
            {tempPasswordLine(c) ?? (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {a.lastLoginAt ? `Đăng nhập ${dayjs(a.lastLoginAt).format('DD/MM/YYYY HH:mm')}` : 'Chưa đăng nhập'}
              </Typography.Text>
            )}
          </Space>
        )
      },
    },
    {
      title: 'Hoạt động',
      key: 'active',
      width: 100,
      align: 'center',
      render: (_, c) => (
        <Tooltip title={c.active ? 'Tắt để tạm ngưng CTV (không xoá dữ liệu)' : 'Bật lại CTV'}>
          <Switch
            checked={c.active}
            size="small"
            loading={updateCtv.isPending && updateCtv.variables?.id === c.id}
            onChange={(checked) => toggleActive(c, checked)}
          />
        </Tooltip>
      ),
    },
    {
      key: 'actions',
      width: 56,
      fixed: 'right',
      render: (_, c) => (
        <Dropdown
          trigger={['click']}
          menu={{
            items: [
              { key: 'edit', icon: <EditOutlined />, label: 'Sửa thông tin' },
              { key: 'deals', icon: <HomeOutlined />, label: 'Xem phòng của CTV' },
              { type: 'divider' as const },
              { key: 'policy', icon: <EyeInvisibleOutlined />, label: 'Quyền xem của CTV' },
              { key: 'preview', icon: <EyeOutlined />, label: 'Xem như CTV' },
              ...(c.account
                ? [
                    ...(c.account.mustChangePassword && c.account.tempPassword
                      ? [{ key: 'resend', icon: <CopyOutlined />, label: 'Gửi lại tài khoản' }]
                      : []),
                    { key: 'reset', icon: <KeyOutlined />, label: 'Đặt lại mật khẩu' },
                    c.account.active
                      ? { key: 'lock', icon: <LockOutlined />, label: 'Khoá tài khoản' }
                      : { key: 'unlock', icon: <UnlockOutlined />, label: 'Mở khoá tài khoản' },
                  ]
                : []),
              { type: 'divider' as const },
              { key: 'delete', icon: <DeleteOutlined />, label: 'Xoá CTV', danger: true },
            ],
            onClick: ({ key }) => {
              if (key === 'edit') navigate(`/admin/ctv/${c.id}`)
              if (key === 'deals') navigate(`/admin/phong?ctv=${c.id}`)
              if (key === 'policy') setPolicyFor(c)
              if (key === 'preview') setPreviewFor(c)
              if (key === 'resend') openResend(c)
              if (key === 'reset') confirmReset(c)
              if (key === 'lock') toggleAccount(c, false)
              if (key === 'unlock') toggleAccount(c, true)
              if (key === 'delete') confirmDelete(c)
            },
          }}
        >
          <Button type="text" icon={<MoreOutlined />} aria-label="Thao tác" />
        </Dropdown>
      ),
    },
  ]

  /** Điện thoại: mỗi CTV một thẻ 2 dòng, bấm để sửa, menu ⋮ cho các thao tác khác */
  const mobileColumns: ColumnsType<CtvDto> = [
    {
      key: 'card',
      render: (_, c) => {
        const a = c.account
        return (
          <div onClick={() => navigate(`/admin/ctv/${c.id}`)} style={{ cursor: 'pointer' }}>
            <div className="m-row" style={{ alignItems: 'center' }}>
              <Space size={6}>
                <b style={{ color: '#258255', fontSize: 15 }}>{c.name}</b>
                {c.isOwner && <CrownFilled style={{ color: '#d4a017' }} />}
                {!c.active && <Tag style={{ marginInlineEnd: 0 }}>Tạm ngưng</Tag>}
              </Space>
              {!c.isOwner && (
                <span onClick={(e) => e.stopPropagation()}>
                  {!a ? (
                    <Button
                      size="small"
                      type="link"
                      icon={<UserAddOutlined />}
                      onClick={() => setAccountFor(c)}
                      disabled={!c.active}
                      style={{ paddingInline: 0 }}
                    >
                      Tạo tài khoản
                    </Button>
                  ) : !a.active ? (
                    <Tag color="red" style={{ marginInlineEnd: 0 }}>
                      Đã khoá
                    </Tag>
                  ) : a.mustChangePassword ? (
                    <Tag color="orange" style={{ marginInlineEnd: 0 }}>
                      Chờ kích hoạt
                    </Tag>
                  ) : (
                    <Tag color="green" style={{ marginInlineEnd: 0 }}>
                      {a.username}
                    </Tag>
                  )}
                </span>
              )}
            </div>
            <div className="m-sub">
              {[
                c.phone,
                c.bankAccount && `${c.bankName ?? 'TK'} ${c.bankAccount}`,
                !c.isOwner && c.deductionBps !== null && `trừ ${formatPercent(c.deductionBps)}`,
              ]
                .filter(Boolean)
                .join(' · ') || 'Chưa có SĐT, tài khoản ngân hàng'}
            </div>
            {!c.isOwner && <div onClick={(e) => e.stopPropagation()}>{tempPasswordLine(c)}</div>}
          </div>
        )
      },
    },
    { ...columns[columns.length - 1], fixed: undefined, width: 40 },
  ]

  return (
    <>
      {!isMobile && (
        <div className="page-header">
          <h1>Cộng tác viên</h1>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/admin/ctv/them')}>
            Thêm CTV
          </Button>
        </div>
      )}
      {isMobile && (
        <Button
          type="primary"
          shape="circle"
          className="fab"
          icon={<PlusOutlined />}
          aria-label="Thêm CTV"
          onClick={() => navigate('/admin/ctv/them')}
        />
      )}

      <Card styles={{ body: { padding: 0 } }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: isMobile ? 8 : 12, padding: isMobile ? 10 : 16 }}>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm tên, SĐT, số tài khoản"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ maxWidth: isMobile ? undefined : 360, flex: '1 1 240px' }}
          />
          <Segmented<StatusFilter>
            value={status}
            onChange={setStatus}
            block={isMobile}
            style={isMobile ? { width: '100%' } : undefined}
            options={[
              { value: 'active', label: 'Hoạt động' },
              { value: 'inactive', label: 'Tạm ngưng' },
              { value: 'all', label: 'Tất cả' },
            ]}
          />
        </div>
        <Table<CtvDto>
          rowKey="id"
          columns={isMobile ? mobileColumns : columns}
          showHeader={!isMobile}
          dataSource={ctvs}
          loading={isFetching && !ctvs}
          pagination={false}
          scroll={isMobile ? undefined : { x: 900 }}
          size="middle"
          rowClassName={(c) => (c.active ? '' : 'row-inactive')}
          locale={{
            emptyText: (
              <Empty description={search ? 'Không tìm thấy CTV phù hợp' : 'Chưa có CTV nào'}>
                {!search && (
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/admin/ctv/them')}>
                    Thêm CTV đầu tiên
                  </Button>
                )}
              </Empty>
            ),
          }}
        />
      </Card>

      <CreateAccountModal
        ctv={accountFor}
        onClose={() => setAccountFor(null)}
        onCreated={(cred, ctv) => {
          setAccountFor(null)
          setCredentials({ cred, ctv, kind: 'created' })
        }}
      />
      <CredentialsModal data={credentials} onClose={() => setCredentials(null)} />
      <CtvViewPolicyModal ctv={policyFor} onClose={() => setPolicyFor(null)} />
      <CtvPreviewModal ctv={previewFor} onClose={() => setPreviewFor(null)} />
    </>
  )
}
