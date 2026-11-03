const { verifyAccessToken } = require('../utils/jwt');

/**
 * Non-throwing identity resolution for routes that must work for both
 * anonymous visitors and either of the two signed-in session types — the
 * document-link resolver (documentLink.routes.js) is the only place that
 * needs this. Unlike middlewares/auth.js's authenticate and
 * middlewares/drawingRegisterAuth.js's authenticateDrawingRegister, a
 * missing/invalid/expired token here is not an error: it just means the
 * request is treated as anonymous, and the resolver decides from there
 * whether the document needs a session at all.
 *
 * A browser can legitimately hold both an MS Publishing session and a
 * Drawing Register session at once (they're fully independent — see
 * middlewares/auth.js's header comment), so this checks for either token
 * rather than assuming only one can be present. The MS Publishing token
 * travels as the normal `Authorization: Bearer` header (matching every
 * other MS Publishing route); the Drawing Register token — since this
 * route isn't under either client's usual auth-header convention alone —
 * travels as a second, explicit `X-Drawing-Register-Token` header so both
 * can be sent on the same request without colliding.
 */
function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      const decoded = verifyAccessToken(header.slice('Bearer '.length));
      if (decoded.type !== 'drawing-register') {
        req.user = { id: decoded.sub, name: decoded.name, role: decoded.role };
      }
    } catch {
      // Treated as anonymous — see function comment.
    }
  }

  const drHeader = req.headers['x-drawing-register-token'];
  if (typeof drHeader === 'string' && drHeader) {
    try {
      const decoded = verifyAccessToken(drHeader);
      if (decoded.type === 'drawing-register') {
        req.drawingRegisterUser = { id: decoded.sub, name: decoded.name };
      }
    } catch {
      // Treated as anonymous — see function comment.
    }
  }

  next();
}

module.exports = { optionalAuth };
