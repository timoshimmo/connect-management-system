/**
 * Whitelists a post-login redirect target. Only ever used to send someone
 * back to the document-link resolver they came from (see
 * documentLink.routes.js + the Microsoft SSO state payload in
 * modules/auth/microsoft.service.js) — never a general-purpose redirect, so
 * the pattern is deliberately narrow rather than "any relative path" (which
 * would still allow protocol-relative/`//evil.com`-style open-redirect
 * tricks). Anything that doesn't match this exact shape is discarded rather
 * than passed through.
 */
const SAFE_RETURN_TO = /^\/documents\/[a-f0-9]{24}$/;

function isSafeReturnTo(value) {
  return typeof value === 'string' && SAFE_RETURN_TO.test(value);
}

module.exports = { isSafeReturnTo };
