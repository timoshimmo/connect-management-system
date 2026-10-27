const express = require('express');
const controller = require('./documentLink.controller');
const { optionalAuth } = require('../../middlewares/optionalAuth');

const router = express.Router();
module.exports = router;

/**
 * Public by design — unlike every route under /documents (which requires
 * an MS Publishing session) this has to work for an anonymous Read Site
 * visitor, a Drawing Register account, or an MS Publishing user, since a
 * shared document link can legitimately be opened by any of them. See
 * middlewares/optionalAuth.js for how identity is resolved here without
 * rejecting anonymous callers outright.
 *
 * @openapi
 * /document-links/{id}/resolve:
 *   get:
 *     tags: [Document Links]
 *     summary: Resolve a shareable document link to a destination + access decision, without returning the document itself
 *     parameters: [{ in: path, name: id, required: true, schema: { type: string } }]
 *     responses:
 *       200:
 *         content:
 *           application/json:
 *             examples:
 *               ok: { value: { status: "ok", destination: "Read Site", target: "public" } }
 *               authRequired: { value: { status: "auth_required", system: "ms-publishing" } }
 *               forbidden: { value: { status: "forbidden" } }
 *               notFound: { value: { status: "not_found" } }
 */
router.get('/:id/resolve', optionalAuth, controller.resolve);

/**
 * @openapi
 * /document-links/{id}/share:
 *   post:
 *     tags: [Document Links]
 *     summary: Records a "share link copied" audit event for whichever session (MS Publishing or Drawing Register) made the request; a no-op for an anonymous caller or an unknown id. Call only after the browser's own clipboard write has actually succeeded.
 *     parameters: [{ in: path, name: id, required: true, schema: { type: string } }]
 *     responses:
 *       204: { description: Always returned, whether or not anything was actually logged }
 */
router.post('/:id/share', optionalAuth, controller.recordShare);
