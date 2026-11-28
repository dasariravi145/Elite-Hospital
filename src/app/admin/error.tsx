'use client';

import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/states';

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorState
      title="Administrative boundary error"
      description="The protected administration workspace encountered an unexpected error. Sensitive operational details are withheld."
      action={
        <Button variant="primary" onClick={reset}>
          Retry
        </Button>
      }
    />
  );
}
