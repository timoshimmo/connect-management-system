import { API_BASE_URL } from '@/lib/apiClient';
import { getAccessToken } from '@/lib/tokenStore';
import { getDrawingRegisterAccessToken } from '@/lib/drawingRegisterTokenStore';

export type DocumentLinkDestination = 'Read Site' | 'Drawing Register' | 'Document Register';
export type DocumentLinkTarget = 'public' | 'ms-publishing' | 'drawing-register';
export type DocumentLinkAuthSystem = 'ms-publishing' | 'drawing-register';

export type DocumentLinkResolution =
  | { status: 'ok'; destination: DocumentLinkDestination; target: DocumentLinkTarget }
  | { status: 'auth_required'; system: DocumentLinkAuthSystem }
  | { status: 'forbidden' }
  | { status: 'not_found' }
  | { status: 'error' };

/**
 * Calls the public GET /document-links/:id/resolve endpoint directly with a
 * bare fetch rather than the MS Publishing or Drawing Register apiRequest —
 * this is the one place in the app that may legitimately need to send
 * *both* an MS Publishing access token and a Drawing Register access token
 * on the same request (a browser can hold both sessions at once; see
 * backend/src/middlewares/optionalAuth.js), and neither apiClient instance
 * supports attaching the other system's header. Whatever happens to be in
 * memory for each is attached opportunistically; this endpoint never
 * requires either (see its own public, non-authenticate-gated route).
 */
export async function resolveDocumentLink(id: string): Promise<DocumentLinkResolution> {
  try {
    const headers: Record<string, string> = {};
    const mspToken = getAccessToken();
    if (mspToken) headers.Authorization = `Bearer ${mspToken}`;
    const drToken = getDrawingRegisterAccessToken();
    if (drToken) headers['X-Drawing-Register-Token'] = drToken;

    const res = await fetch(`${API_BASE_URL}/document-links/${id}/resolve`, { headers });
    if (!res.ok) return { status: 'error' };
    return (await res.json()) as DocumentLinkResolution;
  } catch {
    return { status: 'error' };
  }
}

/** The permanent, stable platform URL for a document — see documentLink.service.js on the backend for what "stable" means here (survives title/metadata/file changes). */
export function buildDocumentShareUrl(documentId: string): string {
  return `${window.location.origin}/documents/${documentId}`;
}

/**
 * Best-effort "a share link was copied" audit log entry — never awaited by
 * the caller's UI feedback, the clipboard copy itself is what the user sees
 * succeed. Goes through the same public, dual-token-aware document-links
 * endpoint as resolveDocumentLink above, attaching whichever of an MS
 * Publishing / Drawing Register token happens to be in memory (a browser
 * can hold either, neither, or both) — unlike the old MS-Publishing-only
 * route this used to call, this is how a Drawing Register share also gets
 * logged. Skips the request entirely, rather than sending it anonymously,
 * when neither token is present — an anonymous Read Site copy is never
 * logged, same as before.
 */
export function logShareLinkCopied(documentId: string): void {
  const headers: Record<string, string> = {};
  const mspToken = getAccessToken();
  if (mspToken) headers.Authorization = `Bearer ${mspToken}`;
  const drToken = getDrawingRegisterAccessToken();
  if (drToken) headers['X-Drawing-Register-Token'] = drToken;
  if (!mspToken && !drToken) return;

  fetch(`${API_BASE_URL}/document-links/${documentId}/share`, {
    method: 'POST',
    headers,
  }).catch(() => {
    // Best-effort — see function comment.
  });
}
