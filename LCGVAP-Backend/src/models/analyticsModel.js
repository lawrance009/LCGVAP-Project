/**
 * analyticsModel.js
 * Aggregates for the admin dashboard. Every query is read-only and returns
 * small result sets (counts per month, per university, per degree type).
 */
const db = require('../config/db');

// Registrations and verifications per calendar month for the last 12 months,
// including months with no activity (so the chart has no gaps).
const getMonthlyActivity = async () => {
  const { rows } = await db.query(`
    WITH months AS (
      SELECT generate_series(
        date_trunc('month', CURRENT_DATE) - INTERVAL '11 months',
        date_trunc('month', CURRENT_DATE),
        INTERVAL '1 month'
      ) AS month
    )
    SELECT
      to_char(m.month, 'YYYY-MM') AS month,
      COALESCE(r.registered, 0)::int AS registered,
      COALESCE(v.verified, 0)::int   AS verified
    FROM months m
    LEFT JOIN (
      SELECT date_trunc('month', created_at) AS month, COUNT(*) AS registered
      FROM users WHERE role = 'graduate'
      GROUP BY 1
    ) r ON r.month = m.month
    LEFT JOIN (
      SELECT date_trunc('month', verified_at) AS month, COUNT(*) AS verified
      FROM users WHERE role = 'graduate' AND verified_at IS NOT NULL
      GROUP BY 1
    ) v ON v.month = m.month
    ORDER BY m.month
  `);
  return rows;
};

const getRegisterSummary = async () => {
  const { rows } = await db.query(`
    SELECT
      COUNT(*) FILTER (WHERE is_verified AND archived_at IS NULL)::int       AS verified,
      COUNT(*) FILTER (WHERE NOT is_verified AND archived_at IS NULL)::int   AS pending,
      COUNT(*) FILTER (WHERE archived_at IS NOT NULL)::int                   AS archived,
      COUNT(*) FILTER (WHERE created_at >= date_trunc('month', CURRENT_DATE))::int  AS registered_this_month,
      COUNT(*) FILTER (WHERE verified_at >= date_trunc('month', CURRENT_DATE))::int AS verified_this_month,
      COUNT(*) FILTER (
        WHERE verified_at >= date_trunc('month', CURRENT_DATE) - INTERVAL '1 month'
          AND verified_at <  date_trunc('month', CURRENT_DATE)
      )::int AS verified_last_month,
      ROUND(AVG(EXTRACT(EPOCH FROM (verified_at - created_at)) / 86400)
        FILTER (WHERE verified_at >= CURRENT_DATE - INTERVAL '180 days')::numeric, 1)::float AS avg_days_to_verify
    FROM users
    WHERE role = 'graduate'
  `);
  return rows[0];
};

// Verified, active graduates per university (largest first).
const getByUniversity = async () => {
  const { rows } = await db.query(`
    SELECT COALESCE(uni.acronym, uni.name, 'Not set') AS label,
           COALESCE(uni.name, 'University not set')   AS name,
           COUNT(*)::int AS count
    FROM users u
    LEFT JOIN universities uni ON uni.id = u.university_id
    WHERE u.role = 'graduate' AND u.is_verified AND u.archived_at IS NULL
    GROUP BY uni.acronym, uni.name
    ORDER BY count DESC, name
  `);
  return rows;
};

// Verified degrees by type (a graduate with two degrees counts twice).
const getDegreeMix = async () => {
  const { rows } = await db.query(`
    SELECT d.degree_type AS type, COUNT(*)::int AS count
    FROM degrees d
    JOIN users u ON u.id = d.user_id AND u.archived_at IS NULL
    WHERE d.is_verified
    GROUP BY d.degree_type
    ORDER BY count DESC
  `);
  return rows;
};

const getDegreeQueue = async () => {
  const { rows } = await db.query(`
    SELECT
      COUNT(*) FILTER (WHERE NOT is_verified AND rejection_reason IS NULL)::int AS pending,
      COUNT(*) FILTER (WHERE is_verified)::int                                  AS verified,
      COUNT(*) FILTER (WHERE NOT is_verified AND rejection_reason IS NOT NULL)::int AS rejected
    FROM degrees
  `);
  return rows[0];
};

// Latest administrator actions from the audit log, with readable names.
const getRecentActivity = async (limit = 8) => {
  const { rows } = await db.query(`
    SELECT a.id, a.action, a.details, a.created_at,
           NULLIF(TRIM(CONCAT_WS(' ', adm.first_name, adm.last_name)), '') AS admin_name,
           NULLIF(TRIM(CONCAT_WS(' ', t.first_name, t.last_name)), '')     AS target_name
    FROM audit_logs a
    LEFT JOIN users adm ON adm.id = a.admin_id
    LEFT JOIN users t   ON t.id   = a.target_user_id
    ORDER BY a.created_at DESC
    LIMIT $1
  `, [limit]);
  return rows;
};

const getDashboardAnalytics = async () => {
  const [monthly, summary, byUniversity, degreeMix, degreeQueue, recentActivity] = await Promise.all([
    getMonthlyActivity(),
    getRegisterSummary(),
    getByUniversity(),
    getDegreeMix(),
    getDegreeQueue(),
    getRecentActivity().catch(() => []), // audit_logs is optional on older databases
  ]);
  return {
    generated_at: new Date().toISOString(),
    summary,
    monthly,
    by_university: byUniversity,
    degree_mix: degreeMix,
    degree_queue: degreeQueue,
    recent_activity: recentActivity,
  };
};

module.exports = { getDashboardAnalytics };
