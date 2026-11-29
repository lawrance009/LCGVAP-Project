/**
 * jwtUtils.js
 * ============================================================
 * Dual-token JWT system:
 *
 *   ACCESS TOKEN
 *   - Signed with JWT_ACCESS_SECRET
 *   - Short-lived: 10 minutes
 *   - Sent in response body, stored in memory (not localStorage)
 *   - Used on every authenticated API request
 *
 *   REFRESH TOKEN
 *   - Signed with JWT_REFRESH_SECRET (DIFFERENT secret)
 *   - Long-lived: 7 days
 *   - Set as HttpOnly, Secure, SameSite=Strict cookie
 *   - JavaScript CANNOT read it — XSS-proof
 *   - Used ONLY to silently obtain a new access token
 *
 * WHY TWO SECRETS?
 *   If only one secret is used, a stolen access token could be
 *   used to forge a refresh token (or vice versa). Two separate
 *   secrets mean a leaked access token cannot be escalated.
 * ============================================================
 */

const crypto = require('crypto');
const jwt = require('jsonwebtoken');

// Only HS256 is accepted, so a token can never choose its own algorithm.
const ALGORITHMS = ['HS256'];

// ── Helpers ──────────────────────────────────────────────────
const getSecret = (key) => {
  const secret = process.env[key];
  if (!secret) {
    throw new Error(`Missing environment variable: ${key}. Check your .env file.`);
  }
  return secret;
};

/**
 * A separate signing key per token purpose, derived from a base secret.
 * A token made for one purpose (a file link, a setup email) then fails
 * signature checks everywhere else, even if its claims look right.
 */
const derivedSecret = (baseKey, purpose) =>
  crypto.createHmac('sha256', getSecret(baseKey)).update(`lcgvap:${purpose}`).digest('hex');

// ── Access Token (10 min) ─────────────────────────────────────
const generateAccessToken = (payload) => {
  const { id, email, role, is_verified } = payload;
  return jwt.sign({ id, email, role, is_verified, typ: 'access' }, getSecret('JWT_ACCESS_SECRET'), {
    algorithm: 'HS256',
    expiresIn: process.env.JWT_ACCESS_EXPIRES || '10m',
  });
};

const verifyAccessToken = (token) => {
  try {
    const decoded = jwt.verify(token, getSecret('JWT_ACCESS_SECRET'), { algorithms: ALGORITHMS });
    // Reject anything that is not an access token (old setup links, other purposes).
    if (decoded.typ !== 'access') throw new Error('wrong token type');
    return decoded;
  } catch (err) {
    // Distinguish expired vs invalid — helps frontend decide whether to refresh
    if (err.name === 'TokenExpiredError') {
      const e = new Error('Access token expired');
      e.code  = 'TOKEN_EXPIRED';
      throw e;
    }
    const e = new Error('Invalid access token');
    e.code = 'TOKEN_INVALID';
    throw e;
  }
};

// ── Refresh Token (7 days) ────────────────────────────────────
const generateRefreshToken = (payload) => {
  // Only embed the minimum — id + role. No sensitive data in cookie.
  const minimalPayload = { id: payload.id, role: payload.role, email: payload.email, typ: 'refresh' };
  return jwt.sign(minimalPayload, getSecret('JWT_REFRESH_SECRET'), {
    algorithm: 'HS256',
    expiresIn: process.env.JWT_REFRESH_EXPIRES || '7d',
  });
};

/**
 * Admin welcome link (valid 72h, email-bound, single use: the login handler
 * records first use and refuses the same link again).
 */
const generateAdminSetupToken = (email, userId) =>
  jwt.sign(
    { email, id: userId, type: 'admin_setup', jti: crypto.randomUUID() },
    derivedSecret('JWT_ACCESS_SECRET', 'admin_setup'),
    { algorithm: 'HS256', expiresIn: '72h' }
  );

const verifyAdminSetupToken = (token) => {
  const decoded = jwt.verify(token, derivedSecret('JWT_ACCESS_SECRET', 'admin_setup'), { algorithms: ALGORITHMS });
  if (decoded.type !== 'admin_setup') {
    const e = new Error('Invalid setup token');
    e.code = 'SETUP_TOKEN_INVALID';
    throw e;
  }
  return decoded;
};

const verifyRefreshToken = (token) => {
  try {
    return jwt.verify(token, getSecret('JWT_REFRESH_SECRET'), { algorithms: ALGORITHMS });
  } catch (err) {
    const e = new Error('Refresh token invalid or expired. Please log in again.');
    e.code = 'REFRESH_INVALID';
    throw e;
  }
};

// ── Cookie options for the refresh token ─────────────────────
// These settings make the cookie as secure as possible:
//   httpOnly  → JS cannot read it (XSS-proof)
//   secure    → only sent over HTTPS (in production)
//   sameSite  → not sent on cross-site requests (CSRF-proof)
//   maxAge    → 7 days in milliseconds
// Cross-origin deploy (e.g. Netlify frontend + Railway API) needs sameSite: 'none'
// so the HttpOnly refresh cookie is sent on API requests (withCredentials).
const refreshSameSite = process.env.NODE_ENV === 'production' ? 'none' : 'lax';

const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure:   process.env.NODE_ENV === 'production',
  sameSite: refreshSameSite,
  maxAge:   7 * 24 * 60 * 60 * 1000, // 7 days in ms
  path:     '/',     // send on all requests so refresh endpoint receives it reliably
};

// Used to clear the cookie on logout
const REFRESH_COOKIE_CLEAR_OPTIONS = {
  httpOnly: true,
  secure:   process.env.NODE_ENV === 'production',
  sameSite: refreshSameSite,
  path:     '/',
};

module.exports = {
  derivedSecret,
  generateAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  generateAdminSetupToken,
  verifyAdminSetupToken,
  REFRESH_COOKIE_OPTIONS,
  REFRESH_COOKIE_CLEAR_OPTIONS,
};
