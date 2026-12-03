import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ArrowLeft, FileSearch } from 'lucide-react';
import { useBreadcrumbLabel } from '@/components/layout/breadcrumbs';
import { pollWhile } from '@/hooks/usePolling';
import { qk } from '@/services/queryKeys';
import { validationsService } from '@/services/validations.service';
import type { ValidationRun } from '@/types';
import { validationType } from '@/utils/labels';
import { Button } from '@/components/common/Button';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryState } from '@/components/common/States';
import { ValidationResult } from '@/components/validation/ValidationResult';

export default function ValidationDetailPage() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const query = useQuery({ queryKey: qk.validation(id), queryFn: () => validationsService.get(id), refetchInterval: pollWhile<ValidationRun>((d) => d?.status === 'running', 1200) });
  const label = query.data ? `${validationType[query.data.type].short} · ${query.data.designName}` : undefined;
  useBreadcrumbLabel(label);

  const [settled, setSettled] = useState(false);
  if (query.data && query.data.status !== 'running' && !settled) {
    setSettled(true);
    qc.invalidateQueries({ queryKey: ['designs'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  }

  return (
    <QueryState query={query}>
      {(run) => (
        <>
          <PageHeader
            title={`${validationType[run.type].label} report`}
            description={`${run.designName} · revision ${run.revision}`}
            documentTitle={label}
            actions={
              <>
                <Link to="/validation">
                  <Button icon={<ArrowLeft />}>All validations</Button>
                </Link>
                <Link to={`/hardware/${run.design}`}>
                  <Button icon={<FileSearch />}>View design</Button>
                </Link>
              </>
            }
          />
          <ValidationResult run={run} />
        </>
      )}
    </QueryState>
  );
}
