/**
 * Plain-language "who can open this link" copy for the Share modal — kept
 * as one shared function rather than re-derived at each integration site,
 * since the actual access rule it describes lives in exactly one place too
 * (backend/src/modules/documentLinks/documentLink.service.js). If that rule
 * ever changes, this is the one other place to update.
 */
export function describeDocumentAccess(doc: { destination?: string; status?: string }): string {
  if (doc.destination === 'Drawing Register') {
    return 'Only signed-in Drawing Register users can open this link.';
  }
  if (doc.status === 'Published') {
    return 'Anyone with this link can view this document — no sign-in required.';
  }
  return "Only STAC Management System staff signed in to MS Publishing can open this link until the document is published.";
}
