import { Alert, Skeleton } from 'antd'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useDeal } from '../../api/business'
import { errorMessage } from '../../utils/form'
import { DealForm } from './deals/DealForm'

/**
 * Trang thêm phòng (/admin/phong/them) và sửa phòng (/admin/phong/:id).
 * ?ctv=id chọn sẵn CTV khi thêm; ?thang= để quay về đúng tháng của danh sách.
 */
export function DealFormPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const dealId = id ? Number(id) : null
  const { data: deal, isPending, error } = useDeal(dealId)

  /** Quay lại danh sách: về trang trước nếu có, không thì mở danh sách phòng */
  const back = () => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1)
    else navigate(`/admin/phong${params.get('thang') ? `?thang=${params.get('thang')}` : ''}`)
  }

  if (dealId !== null && (Number.isNaN(dealId) || error))
    return <Alert type="error" showIcon title={error ? errorMessage(error) : 'Không tìm thấy phòng'} />
  if (dealId !== null && isPending) return <Skeleton active />

  return (
    <DealForm
      key={dealId ?? 'new'}
      deal={deal ?? null}
      defaultCtvId={Number(params.get('ctv')) || undefined}
      onClose={back}
    />
  )
}
