export type PreviewFileType = 'pdf' | 'docx' | 'unsupported';

export interface PreviewSource {
  /** Doc/drawing title shown in the modal header. */
  title: string;
  /** Doc ID / Drawing ID shown as a subtitle. */
  refId: string;
  /** Absolute or root-relative URL the file can be fetched/downloaded from. */
  url: string;
  /** Suggested filename for the Download action. */
  fileName: string;
  fileType: PreviewFileType;
  /**
   * The document's real Mongo `_id` — distinct from `refId` (a display
   * label like a Doc ID or drawing number, which can be regenerated/edited).
   * Only this is stable enough to build a shareable `/documents/:id` link
   * from, so the Share button only renders when it's present. Optional
   * because not every historical PreviewableRecord call site threads it
   * through yet.
   */
  documentId?: string;
  /** Destination/status, passed through only so the preview modal's Share button can describe who can access the link — see features/document-sharing/describeAccess.ts. */
  documentDestination?: string;
  documentStatus?: string;
}

/**
 * Minimal shape any document/drawing record can satisfy to be previewed.
 * `fileUrl` must be a real uploaded version's URL — callers should not
 * invoke openPreview at all when a record has no file yet (see
 * DocumentRow.jsx, which disables its preview button in that case).
 */
export interface PreviewableRecord {
  id: string;
  title: string;
  fileUrl?: string | null;
  fileFormat?: string | null;
  /** The real uploaded filename (DocumentVersion.file.originalFilename) — used for the Download action instead of falling back to the raw id. */
  originalFilename?: string | null;
  /** The document's real Mongo `_id` — see PreviewSource.documentId. */
  documentId?: string;
  documentDestination?: string;
  documentStatus?: string;
}
