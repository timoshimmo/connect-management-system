import { ConfirmModal } from '@/components/ui';
import type { ApiDocument } from '@/lib/apiTypes';

interface RestoreDraftConfirmModalProps {
  doc: ApiDocument;
  isSubmitting?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Confirmation step before an author restores their own deleted draft back to Draft. */
export function RestoreDraftConfirmModal({ doc, isSubmitting, onConfirm, onClose }: RestoreDraftConfirmModalProps) {
  return (
    <ConfirmModal
      title="Restore Draft"
      confirmLabel="Restore"
      isSubmitting={isSubmitting}
      onConfirm={onConfirm}
      onClose={onClose}
      message={
        <p>
          Restore <span className="font-semibold text-gray-800">"{doc.title}"</span> ({doc.docId})? It will move
          back to "My Drafts".
        </p>
      }
    />
  );
}
