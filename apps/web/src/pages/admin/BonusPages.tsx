import { useState } from 'react'
import { GiftOutlined, PlusOutlined, RightOutlined } from '@ant-design/icons'
import { Alert, Button, Card, Empty, Skeleton, Tag } from 'antd'
import dayjs from 'dayjs'
import { formatMonthVN, formatVND, type CompanyBonusDto, type ExtraBonusDto } from '@ccmn/shared'
import { useCompanyBonuses, useExtraBonuses } from '../../api/business'
import { CompanyBonusModal } from '../../components/CompanyBonusModal'
import { ExtraBonusModal } from '../../components/ExtraBonusModal'
import { useMonthParam } from '../../components/MonthPicker'
import { MonthSwitcher } from '../../components/MonthSwitcher'
import { SumCard } from '../../components/SumCard'
import { HeaderPortal } from '../../layouts/HeaderSlot'
import { errorMessage } from '../../utils/form'
import { useIsMobile } from '../../utils/responsive'

interface BonusRow {
  id: number
  title: string
  note: string | null
  amount: number
  /** Ngày chuyển / nhận. null = chưa */
  date: string | null
}

interface ListProps {
  title: string
  hint: string
  month: string
  setMonth: (month: string) => void
  /** Nhãn đã xong / chưa xong, ví dụ "Đã chuyển", "Chưa chuyển" */
  doneLabel: string
  waitingLabel: string
  rows: BonusRow[] | undefined
  error: Error | null
  onAdd: () => void
  onOpen: (id: number) => void
}

/** Danh sách các khoản thưởng của một tháng, dùng chung cho thưởng CTV và thưởng công ty */
function BonusList(p: ListProps) {
  const isMobile = useIsMobile()
  const total = (p.rows ?? []).reduce((s, r) => s + r.amount, 0)
  const done = (p.rows ?? []).reduce((s, r) => s + (r.date ? r.amount : 0), 0)
  return (
    <>
      {isMobile ? (
        <div className="mobile-header-month">
          <MonthSwitcher value={p.month} onChange={p.setMonth} />
        </div>
      ) : (
        <HeaderPortal>
          <div className="header-tools">
            <h1 className="header-title">{p.title}</h1>
            <MonthSwitcher value={p.month} onChange={p.setMonth} />
          </div>
        </HeaderPortal>
      )}

      {p.error && <Alert type="error" showIcon title={errorMessage(p.error)} style={{ marginBottom: 16 }} />}
      {!p.error && !p.rows && <Skeleton active />}
      {p.rows && (
        <>
          <div className="sum-grid">
            <SumCard
              group={{
                title: formatMonthVN(p.month),
                note: p.hint,
                accent: 'green',
                cells: [
                  { title: 'Tổng thưởng', value: total, tone: 'plain' },
                  { title: p.doneLabel, value: done, tone: 'good' },
                  { title: p.waitingLabel, value: total - done, tone: 'warn' },
                ],
              }}
            />
          </div>
          <Card
            size={isMobile ? 'small' : undefined}
            title={`${p.rows.length} khoản`}
            extra={
              <Button type="primary" icon={<PlusOutlined />} onClick={p.onAdd}>
                Thêm thưởng
              </Button>
            }
            styles={{ body: { padding: isMobile ? '0 12px' : '0 24px' } }}
          >
            {p.rows.length === 0 && (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Tháng này chưa có khoản thưởng nào"
                style={{ padding: 16 }}
              />
            )}
            {p.rows.map((r) => (
              <button key={r.id} type="button" className="pay-deal pay-bonus" onClick={() => p.onOpen(r.id)}>
                <span className="pay-deal-info">
                  <b>
                    <GiftOutlined /> {r.title} <RightOutlined style={{ fontSize: 10 }} />
                  </b>
                  {r.note && <span className="m-sub">{r.note}</span>}
                </span>
                <span className="pay-deal-total">
                  <b className="money">{formatVND(r.amount)}</b>
                  {r.date ? (
                    <Tag color="green">
                      {p.doneLabel} {dayjs(r.date).format('DD/MM')}
                    </Tag>
                  ) : (
                    <Tag color="orange">{p.waitingLabel}</Tag>
                  )}
                </span>
              </button>
            ))}
          </Card>
        </>
      )}
    </>
  )
}

/** Thưởng CTV (/admin/thuong-ctv): các khoản thưởng ngoài bạn thưởng riêng cho CTV trong tháng */
export function CtvBonusPage() {
  const [month, setMonth] = useMonthParam()
  const { data, error } = useExtraBonuses({ month })
  const [editing, setEditing] = useState<{ bonus: ExtraBonusDto | null } | null>(null)
  return (
    <>
      <BonusList
        title="Thưởng CTV"
        hint="Thưởng ngoài, trừ vào lãi"
        month={month}
        setMonth={setMonth}
        doneLabel="Đã chuyển"
        waitingLabel="Chưa chuyển"
        rows={data?.map((b) => ({ id: b.id, title: b.ctvName, note: b.note, amount: b.amount, date: b.paidAt }))}
        error={error}
        onAdd={() => setEditing({ bonus: null })}
        onOpen={(id) => setEditing({ bonus: data?.find((b) => b.id === id) ?? null })}
      />
      {editing && <ExtraBonusModal bonus={editing.bonus} month={month} onClose={() => setEditing(null)} />}
    </>
  )
}

/** Thưởng công ty (/admin/thuong-cong-ty): các khoản công ty thưởng bạn trong tháng */
export function CompanyBonusPage() {
  const [month, setMonth] = useMonthParam()
  const { data, error } = useCompanyBonuses(month)
  const [editing, setEditing] = useState<{ bonus: CompanyBonusDto | null } | null>(null)
  return (
    <>
      <BonusList
        title="Thưởng công ty"
        hint="Công ty thưởng bạn, cộng vào lãi"
        month={month}
        setMonth={setMonth}
        doneLabel="Đã nhận"
        waitingLabel="Chưa nhận"
        rows={data?.map((b) => ({
          id: b.id,
          title: 'Thưởng công ty',
          note: b.note,
          amount: b.amount,
          date: b.receivedAt,
        }))}
        error={error}
        onAdd={() => setEditing({ bonus: null })}
        onOpen={(id) => setEditing({ bonus: data?.find((b) => b.id === id) ?? null })}
      />
      {editing && <CompanyBonusModal bonus={editing.bonus} month={month} onClose={() => setEditing(null)} />}
    </>
  )
}
