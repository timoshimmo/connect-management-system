/**
 * Mirrors backend/src/utils/returnTo.js's whitelist exactly — the backend
 * is the real enforcement point (it signs/re-validates returnTo through the
 * Microsoft SSO state), but the frontend re-checks too before ever calling
 * navigate() with a query-string value, so a malformed or unexpected
 * ?returnTo= never gets treated as a valid in-app destination here either.
 */
const SAFE_RETURN_TO = /^\/documents\/[a-f0-9]{24}$/;

export function isSafeReturnTo(value: string | null): value is string {
  return typeof value === 'string' && SAFE_RETURN_TO.test(value);
}
