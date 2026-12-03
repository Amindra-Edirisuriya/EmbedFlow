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
const FirmwarePage = lazy(() => import('@/pages/firmware/FirmwarePage'));
const FirmwareDetailPage = lazy(() => import('@/pages/firmware/FirmwareDetailPage'));
const BuildDetailPage = lazy(() => import('@/pages/firmware/BuildDetailPage'));
const TestingPage = lazy(() => import('@/pages/testing/TestingPage'));
const SuiteDetailPage = lazy(() => import('@/pages/testing/SuiteDetailPage'));
const TestRunPage = lazy(() => import('@/pages/testing/TestRunPage'));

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
            <Route path="/firmware" element={<FirmwarePage />} />
            <Route path="/firmware/builds" element={<Navigate to="/firmware" replace />} />
            <Route path="/firmware/builds/:id" element={<BuildDetailPage />} />
            <Route path="/firmware/:id" element={<FirmwareDetailPage />} />
            <Route path="/testing" element={<TestingPage />} />
            <Route path="/testing/suites" element={<Navigate to="/testing" replace />} />
            <Route path="/testing/suites/:id" element={<SuiteDetailPage />} />
            <Route path="/testing/runs" element={<Navigate to="/testing" replace />} />
            <Route path="/testing/runs/:id" element={<TestRunPage />} />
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
