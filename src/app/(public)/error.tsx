'use client';

import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { ErrorState } from '@/components/ui/states';
import { useLanguage } from '@/hooks/use-language';

export default function PublicError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { locale, dict } = useLanguage();

  return (
    <Container width="reading" className="py-16">
      <ErrorState
        title={
          locale === 'te'
            ? 'సమాచారం లోడ్ చేయడంలో సమస్య ఎదురైంది'
            : 'Unable to load this section'
        }
        description={
          locale === 'te'
            ? 'దయచేసి మళ్లీ ప్రయత్నించండి లేదా తక్షణ సహాయం కోసం 077998 10077 కు కాల్ చేయండి.'
            : 'Please try again, or contact hospital reception at 077998 10077 if you need immediate assistance.'
        }
        action={
          <Button variant="primary" onClick={reset}>
            {dict.common.retryAction}
          </Button>
        }
      />
    </Container>
  );
}
