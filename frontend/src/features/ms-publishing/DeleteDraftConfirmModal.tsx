import { ConfirmModal } from '@/components/ui';
import type { ApiDocument } from '@/lib/apiTypes';

interface DeleteDraftConfirmModalProps {
  doc: ApiDocument;
  isSubmitting?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Confirmation step before an author deletes their own Draft — moves it into "My Archive", not a permanent delete. */
export function DeleteDraftConfirmModal({ doc, isSubmitting, onConfirm, onClose }: DeleteDraftConfirmModalProps) {
  return (
    <ConfirmModal
      title="Delete Draft"
      confirmLabel="Delete"
      variant="danger"
      isSubmitting={isSubmitting}
      onConfirm={onConfirm}
      onClose={onClose}
      message={
        <>
          <p>
            You are about to delete <span className="font-semibold text-gray-800">"{doc.title}"</span> ({doc.docId}
            ).
          </p>
          <p className="mt-3 font-semibold text-gray-800">Deleted drafts:</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">
            <li>Will move to "My Archive".</li>
            <li>Are not visible to anyone else.</li>
            <li>Can be restored back to Draft at any time.</li>
          </ul>
        </>
      }
    />
  );
}
