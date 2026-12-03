import { Construction } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { PageHeader } from '@/components/common/PageHeader';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/States';
import { ALL_NAV } from '@/components/layout/navigation';

/** Temporary placeholder for modules delivered in later feature branches. */
export default function ComingSoonPage() {
  const { pathname } = useLocation();
  const nav = ALL_NAV.find((n) => pathname.startsWith(n.to));
  return (
    <>
      <PageHeader title={nav?.label ?? 'Module'} />
      <Card>
        <EmptyState icon={<Construction />} title="Module in development" description="This module is being delivered in an upcoming feature branch." />
      </Card>
    </>
  );
}
