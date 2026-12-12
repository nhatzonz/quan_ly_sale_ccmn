import { Tag } from 'antd'
import { DEAL_STATUS_LABEL, DEAL_STATUSES, type DealStatus } from '@ccmn/shared'

/** Màu theo trạng thái phòng */
export const STATUS_COLOR: Record<DealStatus, string> = {
  CHO_CHOT: 'gold',
  DA_CHOT: 'green',
  KHONG_CHOT: 'default',
  BO_COC: 'red',
}

/** Danh sách lựa chọn trạng thái cho Select */
export const STATUS_OPTIONS = DEAL_STATUSES.map((s) => ({ value: s, label: DEAL_STATUS_LABEL[s] }))

/** Nhãn trạng thái phòng có màu */
export function StatusTag({ status }: { status: DealStatus }) {
  return (
    <Tag color={STATUS_COLOR[status]} style={{ marginInlineEnd: 0 }}>
      {DEAL_STATUS_LABEL[status]}
    </Tag>
  )
}
