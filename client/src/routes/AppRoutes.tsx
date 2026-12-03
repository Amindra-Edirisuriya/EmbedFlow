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
const HardwarePage = lazy(() => import('@/pages/hardware/HardwarePage'));
const DesignDetailPage = lazy(() => import('@/pages/hardware/DesignDetailPage'));
const ValidationPage = lazy(() => import('@/pages/validation/ValidationPage'));
const ValidationDetailPage = lazy(() => import('@/pages/validation/ValidationDetailPage'));
const ComponentsPage = lazy(() => import('@/pages/components/ComponentsPage'));
const ComponentDetailPage = lazy(() => import('@/pages/components/ComponentDetailPage'));
const BomPage = lazy(() => import('@/pages/bom/BomPage'));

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
            <Route path="/hardware" element={<HardwarePage />} />
            <Route path="/hardware/:id" element={<DesignDetailPage />} />
            <Route path="/validation" element={<ValidationPage />} />
            <Route path="/validation/:id" element={<ValidationDetailPage />} />
            <Route path="/components" element={<ComponentsPage />} />
            <Route path="/components/:id" element={<ComponentDetailPage />} />
            <Route path="/bom" element={<BomPage />} />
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
