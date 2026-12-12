import { Alert, Typography } from 'antd'
import { useMe } from '../../api/hooks'
import { useMyOverview } from '../../api/business'
import { MonthPicker, useMonthParam } from '../../components/MonthPicker'
import { PortalView } from '../../components/PortalView'
import { errorMessage } from '../../utils/form'

/** Trang chủ CTV: chọn tháng, xem phòng và tiền của mình (chỉ phần admin cho xem) */
export function CtvHomePage() {
  const { data: me } = useMe()
  const [month, setMonth] = useMonthParam()
  const overview = useMyOverview(month)

  return (
    <>
      <div className="page-header" style={{ marginBottom: 12 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          Xin chào {me?.displayName}
        </Typography.Title>
        <MonthPicker value={month} onChange={setMonth} />
      </div>
      {overview.error ? (
        <Alert type="error" showIcon title={errorMessage(overview.error)} />
      ) : (
        <PortalView data={overview.data} loading={overview.isPending} />
      )}
    </>
  )
}
