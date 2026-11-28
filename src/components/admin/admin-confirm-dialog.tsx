'use client';

import type { ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';

export interface AdminConfirmDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  readonly tone?: 'primary' | 'emergency';
  readonly isSubmitting?: boolean;
  readonly children?: ReactNode;
}

/**
 * Accessible confirmation dialog protecting irreversible or security-sensitive admin mutations
 * such as account suspension, disabling, role updates, session revocation, or MFA reset.
 */
export function AdminConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'primary',
  isSubmitting = false,
  children,
}: AdminConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={title} description={description}>
      <div className="mt-4 space-y-5">
        {tone === 'emergency' && (
          <div className="flex items-start gap-2.5 rounded-editorial border border-emergency-red/25 bg-emergency-soft p-3 text-body-sm text-navy-brand">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-emergency-red" aria-hidden="true" />
            <p>
              This security action is recorded immediately in hospital audit trails and takes effect across active sessions.
            </p>
          </div>
        )}

        {children}

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-hairline pt-4">
          <Button
            variant="outline"
            size="md"
            disabled={isSubmitting}
            onClick={onClose}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'emergency' ? 'emergency' : 'primary'}
            size="md"
            isLoading={isSubmitting}
            disabled={isSubmitting}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
