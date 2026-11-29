const db = require('../config/db');
const logger = require('../utils/logger');

const ADMIN_ROLES = ['admin', 'master_admin'];

/**
 * Confirms the caller is still an administrator *now*, not just when their
 * token was issued. Removed or demoted admins lose access on their next
 * request instead of when the token expires. Admin traffic is light, so
 * one indexed lookup per request is cheap.
 */
const requireRole = (allowed, message) => async (req, res, next) => {
  if (!req.user || !allowed.includes(req.user.role) || !req.user.id) {
    return res.status(403).json({ error: message });
  }
  try {
    const { rows } = await db.query('SELECT role, archived_at FROM users WHERE id = $1', [req.user.id]);
    const current = rows[0];
    if (!current || current.archived_at || !allowed.includes(current.role)) {
      return res.status(403).json({ error: message, code: 'ROLE_REVOKED' });
    }
    req.user.role = current.role;
    return next();
  } catch (err) {
    logger.error('Admin role check failed', { error: err.message });
    return res.status(503).json({ error: 'Unable to confirm your access right now. Please try again.' });
  }
};

const isAdmin = requireRole(ADMIN_ROLES, 'Access denied: Admin privileges required');

module.exports = isAdmin;
module.exports.requireRole = requireRole;
