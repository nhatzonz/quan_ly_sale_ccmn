import { Alert } from 'antd'
import { useMyOverview } from '../../api/business'
import { useMonthParam } from '../../components/MonthPicker'
import { MonthSwitcher } from '../../components/MonthSwitcher'
import { PortalView } from '../../components/PortalView'
import { errorMessage } from '../../utils/form'

/** Trang chủ CTV: chọn tháng, xem phòng và tiền của mình (chỉ phần admin cho xem) */
export function CtvHomePage() {
  const [month, setMonth] = useMonthParam()
  const overview = useMyOverview(month)

  return (
    <>
      <div className="mobile-header-month">
        <MonthSwitcher value={month} onChange={setMonth} />
      </div>
      {overview.error ? (
        <Alert type="error" showIcon title={errorMessage(overview.error)} />
      ) : (
        // key theo tháng: đổi tháng thì bỏ bộ lọc và ô tìm đang gõ
        <PortalView key={month} data={overview.data} loading={overview.isPending} />
      )}
    </>
  )
}
