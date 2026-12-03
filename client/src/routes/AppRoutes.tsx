import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { LoadingState } from '@/components/common/States';
import { PublicOnly, RequireAuth } from './guards';

const LoginPage = lazy(() => import('@/pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/auth/RegisterPage'));
const NotFoundPage = lazy(() => import('@/pages/misc/NotFoundPage'));
const ComingSoonPage = lazy(() => import('@/pages/misc/ComingSoonPage'));
const DashboardPage = lazy(() => import('@/pages/dashboard/DashboardPage'));
const ProjectsPage = lazy(() => import('@/pages/projects/ProjectsPage'));
const ProjectWorkspacePage = lazy(() => import('@/pages/projects/ProjectWorkspacePage'));

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingState className="h-full" />}>
      <Routes>
        <Route element={<PublicOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/projects/:id" element={<ProjectWorkspacePage />} />
            <Route path="/hardware/*" element={<ComingSoonPage />} />
            <Route path="/validation/*" element={<ComingSoonPage />} />
            <Route path="/components/*" element={<ComingSoonPage />} />
            <Route path="/bom" element={<ComingSoonPage />} />
            <Route path="/firmware/*" element={<ComingSoonPage />} />
            <Route path="/testing/*" element={<ComingSoonPage />} />
            <Route path="/pipelines/*" element={<ComingSoonPage />} />
            <Route path="/reports/*" element={<ComingSoonPage />} />
            <Route path="/notifications" element={<ComingSoonPage />} />
            <Route path="/settings" element={<ComingSoonPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
