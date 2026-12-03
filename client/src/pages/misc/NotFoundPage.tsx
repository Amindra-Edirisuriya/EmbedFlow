import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { EmptyState } from '@/components/common/States';
import { Button } from '@/components/common/Button';

export default function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <EmptyState
      icon={<Compass />}
      title="Page not found"
      description="The page you are looking for does not exist or was moved."
      action={
        <Link to="/dashboard">
          <Button variant="primary">Back to overview</Button>
        </Link>
      }
      className="py-24"
    />
  );
}
