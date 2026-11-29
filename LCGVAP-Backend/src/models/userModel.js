const db = require('../config/db');
const logger = require('../utils/logger');

/**
 * Find a user by email
 * Used in:
 * - registration (check duplicates)
 * - OTP login
 * - authentication flow
 */
const findUserByEmail = async (email) => {
  const query = `
    SELECT *
    FROM users
    WHERE email = $1
    LIMIT 1;
  `;

  const result = await db.query(query, [email]);
  return result.rows[0]; // undefined if not found (this is intentional)
};

/**
 * Create a new user (graduate)
 * Assumes:
 * - university, department, advisor already validated
 * - email does not already exist
 */
const createUser = async (userData) => {
  const {
    first_name, last_name, email, passport_number, date_of_birth,
    university_id, department_id, advisor_id, degree_type, degree_file,
    profile_photo, bio, graduation_year, status, password_hash, role
  } = userData;

  const query = `
        INSERT INTO users (
            first_name, last_name, email, passport_number, date_of_birth,
            university_id, department_id, advisor_id, degree_type, degree_file,
            profile_photo, bio, graduation_year, status, password_hash, role
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
        RETURNING *;
    `;

  const values = [
    first_name, last_name, email, passport_number, date_of_birth,
    university_id, department_id, advisor_id, degree_type, degree_file,
    profile_photo, bio, graduation_year, status || 'pending', password_hash || null, role || 'graduate'
  ];

  const result = await db.query(query, values);
  return result.rows[0];
};

const findAdminByEmail = async (email) => {
  const query = `
    SELECT * FROM users
    WHERE LOWER(email) = LOWER($1) AND role IN ('admin', 'master_admin')
    LIMIT 1
  `;
  const result = await db.query(query, [email]);
  return result.rows[0];
};

/**
 * Increment failed login counter; lock account for 30 min after 5 attempts
 */
// Keyed by id, not the typed email: a case change ("ADMIN@...") must not dodge the lockout.
const incrementAdminLoginAttempts = async (userId) => {
  await db.query(`
    UPDATE users
    SET
      login_attempts = login_attempts + 1,
      locked_until   = CASE
                         WHEN login_attempts + 1 >= 3
                         THEN NOW() + INTERVAL '30 minutes'
                         ELSE locked_until
                       END
    WHERE id = $1
  `, [userId]);
};

/**
 * Reset failed login counter on successful login
 */
const resetAdminLoginAttempts = async (userId) => {
  await db.query(
    "UPDATE users SET login_attempts = 0, locked_until = NULL WHERE id = $1",
    [userId]
  );
};

/**
 * Create an admin account — only inserts the minimal fields needed.
 * No graduate junk (passport, degree_file, university etc.)
 */
const createAdmin = async ({ first_name, last_name, email, password_hash, role }) => {
  // Admins need the NOT NULL FK columns. We use placeholder values
  // until a dedicated admins table is created in Phase 4.
  const query = `
    INSERT INTO users (
      first_name, last_name, email, password_hash, role,
      is_verified, status,
      passport_number, date_of_birth,
      university_id, department_id, advisor_id,
      degree_type, degree_file
    )
    VALUES ($1, $2, $3, $4, $5, TRUE, 'verified',
            $6, '1970-01-01', 1, 1, 1, 'PhD', 'admin_internal')
    RETURNING id, first_name, last_name, email, role, created_at;
  `;
  const result = await db.query(query, [
    first_name, last_name, email, password_hash, role,
    'ADMIN-' + Date.now()
  ]);
  return result.rows[0];
};


/**
 * Update editable profile fields
 * NOTE:
 * - DOB is NOT editable here
 * - passport_number is NOT editable
 */
const updateUserProfile = async (userId, data) => {
  const allowedColumns = new Set([
    'first_name',
    'last_name',
    'profile_photo',
    'degree_file',
    'bio',
  ]);

  const entries = Object.entries(data).filter(([key]) => allowedColumns.has(key));
  const keys = entries.map(([key]) => key);
  const values = entries.map(([, value]) => value);

  if (keys.length === 0) {
    return null;
  }

  // Build dynamic SET clause
  // e.g., "first_name = $1, last_name = $2"
  const setClause = keys.map((key, index) => `${key} = $${index + 1}`).join(', ');

  const query = `
    UPDATE users
    SET ${setClause}, updated_at = CURRENT_TIMESTAMP
    WHERE id = $${keys.length + 1}
    RETURNING *;
  `;

  // Add userId as the last parameter
  const queryValues = [...values, userId];

  const result = await db.query(query, queryValues);
  return result.rows[0];
};

const graduateAdminMutationReturnColumns = `
  id,
  first_name,
  last_name,
  email,
  status,
  is_verified,
  verified_at,
  university_id,
  department_id,
  advisor_id,
  degree_type,
  degree_file,
  profile_photo,
  bio,
  graduation_year,
  created_at,
  updated_at,
  archived_at,
  archive_reason,
  archived_by
`;

const updateGraduateAdmin = async (userId, data) => {
  const allowedColumns = new Set([
    'first_name',
    'last_name',
    'email',
    'bio',
    'university_id',
    'department_id',
    'degree_type',
    'graduation_year',
  ]);

  const entries = Object.entries(data)
    .filter(([key, value]) => allowedColumns.has(key) && value !== undefined);

  if (entries.length === 0) {
    return null;
  }

  const keys = entries.map(([key]) => key);
  const values = entries.map(([, value]) => value === '' ? null : value);
  const setClause = keys.map((key, index) => `${key} = $${index + 1}`).join(', ');

  const query = `
    UPDATE users
    SET ${setClause}, updated_at = CURRENT_TIMESTAMP
    WHERE id = $${keys.length + 1}
      AND role = 'graduate'
      AND archived_at IS NULL
    RETURNING ${graduateAdminMutationReturnColumns};
  `;

  const result = await db.query(query, [...values, userId]);
  return result.rows[0];
};

/**
 * Shared WHERE clause for the public directory list and its count, so the
 * two can never drift apart. Only parameter placeholders are interpolated.
 */
const buildDirectoryFilter = ({ search, university_id, department_id } = {}) => {
  const conditions = ["u.is_verified = TRUE", "u.role = 'graduate'", 'u.archived_at IS NULL'];
  const values = [];

  if (search) {
    values.push(`%${search}%`);
    const p = `$${values.length}`;
    // "first last" and "last first" also cover a match on either name alone.
    conditions.push(
      `(CONCAT_WS(' ', u.first_name, u.last_name) ILIKE ${p} OR CONCAT_WS(' ', u.last_name, u.first_name) ILIKE ${p})`
    );
  }
  if (university_id) {
    values.push(university_id);
    conditions.push(`u.university_id = $${values.length}`);
  }
  if (department_id) {
    values.push(department_id);
    conditions.push(`u.department_id = $${values.length}`);
  }

  return { where: conditions.join(' AND '), values };
};

/**
 * Find all verified users with optional filters
 * Used in: Public Directory
 */
const findAllVerifiedUsers = async (filters = {}) => {
  const { limit = 10, offset = 0 } = filters;
  const { where, values } = buildDirectoryFilter(filters);

  // Verified degree types and the premium flag are attached by the controller
  // from one batched degrees query, so they are not computed per row here.
  const query = `
    SELECT
      u.id, u.first_name, u.last_name, u.degree_type, u.profile_photo, u.bio,
      uni.name AS university_name,
      dept.name AS department_name,
      u.created_at
    FROM users u
    LEFT JOIN universities uni ON u.university_id = uni.id
    LEFT JOIN departments dept ON u.department_id = dept.id
    WHERE ${where}
    ORDER BY u.created_at DESC
    LIMIT $${values.length + 1} OFFSET $${values.length + 2}
  `;

  const result = await db.query(query, [...values, limit, offset]);
  return result.rows;
};

/**
 * Count all verified users matching the same filters as findAllVerifiedUsers.
 * Used to build accurate pagination metadata (total / totalPages).
 */
const countAllVerifiedUsers = async (filters = {}) => {
  const { where, values } = buildDirectoryFilter(filters);
  const result = await db.query(
    `SELECT COUNT(*)::int AS total FROM users u WHERE ${where}`,
    values
  );
  return result.rows[0].total;
};

/**
 * Find ALL verified users with FULL details (Admin Only)
 */
const findAllVerifiedUsersAdmin = async ({ archived = false } = {}) => {
  const query = `
    SELECT 
      u.id,
      u.first_name,
      u.last_name,
      u.email,
      u.passport_number,
      u.date_of_birth,
      u.status,
      u.is_verified,
      u.verified_at,
      u.university_id,
      u.department_id,
      u.advisor_id,
      u.degree_type,
      u.degree_file,
      u.profile_photo,
      u.bio,
      u.graduation_year,
      u.created_at,
      u.updated_at,
      u.archived_at,
      u.archive_reason,
      u.archived_by,
      uni.name as university_name, 
      dept.name as department_name,
      adv.first_name as advisor_first,
      adv.last_name as advisor_last,
      admin.first_name as archived_by_first,
      admin.last_name as archived_by_last
    FROM users u
    LEFT JOIN universities uni ON u.university_id = uni.id
    LEFT JOIN departments dept ON u.department_id = dept.id
    LEFT JOIN advisors adv ON u.advisor_id = adv.id
    LEFT JOIN users admin ON u.archived_by = admin.id
    WHERE u.is_verified = TRUE
      AND u.role = 'graduate'
      AND u.archived_at IS ${archived ? 'NOT NULL' : 'NULL'}
    ORDER BY ${archived ? 'u.archived_at DESC NULLS LAST' : 'u.created_at DESC'};
  `;
  const result = await db.query(query);
  return result.rows;
};

/**
 * Find public user details by ID
 */
const findPublicUserById = async (id) => {
  const query = `
    SELECT 
      u.id, u.first_name, u.last_name, u.degree_type, u.profile_photo, u.bio,
      uni.name as university_name, 
      dept.name as department_name,
      u.created_at,
      u.graduation_year,
      COALESCE(
        (
          SELECT array_agg(DISTINCT d.degree_type ORDER BY d.degree_type)
          FROM degrees d
          WHERE d.user_id = u.id AND d.is_verified = TRUE
        ),
        ARRAY[]::varchar[]
      ) AS verified_degree_types,
      (
        EXISTS (
          SELECT 1 FROM degrees d
          WHERE d.user_id = u.id AND d.is_verified = TRUE AND d.degree_type = 'BACHELOR'
        )
        AND EXISTS (
          SELECT 1 FROM degrees d
          WHERE d.user_id = u.id AND d.is_verified = TRUE AND d.degree_type = 'MASTER'
        )
      ) AS is_premium_veteran
    FROM users u
    LEFT JOIN universities uni ON u.university_id = uni.id
    LEFT JOIN departments dept ON u.department_id = dept.id
    WHERE u.id = $1 AND u.is_verified = TRUE AND u.role = 'graduate' AND u.archived_at IS NULL
  `;
  const result = await db.query(query, [id]);
  return result.rows[0];
};

/**
 * Find all pending users (unverified)
 */
const findPendingUsers = async () => {
  const query = `
    SELECT 
      u.id, u.first_name, u.last_name, u.email, u.degree_type, 
      u.degree_file, u.profile_photo,
      uni.name as university_name, 
      dept.name as department_name,
      adv.first_name as advisor_first, adv.last_name as advisor_last,
      u.created_at
    FROM users u
    LEFT JOIN universities uni ON u.university_id = uni.id
    LEFT JOIN departments dept ON u.department_id = dept.id
    LEFT JOIN advisors adv ON u.advisor_id = adv.id
    WHERE u.is_verified = FALSE
      AND u.role = 'graduate'
      AND u.archived_at IS NULL
      AND (u.status IS NULL OR u.status = 'pending')
    ORDER BY u.created_at ASC;
  `;
  const result = await db.query(query);
  return result.rows;
};

/**
 * Verify a user
 */
const verifyUser = async (userId) => {
  const query = `
    UPDATE users
    SET is_verified = TRUE, status = 'verified', verified_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
    WHERE id = $1 AND role = 'graduate' AND archived_at IS NULL
    RETURNING *;
  `;
  const result = await db.query(query, [userId]);
  return result.rows[0];
};

/**
 * Reject a user
 */
const rejectUser = async (userId, reason) => {
  const query = `
    UPDATE users
    SET is_verified = FALSE, status = 'rejected', rejection_reason = $2, updated_at = CURRENT_TIMESTAMP
    WHERE id = $1 AND role = 'graduate'
    RETURNING *;
  `;
  const result = await db.query(query, [userId, reason]);
  return result.rows[0];
};

const rejectAndPurgeGraduate = async (userId, reason) => {
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const targetRes = await client.query(
      `SELECT id, first_name, last_name, email, role
       FROM users
       WHERE id = $1 AND role = 'graduate'
       LIMIT 1`,
      [userId]
    );
    const target = targetRes.rows[0];
    if (!target) {
      await client.query('ROLLBACK');
      return null;
    }

    // Revoke all sessions for the rejected graduate.
    await client.query(
      `UPDATE refresh_tokens
       SET revoked = TRUE
       WHERE user_id = $1`,
      [userId]
    );

    // Delete the graduate record so they can register again with the same email/passport.
    await client.query(
      `DELETE FROM users
       WHERE id = $1 AND role = 'graduate'`,
      [userId]
    );

    await client.query('COMMIT');
    return { ...target, rejection_reason: reason };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

/**
 * Log Admin Action
 */
const logAuditEvent = async (adminId, action, targetUserId, details, ipAddress) => {
  try {
    const query = `
      INSERT INTO audit_logs (admin_id, action, target_user_id, details, ip_address)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *;
    `;
    const result = await db.query(query, [adminId, action, targetUserId, details, ipAddress]);
    return result.rows[0];
  } catch (error) {
    logger.warn('Audit logging failed (table may not exist)', { error: error.message });
    return null;
  }
};

/**
 * Find a user by ID
 */
const findUserById = async (id) => {
  const result = await db.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [id]);
  return result.rows[0];
};

const archiveGraduate = async (id, adminId, reason = null) => {
  const client = await db.connect();

  try {
    await client.query('BEGIN');

    const result = await client.query(
      `
      UPDATE users
      SET archived_at = CURRENT_TIMESTAMP,
          archived_by = $2,
          archive_reason = $3,
          status = 'archived',
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
        AND role = 'graduate'
        AND archived_at IS NULL
      RETURNING ${graduateAdminMutationReturnColumns};
      `,
      [id, adminId || null, reason || null]
    );
    const archived = result.rows[0] || null;

    if (!archived) {
      await client.query('ROLLBACK');
      return null;
    }

    await client.query(
      `UPDATE refresh_tokens
       SET revoked = TRUE
       WHERE user_id = $1`,
      [id]
    );

    await client.query('COMMIT');
    return archived;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

const restoreGraduate = async (id) => {
  const result = await db.query(
    `
    UPDATE users
    SET archived_at = NULL,
        archived_by = NULL,
        archive_reason = NULL,
        status = CASE WHEN is_verified = TRUE THEN 'verified' ELSE 'pending' END,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = $1
      AND role = 'graduate'
      AND archived_at IS NOT NULL
    RETURNING ${graduateAdminMutationReturnColumns};
    `,
    [id]
  );
  return result.rows[0] || null;
};

const purgeArchivedGraduate = async (id) => {
  const result = await db.query(
    `
    DELETE FROM users
    WHERE id = $1
      AND role = 'graduate'
      AND archived_at IS NOT NULL
    RETURNING id, first_name, last_name, email;
    `,
    [id]
  );

  return result.rows[0] || null;
};

const deleteGraduate = archiveGraduate;

/**
 * Delete any user by ID
 */
const deleteUserById = async (id) => {
  await db.query('DELETE FROM users WHERE id = $1', [id]);
};

/**
 * Find all regular admins (for Boss Admin management panel)
 */
const findAllAdmins = async () => {
  const result = await db.query(
    "SELECT id, first_name, last_name, email, role, created_at FROM users WHERE role = 'admin' ORDER BY created_at DESC"
  );
  return result.rows;
};

const logFileAccessEvent = async (actorId, action, targetUserId, details, ipAddress) => {
  try {
    const query = `
      INSERT INTO audit_logs (admin_id, action, target_user_id, details, ip_address)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *;
    `;
    const result = await db.query(query, [actorId || null, action, targetUserId || null, details, ipAddress || null]);
    return result.rows[0];
  } catch (error) {
    logger.warn('File access audit logging failed', { error: error.message });
    return null;
  }
};

/**
 * Get Dashboard Stats
 */
const getDashboardStats = async () => {
  // One round trip instead of five separate COUNT queries.
  const result = await db.query(`
    SELECT
      COUNT(*)::int                                    AS total,
      COUNT(*) FILTER (WHERE is_verified = FALSE)::int AS pending,
      COUNT(*) FILTER (WHERE is_verified = TRUE)::int  AS verified,
      (SELECT COUNT(*) FROM universities)::int         AS universities,
      (SELECT COUNT(*) FROM departments)::int          AS departments
    FROM users
    WHERE role = 'graduate' AND archived_at IS NULL
  `);
  return result.rows[0];
};

/**
 * Get PUBLIC-safe site statistics for the homepage.
 * Exposes only non-sensitive aggregate counts (no pending/internal numbers).
 */
const getPublicStats = async () => {
  const statsQuery = `
    SELECT
      (SELECT COUNT(*) FROM users WHERE role = 'graduate' AND is_verified = TRUE AND archived_at IS NULL)::int AS verified,
      (SELECT COUNT(*) FROM universities)::int AS universities,
      (SELECT COUNT(*) FROM departments)::int AS departments
  `;

  const result = await db.query(statsQuery);
  const row = result.rows[0] || {};

  return {
    verified: Number(row.verified || 0),
    universities: Number(row.universities || 0),
    departments: Number(row.departments || 0)
  };
};

module.exports = {
  findUserByEmail,
  findAdminByEmail,
  findUserById,
  createUser,
  createAdmin,
  updateUserProfile,
  updateGraduateAdmin,
  findAllVerifiedUsers,
  countAllVerifiedUsers,
  findAllVerifiedUsersAdmin,
  findPublicUserById,
  findPendingUsers,
  verifyUser,
  rejectUser,
  rejectAndPurgeGraduate,
  deleteGraduate,
  purgeArchivedGraduate,
  deleteUserById,
  findAllAdmins,
  incrementAdminLoginAttempts,
  resetAdminLoginAttempts,
  logAuditEvent,
  logFileAccessEvent,
  archiveGraduate,
  restoreGraduate,
  getDashboardStats,
  getPublicStats
};
