const asyncHandler = require('../../utils/asyncHandler');
const microsoftService = require('./microsoft.service');
const { setRefreshCookie } = require('./auth.controller');
const env = require('../../config/env');
const logger = require('../../utils/logger');

const OAUTH_COOKIE_NAME = 'ms_oauth';
const OAUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api/auth/microsoft',
  maxAge: 10 * 60 * 1000,
};

function setOAuthCookie(res, value) {
  res.cookie(OAUTH_COOKIE_NAME, value, OAUTH_COOKIE_OPTIONS);
}

function clearOAuthCookie(res) {
  res.clearCookie(OAUTH_COOKIE_NAME, { path: '/api/auth/microsoft' });
}

const enabled = asyncHandler(async (req, res) => {
  res.json({ enabled: microsoftService.isEnabled() });
});

/**
 * Unauthenticated "Sign in with Microsoft" — the browser navigates here
 * directly, so this responds with a real 302, not JSON. `returnTo` (set by
 * the login page when it was reached via a shared document link) is
 * forwarded into the signed OAuth state and echoed back by callback() below
 * once sign-in completes — getAuthorizationUrl() re-validates it, so a
 * tampered or arbitrary query value here is simply dropped, never trusted.
 */
const start = asyncHandler(async (req, res) => {
  const { url, cookieValue } = await microsoftService.getAuthorizationUrl({ returnTo: req.query.returnTo });
  setOAuthCookie(res, cookieValue);
  res.redirect(url);
});

/**
 * Authenticated "Connect Microsoft" from the Profile page. A plain browser
 * navigation can't carry the app's Bearer access token, so this returns the
 * Microsoft URL as JSON (called via the normal authenticated apiRequest)
 * and the frontend does the actual `window.location.href` navigation —
 * the Set-Cookie on this response still lands in the browser's cookie jar
 * exactly as if it came from a redirect.
 */
const linkStart = asyncHandler(async (req, res) => {
  const { url, cookieValue } = await microsoftService.getAuthorizationUrl({ linkUserId: req.user.id });
  setOAuthCookie(res, cookieValue);
  res.json({ url });
});

const callback = asyncHandler(async (req, res) => {
  try {
    const { accessToken, refreshToken, returnTo } = await microsoftService.handleCallback({
      query: req.query,
      cookieValue: req.cookies?.[OAUTH_COOKIE_NAME],
    });
    clearOAuthCookie(res);
    setRefreshCookie(res, refreshToken);
    // The frontend's SessionBootstrap already silently calls /auth/refresh
    // on every page load — landing here is all that's needed to pick up
    // the session; the access token itself doesn't need to travel via URL.
    void accessToken;
    res.redirect(`${env.frontendUrl}${returnTo || '/ms-publishing'}`);
  } catch (err) {
    clearOAuthCookie(res);
    // handleCallback already logs the specific token-exchange/state-cookie
    // failures itself — this catches anything else (e.g. a DB error while
    // resolving/creating the user) that would otherwise surface only as a
    // generic 'unknown' toast with nothing in the logs to explain it.
    if (!err.code) logger.error({ err }, 'Microsoft SSO: unexpected error in callback');
    const code = err.code || 'unknown';
    res.redirect(`${env.frontendUrl}/login?ssoError=${encodeURIComponent(code)}`);
  }
});

const unlink = asyncHandler(async (req, res) => {
  const user = await microsoftService.unlink(req.user.id);
  res.json({ user });
});

module.exports = { enabled, start, linkStart, callback, unlink };
