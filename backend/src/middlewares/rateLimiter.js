const rateLimit = require('express-rate-limit');

// ipKeyGenerator exists in express-rate-limit v7.5+ / v8; fall back if not
const { ipKeyGenerator } = require('express-rate-limit');
const normalize = typeof ipKeyGenerator === 'function' ? ipKeyGenerator : (ip) => ip;

// On Netlify Functions req.ip is often undefined, so read the client IP
// from the headers the platform sets instead.
function getClientIp(req) {
  const h = req.headers;
  return (
    h['x-nf-client-connection-ip'] ||                     // Netlify
    (h['x-forwarded-for'] || '').split(',')[0].trim() ||  // Vercel / generic proxy
    h['x-real-ip'] ||
    req.ip ||
    'unknown'
  );
}

// Shared settings so both limiters behave the same way
const common = {
  windowMs: 15 * 60 * 1000,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => normalize(getClientIp(req)),
  validate: { ip: false, trustProxy: false, xForwardedForHeader: false },
};

const apiLimiter = rateLimit({
  ...common,
  limit: 300,
});

const authLimiter = rateLimit({
  ...common,
  limit: 20,
  message: { message: 'Too many attempts, please try again later.' },
});

module.exports = { apiLimiter, authLimiter, getClientIp };


/*
const rateLimit = require('express-rate-limit');

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts, please try again later.' },
});

module.exports = { apiLimiter, authLimiter };
*/
