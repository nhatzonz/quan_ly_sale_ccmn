import { useMemo, useState } from 'react'
import { InboxOutlined } from '@ant-design/icons'
import {
  Alert,
  App,
  AutoComplete,
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Result,
  Row,
  Segmented,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
  Upload,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs, { type Dayjs } from 'dayjs'
import { useNavigate } from 'react-router'
import { formatVND, type ImportResultDto, type ImportRowDto, type ImportRowStatus } from '@ccmn/shared'
import { useCtvs } from '../../api/hooks'
import { useImportExcel } from '../../api/business'
import { formatPercent } from '../../components/PercentInput'
import { StatusTag } from '../../components/StatusTag'
import { errorMessage } from '../../utils/form'

const ROW_STATUS: Record<ImportRowStatus, { color: string; label: string }> = {
  ok: { color: 'green', label: 'Sẽ nhập' },
  error: { color: 'red', label: 'Lỗi' },
  duplicate: { color: 'default', label: 'Đã có' },
}

/** Ngày 1 của tháng ghi trong tên file, ví dụ "... - T11_2026.xlsx" -> 01/11/2026. Không có thì null */
function monthFromFileName(name: string): Dayjs | null {
  const m = /(?:^|[^a-z0-9])T(0?[1-9]|1[0-2])[^0-9a-z](20\d{2})(?!\d)/i.exec(name)
  return m ? dayjs(`${m[2]}-${m[1].padStart(2, '0')}-01`) : null
}

/**
 * Nhập dữ liệu từ file Excel cũ (sheet "Danh sách phòng").
 * Luôn xem trước, chỉ ghi khi bấm xác nhận. Nhập lại cùng file không bị trùng.
 */
export function ImportPage() {
  const { message, modal } = App.useApp()
  const navigate = useNavigate()
  const { data: ctvs = [] } = useCtvs()
  const run = useImportExcel()
  const [file, setFile] = useState<File | null>(null)
  const [fallbackDate, setFallbackDate] = useState<Dayjs>(dayjs().startOf('month'))
  const [ownerName, setOwnerName] = useState(ctvs.find((c) => c.isOwner)?.name ?? '')
  const [preview, setPreview] = useState<ImportResultDto | null>(null)
  const [done, setDone] = useState<ImportResultDto | null>(null)
  const [show, setShow] = useState<ImportRowStatus | 'all'>('all')

  /** Gửi file: xem trước hoặc nhập thật */
  const send = (dryRun: boolean) => {
    if (!file) return
    run.mutate(
      { file, fallbackDate: fallbackDate.format('YYYY-MM-DD'), ownerName: ownerName.trim() || null, dryRun },
      {
        onSuccess: (r) => {
          if (dryRun) {
            setPreview(r)
            setShow(r.errorCount > 0 ? 'error' : 'all')
          } else {
            setDone(r)
            setPreview(null)
          }
        },
        onError: (e) => message.error(errorMessage(e)),
      },
    )
  }

  const rows = useMemo(
    () => (preview?.rows ?? []).filter((r) => show === 'all' || r.status === show),
    [preview, show],
  )

  const columns: ColumnsType<ImportRowDto> = [
    { title: 'Dòng', dataIndex: 'row', width: 60 },
    {
      title: 'Kết quả',
      dataIndex: 'status',
      width: 100,
      render: (s: ImportRowStatus, r) => (
        <Tooltip title={r.message}>
          <Tag color={ROW_STATUS[s].color}>{ROW_STATUS[s].label}</Tag>
        </Tooltip>
      ),
    },
    { title: 'CTV', dataIndex: 'ctvName', width: 90 },
    {
      title: 'Phòng',
      dataIndex: 'address',
      render: (v: string | null, r) => (
        <>
          {v ?? <Typography.Text type="secondary">—</Typography.Text>}
          {r.message && (
            <div style={{ fontSize: 12, color: r.status === 'error' ? '#cf1322' : '#d48806' }}>{r.message}</div>
          )}
        </>
      ),
    },
    {
      title: 'Ngày xem',
      dataIndex: 'viewDate',
      width: 100,
      render: (v: string | null, r) =>
        v ? (
          <span style={{ color: r.viewDateGuessed ? '#d48806' : undefined }}>
            {dayjs(v).format('DD/MM')}
            {r.viewDateGuessed && <Tooltip title="Tin nhắn không ghi ngày, dùng ngày dự phòng"> *</Tooltip>}
          </span>
        ) : (
          '—'
        ),
    },
    { title: 'Trạng thái', dataIndex: 'dealStatus', width: 100, render: (v) => (v ? <StatusTag status={v} /> : '—') },
    { title: 'Giá', dataIndex: 'price', align: 'right', width: 100, render: (v: number | null) => (v ? formatVND(v) : '—') },
    { title: '%', dataIndex: 'rateBps', align: 'right', width: 60, render: (v: number | null) => (v ? formatPercent(v) : '') },
    { title: 'HH nhận về', dataIndex: 'grossCommission', align: 'right', width: 100, render: (v: number) => formatVND(v) },
    { title: 'HH CTV', dataIndex: 'ctvCommission', align: 'right', width: 90, render: (v: number) => formatVND(v) },
    { title: 'Thưởng', dataIndex: 'bonus', align: 'right', width: 80, render: (v: number) => (v ? formatVND(v) : '') },
    {
      title: 'Thu / Trả',
      key: 'flags',
      width: 110,
      render: (_, r) => (
        <Space size={2}>
          {r.received && <Tag color="blue">Đã nhận HH</Tag>}
          {r.transferred && <Tag color="green">Đã trả</Tag>}
        </Space>
      ),
    },
  ]

  if (done) {
    return (
      <Card>
        <Result
          status="success"
          title={`Đã nhập ${done.imported} phòng`}
          subTitle={[
            done.newCtvNames.length > 0 && `Tạo mới ${done.newCtvNames.length} CTV: ${done.newCtvNames.join(', ')}`,
            done.payoutsCreated > 0 && `Tạo ${done.payoutsCreated} đợt thanh toán cho phòng đã chuyển HH`,
            done.duplicateCount > 0 && `Bỏ qua ${done.duplicateCount} phòng đã có`,
          ]
            .filter(Boolean)
            .join('. ')}
          extra={[
            <Button key="d" type="primary" onClick={() => navigate('/admin/tong-quan')}>
              Xem tổng quan
            </Button>,
            <Button key="p" onClick={() => navigate('/admin/phong')}>
              Xem danh sách phòng
            </Button>,
            <Button
              key="a"
              onClick={() => {
                setDone(null)
                setFile(null)
              }}
            >
              Nhập file khác
            </Button>,
          ]}
        />
      </Card>
    )
  }

  return (
    <>
      <div className="page-header">
        <h1>Nhập từ Excel cũ</h1>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[24, 16]}>
          <Col xs={24} md={12}>
            <Upload.Dragger
              accept=".xlsx"
              maxCount={1}
              beforeUpload={(f) => {
                setFile(f)
                const month = monthFromFileName(f.name)
                if (month) setFallbackDate(month)
                setPreview(null)
                return false
              }}
              onRemove={() => {
                setFile(null)
                setPreview(null)
              }}
              fileList={file ? [{ uid: '1', name: file.name, status: 'done' }] : []}
            >
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">Bấm hoặc kéo file .xlsx vào đây</p>
              <p className="ant-upload-hint">File có sheet “Danh sách phòng” như file hoa hồng đang dùng</p>
            </Upload.Dragger>
          </Col>
          <Col xs={24} md={12}>
            <Form layout="vertical">
              <Form.Item
                label="Ngày xem dự phòng"
                extra="Dùng cho dòng mà tin nhắn không ghi ngày xem (đánh dấu * trong bảng). Thường chọn ngày 1 của tháng trong file."
              >
                <DatePicker value={fallbackDate} onChange={(d) => d && setFallbackDate(d)} format="DD/MM/YYYY" allowClear={false} />
              </Form.Item>
              <Form.Item label="Tên chủ nhóm trong file" extra="Phòng của chủ nhóm không tính HH CTV">
                <AutoComplete
                  value={ownerName}
                  onChange={setOwnerName}
                  options={[...new Set([...(preview?.ctvNames ?? []), ...ctvs.map((c) => c.name)])].map((value) => ({ value }))}
                  placeholder="Ví dụ: Nhất"
                  style={{ maxWidth: 240 }}
                />
              </Form.Item>
              <Button type="primary" disabled={!file} loading={run.isPending && run.variables?.dryRun} onClick={() => send(true)}>
                Xem trước
              </Button>
            </Form>
          </Col>
        </Row>
      </Card>

      {preview && (
        <Card
          title="Kết quả xem trước (chưa ghi gì)"
          extra={
            <Button
              type="primary"
              disabled={preview.okCount === 0}
              loading={run.isPending && run.variables?.dryRun === false}
              onClick={() =>
                modal.confirm({
                  title: `Nhập ${preview.okCount} phòng?`,
                  content: [
                    preview.newCtvNames.length > 0 && `Sẽ tạo ${preview.newCtvNames.length} CTV mới: ${preview.newCtvNames.join(', ')}.`,
                    preview.errorCount > 0 && `${preview.errorCount} dòng lỗi sẽ bị bỏ qua.`,
                  ]
                    .filter(Boolean)
                    .join(' '),
                  okText: 'Nhập',
                  cancelText: 'Huỷ',
                  onOk: () => send(false),
                })
              }
            >
              Nhập {preview.okCount} phòng
            </Button>
          }
          styles={{ body: { padding: 0 } }}
        >
          <div style={{ padding: 16 }}>
            <Row gutter={16}>
              <Col xs={8} sm={6}>
                <Statistic title="Sẽ nhập" value={preview.okCount} styles={{ content: { color: '#237804' } }} />
              </Col>
              <Col xs={8} sm={6}>
                <Statistic title="Lỗi" value={preview.errorCount} styles={{ content: { color: preview.errorCount ? '#cf1322' : undefined } }} />
              </Col>
              <Col xs={8} sm={6}>
                <Statistic title="Đã có (bỏ qua)" value={preview.duplicateCount} />
              </Col>
            </Row>
            {preview.newCtvNames.length > 0 && (
              <Alert
                type="info"
                showIcon
                style={{ marginTop: 12 }}
                title={`CTV chưa có sẽ được tạo mới: ${preview.newCtvNames.join(', ')}`}
              />
            )}
            <Segmented
              style={{ marginTop: 12 }}
              value={show}
              onChange={setShow}
              options={[
                { value: 'all', label: `Tất cả (${preview.rows.length})` },
                { value: 'ok', label: `Sẽ nhập (${preview.okCount})` },
                { value: 'error', label: `Lỗi (${preview.errorCount})` },
                { value: 'duplicate', label: `Đã có (${preview.duplicateCount})` },
              ]}
            />
          </div>
          <Table<ImportRowDto>
            rowKey="row"
            size="small"
            columns={columns}
            dataSource={rows}
            pagination={{ pageSize: 50, hideOnSinglePage: true }}
            scroll={{ x: 1200 }}
          />
        </Card>
      )}
    </>
  )
}
