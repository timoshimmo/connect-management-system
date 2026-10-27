const asyncHandler = require('../../utils/asyncHandler');
const documentLinkService = require('./documentLink.service');

/**
 * GET /api/document-links/:id/resolve — the only thing a shareable
 * `/documents/:id` platform link ever calls before the browser lands on an
 * already-existing, already-authorized page. Deliberately returns no file
 * URL and no document metadata beyond a destination/status hint: the actual
 * document detail and file access still go through each module's own
 * existing, already-authorized endpoints (document.controller.js's getOne/
 * download/preview, readSite.controller.js, documentRegister.controller.js,
 * drawingRegisterContent.controller.js) once the frontend has navigated
 * there — this endpoint only ever answers "where should this browser go,
 * and is that allowed".
 */
const resolve = asyncHandler(async (req, res) => {
  const result = await documentLinkService.resolveDocumentLink(req.params.id, {
    user: req.user,
    drawingRegisterUser: req.drawingRegisterUser,
  });
  res.json(result);
});

/**
 * POST /api/document-links/:id/share — the one audit-logging entry point
 * that works for either session type (see documentLink.service.js's
 * recordDocumentLinkShare). Always 204: a missing document or an anonymous
 * caller is a silent no-op here, not an error, since the frontend never
 * surfaces this call's result to the user either way.
 */
const recordShare = asyncHandler(async (req, res) => {
  await documentLinkService.recordDocumentLinkShare(req.params.id, {
    user: req.user,
    drawingRegisterUser: req.drawingRegisterUser,
  });
  res.status(204).end();
});

module.exports = { resolve, recordShare };
