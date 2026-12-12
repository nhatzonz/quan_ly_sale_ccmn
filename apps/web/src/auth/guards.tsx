import { useEffect, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button, Result, Spin } from 'antd'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import type { Role } from '@ccmn/shared'
import { MUST_CHANGE_PASSWORD_CODE, onAuthError } from '../api/client'
import { queryKeys, useMe } from '../api/hooks'

const CHANGE_PASSWORD_PATH = '/doi-mat-khau'

/** Màn hình chờ khi đang tải */
export function FullPageSpin() {
  return (
    <div className="full-center">
      <Spin size="large" />
    </div>
  )
}

/**
 * Bắt buộc đăng nhập cho các trang con.
 * Hết phiên thì về trang đăng nhập; chưa đổi mật khẩu tạm thì sang trang đổi mật khẩu.
 */
export function RequireAuth() {
  const { data: me, isPending, isError, refetch } = useMe()
  const location = useLocation()
  const navigate = useNavigate()
  const qc = useQueryClient()

  // Server báo hết phiên hoặc phải đổi mật khẩu khi đang dùng
  useEffect(
    () =>
      onAuthError((error) => {
        if (error.code === MUST_CHANGE_PASSWORD_CODE) {
          void qc.invalidateQueries({ queryKey: queryKeys.me })
          navigate(CHANGE_PASSWORD_PATH, { replace: true })
          return
        }
        qc.clear()
        qc.setQueryData(queryKeys.me, null)
      }),
    [navigate, qc],
  )

  if (isPending) return <FullPageSpin />
  if (isError) {
    return (
      <Result
        status="warning"
        title="Không kết nối được máy chủ"
        extra={<Button onClick={() => void refetch()}>Thử lại</Button>}
      />
    )
  }
  if (!me) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (me.mustChangePassword && location.pathname !== CHANGE_PASSWORD_PATH) {
    return <Navigate to={CHANGE_PASSWORD_PATH} replace />
  }
  return <Outlet />
}

/** Chỉ cho vai trò được chỉ định, vai trò khác chuyển về trang chủ của họ */
export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { data: me } = useMe()
  if (me?.role !== role) return <Navigate to="/" replace />
  return children
}

/** Trang chủ theo vai trò: admin -> /admin, CTV -> /ctv */
export function HomeRedirect() {
  const { data: me } = useMe()
  return <Navigate to={me?.role === 'ADMIN' ? '/admin' : '/ctv'} replace />
}
