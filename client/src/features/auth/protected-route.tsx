import { Navigate, Outlet, useLocation } from 'react-router-dom'
import type { UserRole } from '@/features/auth/auth-context'
import { useAuth } from '@/features/auth/use-auth'

interface ProtectedRouteProps {
  allowedRoles?: UserRole[]
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { status, user } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <div className="mx-auto flex w-full max-w-2xl items-center justify-center px-4 py-24 text-sm text-muted-foreground">
        Checking your session…
      </div>
    )
  }

  if (status === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return <Navigate to="/account" replace />
  }

  return <Outlet />
}
