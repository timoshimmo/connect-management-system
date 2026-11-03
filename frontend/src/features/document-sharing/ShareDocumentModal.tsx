import { useRef, useState } from 'react';
import { X, Copy, Check, Link2 } from 'lucide-react';
import { useToast } from '@/features/toast';
import { buildDocumentShareUrl, logShareLinkCopied } from './resolve';

interface ShareDocumentModalProps {
  documentId: string;
  title: string;
  /** Pre-labeled reference, e.g. "Doc ID: SMS-PO00004" or "Reference: STAC-QHSE-MAN-001" — the caller decides which field applies, this component doesn't need to know. */
  reference: string;
  accessDescription: string;
  onClose: () => void;
}

/**
 * Shown from MS Publishing's DocumentDetailModal, the Document Register's
 * DocumentDetailsModal, and the shared DocumentPreviewModal (which itself
 * covers Read Site + Drawing Register previews) — one implementation, three
 * entry points, matching the existing one-modal-per-concern pattern
 * elsewhere in the app. Never mints a new link on open; the URL is always
 * `${origin}/documents/${documentId}`, stable across re-renders/re-opens.
 */
export function ShareDocumentModal({ documentId, title, reference, accessDescription, onClose }: ShareDocumentModalProps) {
  const { showSuccess } = useToast();
  const [copyFailed, setCopyFailed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const url = buildDocumentShareUrl(documentId);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopyFailed(false);
      showSuccess('Link copied', 'The document link has been copied to your clipboard.');
      logShareLinkCopied(documentId);
    } catch {
      // Clipboard API unavailable/blocked (e.g. insecure context, denied
      // permission) — never claim success; fall back to a selectable field
      // instead, per spec §12.
      setCopyFailed(true);
      inputRef.current?.select();
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-md rounded-xl bg-white">
        <div className="flex items-start justify-between rounded-t-xl bg-brand-800 px-5 py-4">
          <div className="flex items-center gap-2 pr-3">
            <Link2 className="h-4 w-4 shrink-0 text-white/80" />
            <h3 className="text-sm font-bold text-white">Share Document</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="p-5">
          <p className="text-sm font-semibold leading-snug text-gray-900">{title}</p>
          <p className="mt-0.5 text-xs text-gray-500">{reference}</p>

          <div className="mt-4">
            <label className="mb-1.5 block text-xs font-semibold text-gray-600">Shareable link</label>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                readOnly
                value={url}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full min-w-0 rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-700 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/30"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-800"
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
            </div>
            {copyFailed && (
              <p className="mt-1.5 text-xs text-amber-700">
                Couldn't copy automatically — the link is selected above, copy it with Ctrl/Cmd+C.
              </p>
            )}
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-lg bg-gray-50 px-3.5 py-2.5 text-xs text-gray-600">
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" />
            {accessDescription}
          </div>

          <div className="mt-5 flex justify-end border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
