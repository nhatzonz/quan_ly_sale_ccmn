import { DatePicker, Form, Segmented } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { MoneyInput } from './MoneyInput'

/** Các ô dùng chung của form thưởng: tháng, số tiền, trạng thái kèm ngày */
export interface BonusFieldValues {
  month: string
  amount: number
  done: 'no' | 'yes'
  date: Dayjs
}

interface Props {
  monthHint: string
  /** Nhãn trạng thái chưa xong / đã xong, ví dụ "Chưa chuyển", "Đã chuyển" */
  doneLabels: [string, string]
  dateLabel: string
}

/** Tháng tính thưởng, số tiền, trạng thái. Đặt bên trong Form */
export function BonusFields({ monthHint, doneLabels, dateLabel }: Props) {
  const done = Form.useWatch('done')
  return (
    <>
      <Form.Item name="month" label="Tính cho tháng" extra={monthHint}>
        <MonthField />
      </Form.Item>
      <Form.Item name="amount" label="Số tiền" rules={[{ required: true, message: 'Nhập số tiền, ví dụ 1tr3' }]}>
        <MoneyInput placeholder="1tr3 hoặc 1.300.000" smallNumberAsMillion />
      </Form.Item>
      <Form.Item name="done" label="Trạng thái" style={{ marginBottom: done === 'yes' ? 8 : undefined }}>
        <Segmented
          block
          options={[
            { value: 'no', label: doneLabels[0] },
            { value: 'yes', label: doneLabels[1] },
          ]}
        />
      </Form.Item>
      <Form.Item name="date" label={dateLabel} hidden={done !== 'yes'}>
        <DatePicker format="DD/MM/YYYY" allowClear={false} inputReadOnly style={{ width: '100%' }} />
      </Form.Item>
    </>
  )
}

/** Ô chọn tháng trong form (Form.Item truyền value, onChange vào) */
function MonthField({ value = '', onChange = () => undefined }: { value?: string; onChange?: (m: string) => void }) {
  return (
    <DatePicker
      picker="month"
      allowClear={false}
      inputReadOnly
      format="[Tháng] MM/YYYY"
      value={dayjs(`${value}-01`)}
      onChange={(d) => d && onChange(d.format('YYYY-MM'))}
      style={{ width: '100%' }}
    />
  )
}
