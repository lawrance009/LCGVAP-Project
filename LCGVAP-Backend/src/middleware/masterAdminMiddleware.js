const { requireRole } = require('./adminMiddleware');

// Same live database check as isAdmin, restricted to master administrators.
const isMasterAdmin = requireRole(['master_admin'], 'Access denied: Master Admin privileges required');

module.exports = isMasterAdmin;
