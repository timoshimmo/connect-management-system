const { Document } = require('../documents/document.model');
const { recordAudit } = require('../auditLogs/auditLog.service');

/**
 * Decides where a shareable `/documents/:id` link should send the browser,
 * and whether it's allowed to go there at all — without ever handing back
 * the file itself (see documentLink.controller.js). Every rule here is the
 * *existing* access rule for that destination, just evaluated up front
 * instead of after a redirect:
 *
 *  - Read Site / Document Register: public once Published (matches
 *    readSite.service.js's listPublishedDocuments/getPublishedDocument),
 *    or visible to any signed-in MS Publishing user regardless of status
 *    (matches document.service.js's getDocumentById, which applies no
 *    role/ownership filtering today — see document.controller.js's getOne).
 *  - Drawing Register: Published + a Drawing Register session (matches
 *    drawingRegisterContent.controller.js), or any signed-in MS Publishing
 *    user (internal staff following the workflow for a drawing in
 *    progress need to be able to open its link too).
 *
 * Returns one of:
 *   { status: 'not_found' }
 *   { status: 'auth_required', system: 'ms-publishing' | 'drawing-register' }
 *   { status: 'forbidden' }
 *   { status: 'ok', destination, target }
 */
async function resolveDocumentLink(id, { user, drawingRegisterUser }) {
  let doc;
  try {
    doc = await Document.findById(id).select('destination status').lean();
  } catch {
    // Malformed ObjectId — same externally-visible outcome as "not found",
    // never a 500, and never a hint that the id was syntactically invalid.
    doc = null;
  }
  if (!doc) return { status: 'not_found' };

  const isInternalStaff = Boolean(user);
  const isDrawingRegisterViewer = Boolean(drawingRegisterUser);
  const isPublished = doc.status === 'Published';

  if (doc.destination === 'Drawing Register') {
    if (isDrawingRegisterViewer && isPublished) {
      return { status: 'ok', destination: doc.destination, target: 'drawing-register' };
    }
    if (isInternalStaff) {
      return { status: 'ok', destination: doc.destination, target: 'ms-publishing' };
    }
    // Neither session present — ambiguous which one the visitor needs, but
    // a Drawing Register document is never reachable by an anonymous Read
    // Site visitor, so default to asking for the gated session that could
    // actually unlock it. A person who's really MS Publishing staff lands
    // on that login instead if this guess is wrong, and the resolver page
    // only guesses this way once (see resolve.ts for the follow-up).
    return { status: 'auth_required', system: 'drawing-register' };
  }

  // Read Site or Document Register.
  if (isPublished || isInternalStaff) {
    return { status: 'ok', destination: doc.destination, target: isPublished ? 'public' : 'ms-publishing' };
  }
  if (isDrawingRegisterViewer) {
    // Signed in, but to the wrong system for a non-public Read
    // Site/Document Register document — a real decision, not a missing
    // session, so this is forbidden rather than auth_required.
    return { status: 'forbidden' };
  }
  return { status: 'auth_required', system: 'ms-publishing' };
}

/**
 * Logs a "share" audit event for whichever session actually copied the
 * link — attribution is decided entirely from what optionalAuth already
 * verified server-side (req.user / req.drawingRegisterUser), never from
 * anything the client claims. The sole entry point for this audit event:
 * covers both an MS Publishing and a Drawing Register session (see
 * features/document-sharing/resolve.ts, which only calls this once the
 * browser's own clipboard write has actually succeeded).
 *
 * Neither identity present (an anonymous Read Site visitor) is a deliberate
 * no-op, not an error: a share link copied with no session at all is never
 * logged. A missing/malformed document id is the same — a silent no-op,
 * never a thrown error — since the caller (documentLink.controller.js)
 * always responds 204 regardless.
 *
 * Both present (a browser holding both an MS Publishing and a Drawing
 * Register session) attributes to the MS Publishing user — the same
 * precedence resolveDocumentLink already uses above.
 */
async function recordDocumentLinkShare(id, { user, drawingRegisterUser }) {
  if (!user && !drawingRegisterUser) return { logged: false };

  let doc;
  try {
    doc = await Document.findById(id).select('_id').lean();
  } catch {
    doc = null;
  }
  if (!doc) return { logged: false };

  if (user) {
    await recordAudit({ user: user.id, action: 'share', targetType: 'document', targetId: doc._id });
  } else {
    await recordAudit({ drawingRegisterUser: drawingRegisterUser.id, action: 'share', targetType: 'document', targetId: doc._id });
  }
  return { logged: true };
}

module.exports = { resolveDocumentLink, recordDocumentLinkShare };
