import { useState } from 'react'
import { PlusOutlined, SearchOutlined } from '@ant-design/icons'
import { Alert, App, Button, Card, Empty, Input, Skeleton } from 'antd'
import dayjs from 'dayjs'
import { formatVND, normalizeSearchText, parseRoomMessage, todayDateOnly, type ViewingDto } from '@ccmn/shared'
import { useDeleteViewing, useViewings } from '../api/viewings'
import { ContactButtons } from '../components/ContactButtons'
import { ViewingModal } from '../components/ViewingModal'
import { HeaderPortal } from '../layouts/HeaderSlot'
import { errorMessage } from '../utils/form'
import { useIsMobile } from '../utils/responsive'

type Tab = 'ALL' | 'TODAY' | 'NEXT' | 'PAST'

const TABS: Array<{ key: Tab; label: string }> = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'TODAY', label: 'Hôm nay' },
  { key: 'NEXT', label: 'Sắp tới' },
  { key: 'PAST', label: 'Đã qua' },
]

/** Lịch hẹn thuộc nhóm nào so với hôm nay */
function tabOf(v: ViewingDto, today: string): Exclude<Tab, 'ALL'> {
  if (v.viewDate === today) return 'TODAY'
  return v.viewDate > today ? 'NEXT' : 'PAST'
}

/** Tiêu đề của một ngày, ví dụ "Hôm nay · 13/12" */
function dayLabel(date: string, today: string): string {
  const d = dayjs(date)
  const diff = d.diff(dayjs(today), 'day')
  const text = d.format(d.year() === dayjs(today).year() ? 'DD/MM' : 'DD/MM/YYYY')
  const name = diff === 0 ? 'Hôm nay' : diff === 1 ? 'Ngày mai' : diff === -1 ? 'Hôm qua' : diff < 0 ? 'Đã qua' : ''
  return [name, text].filter(Boolean).join(' · ')
}

/** Một khách hẹn: thông tin đọc được từ tin nhắn, không đọc được địa chỉ thì hiện nguyên tin */
function ViewingRow({ viewing: v, onOpen }: { viewing: ViewingDto; onOpen: () => void }) {
  const room = parseRoomMessage(v.rawMessage)
  const phone = room.customerPhones[0]
  const info = [
    room.price !== null && `Giá ${formatVND(room.price)}`,
    room.customerPhones.join(', '),
    room.customerName,
  ].filter(Boolean)
  return (
    <div className="viewing-row">
      <button type="button" className="viewing-main" onClick={onOpen}>
        {room.address ? (
          <>
            <b>
              {room.roomCode && <span className="deal-mini-code">{room.roomCode} · </span>}
              {room.address}
            </b>
            {room.viewTimeText && <span className="viewing-time">Xem: {room.viewTimeText}</span>}
            {info.length > 0 && <span className="m-sub">{info.join(' · ')}</span>}
          </>
        ) : (
          <span className="viewing-raw">{v.rawMessage}</span>
        )}
        {v.note && <span className="viewing-note">{v.note}</span>}
      </button>
      {phone && <ContactButtons phone={phone} />}
    </div>
  )
}

/** Danh sách khách hẹn xem phòng của người đang đăng nhập, xếp theo ngày: hôm nay, sắp tới, đã qua */
function Viewings({ inHeader }: { /** Đặt ô tìm kiếm trên header (khung admin) */ inHeader: boolean }) {
  const { message, modal } = App.useApp()
  const isMobile = useIsMobile()
  const { data, error } = useViewings()
  const remove = useDeleteViewing()
  const [tab, setTab] = useState<Tab>('ALL')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<{ viewing: ViewingDto | null } | null>(null)
  const today = todayDateOnly()

  const words = normalizeSearchText(search).split(' ').filter(Boolean)
  const found = (data ?? []).filter((v) => {
    const haystack = normalizeSearchText(v.rawMessage, v.note)
    // SĐT trong tin có thể viết "033.8274.384": tìm thêm theo số đã chuẩn hoá
    const phones = words.length ? parseRoomMessage(v.rawMessage).customerPhones.join(' ') : ''
    return words.every((w) => haystack.includes(w) || phones.includes(w))
  })
  const count = (key: Tab) => found.filter((v) => key === 'ALL' || tabOf(v, today) === key).length
  // Nhóm đang chọn hết khách (vừa xoá) thì quay về Tất cả
  const activeTab = count(tab) > 0 ? tab : 'ALL'

  // Hôm nay trước, rồi ngày sắp tới gần nhất, cuối cùng là ngày đã qua (mới nhất trước)
  const days = new Map<string, ViewingDto[]>()
  for (const v of found) {
    if (activeTab !== 'ALL' && tabOf(v, today) !== activeTab) continue
    days.set(v.viewDate, [...(days.get(v.viewDate) ?? []), v])
  }
  const dates = [...days.keys()].sort()
  const ordered = [...dates.filter((d) => d >= today), ...dates.filter((d) => d < today).reverse()]

  const confirmDelete = (v: ViewingDto) => {
    const room = parseRoomMessage(v.rawMessage)
    modal.confirm({
      title: 'Xoá khách hẹn này?',
      content: [room.roomCode, room.address].filter(Boolean).join(' · ') || v.rawMessage.slice(0, 120),
      okText: 'Xoá',
      okButtonProps: { danger: true },
      cancelText: 'Đóng',
      onOk: () =>
        remove.mutateAsync(v.id).then(
          () => {
            message.success('Đã xoá')
            setEditing(null)
          },
          (e) => message.error(errorMessage(e)),
        ),
    })
  }

  const add = () => setEditing({ viewing: null })
  const tools = (
    <div className="header-tools">
      <Input
        allowClear
        prefix={<SearchOutlined />}
        placeholder="Tìm phòng, SĐT, ghi chú"
        value={search}
        className="header-search"
        onChange={(e) => setSearch(e.target.value)}
      />
      {!isMobile && (
        <Button type="primary" icon={<PlusOutlined />} onClick={add}>
          Thêm khách hẹn
        </Button>
      )}
    </div>
  )

  return (
    <div className="viewings">
      {inHeader ? <HeaderPortal>{tools}</HeaderPortal> : <div className="viewing-tools">{tools}</div>}
      {isMobile && (
        <Button
          type="primary"
          shape="circle"
          className="fab"
          icon={<PlusOutlined />}
          aria-label="Thêm khách hẹn"
          onClick={add}
        />
      )}

      {error && <Alert type="error" showIcon title={errorMessage(error)} style={{ marginBottom: 12 }} />}
      {!error && !data && <Skeleton active />}
      {data && (
        <>
          <div className="viewing-tabs">
            {TABS.filter((t) => t.key === 'ALL' || t.key === 'TODAY' || count(t.key) > 0).map((t) => (
              <Button
                key={t.key}
                shape="round"
                type={activeTab === t.key ? 'primary' : 'default'}
                disabled={t.key !== 'ALL' && count(t.key) === 0}
                onClick={() => setTab(t.key)}
              >
                {t.label} <b style={{ marginLeft: 4 }}>{count(t.key)}</b>
              </Button>
            ))}
          </div>
          <Card styles={{ body: { padding: 0 } }}>
            {ordered.length === 0 && (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={words.length ? 'Không có khách hẹn nào khớp' : 'Chưa có khách hẹn xem nào'}
                style={{ padding: 24, margin: 0 }}
              >
                {!words.length && (
                  <Button type="primary" icon={<PlusOutlined />} onClick={add}>
                    Thêm khách hẹn
                  </Button>
                )}
              </Empty>
            )}
            {ordered.map((date) => (
              <section key={date}>
                <h2 className={`viewing-day${date === today ? ' is-today' : date < today ? ' is-past' : ''}`}>
                  {dayLabel(date, today)}
                  <span>{days.get(date)!.length} khách</span>
                </h2>
                {days.get(date)!.map((v) => (
                  <ViewingRow key={v.id} viewing={v} onOpen={() => setEditing({ viewing: v })} />
                ))}
              </section>
            ))}
          </Card>
        </>
      )}
      {editing && <ViewingModal viewing={editing.viewing} onDelete={confirmDelete} onClose={() => setEditing(null)} />}
    </div>
  )
}

/** Khách hẹn xem của admin (/admin/khach-hen) */
export function AdminViewingsPage() {
  return <Viewings inHeader />
}

/** Khách hẹn xem của CTV (/ctv/khach-hen) */
export function CtvViewingsPage() {
  return <Viewings inHeader={false} />
}
