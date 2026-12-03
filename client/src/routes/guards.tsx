import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/context';
import { LogoMark } from '@/components/layout/Logo';
import { Spinner } from '@/components/common/States';

function FullScreenLoader() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3" role="status">
      <LogoMark className="size-10" />
      <Spinner />
      <span className="sr-only">Loading EmbedFlow</span>
    </div>
  );
}

export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullScreenLoader />;
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

export function PublicOnly() {
  const { status } = useAuth();
  if (status === 'loading') return <FullScreenLoader />;
  if (status === 'authenticated') return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
