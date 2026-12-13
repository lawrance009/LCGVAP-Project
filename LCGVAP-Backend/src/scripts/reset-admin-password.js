/**
 * Recover access to an administrator account.
 *
 * Passwords are stored as bcrypt hashes, which cannot be turned back into the
 * password. So a forgotten password is never "retrieved": it is replaced.
 *
 *   npm run admin:accounts                        list admin emails and roles
 *   npm run admin:reset-password -- you@mail.com  set a new password (typed hidden)
 *
 * On Railway, open the backend service's shell and run the same commands with
 * `node src/scripts/reset-admin-password.js ...` so they use the production database.
 *
 * Resetting also clears any login lockout and signs the account out everywhere
 * (all refresh tokens are revoked).
 */
/* eslint-disable no-console */

const readline = require('readline');
const bcrypt = require('bcrypt');

if (!process.env.RAILWAY_ENVIRONMENT && !process.env.RAILWAY_PROJECT_ID && process.env.NODE_ENV !== 'production') {
  require('dotenv').config({ quiet: true });
}

const MIN_LENGTH = 12;
const ADMIN_ROLES = ['admin', 'master_admin'];

const usage = () => {
  console.log(`
Usage:
  node src/scripts/reset-admin-password.js list
  node src/scripts/reset-admin-password.js reset <admin-email>
`);
};

/** Read a line without echoing what is typed. */
const askHidden = (question) => new Promise((resolve) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  let muted = false;
  rl._writeToOutput = (text) => { if (!muted) rl.output.write(text); };
  rl.question(question, (answer) => {
    rl.output.write('\n');
    rl.close();
    resolve(answer);
  });
  muted = true;
});

async function listAdmins(db) {
  const { rows } = await db.query(
    `SELECT email, role, created_at, locked_until > NOW() AS locked
     FROM users WHERE role = ANY($1) ORDER BY role DESC, created_at`,
    [ADMIN_ROLES]
  );
  if (!rows.length) {
    console.log('No administrator accounts exist in this database.');
    return;
  }
  console.log(`\nAdministrator accounts (${rows.length}):`);
  rows.forEach((r) => {
    console.log(`  ${r.role.padEnd(13)} ${r.email}${r.locked ? '  [locked]' : ''}`);
  });
  console.log('');
}

async function resetPassword(db, email) {
  const { rows } = await db.query(
    'SELECT id, email, role FROM users WHERE LOWER(email) = LOWER($1) AND role = ANY($2)',
    [email, ADMIN_ROLES]
  );
  if (!rows.length) {
    console.error(`No administrator account found for ${email}. Run "list" to see admin emails.`);
    process.exitCode = 1;
    return;
  }
  const admin = rows[0];

  if (!process.stdin.isTTY) {
    console.error('Run this in an interactive terminal so the password can be typed hidden.');
    process.exitCode = 1;
    return;
  }

  console.log(`Setting a new password for ${admin.email} (${admin.role}).`);
  const password = await askHidden(`New password (at least ${MIN_LENGTH} characters): `);
  if (password.length < MIN_LENGTH) {
    console.error(`Too short. Use at least ${MIN_LENGTH} characters; a few random words work well.`);
    process.exitCode = 1;
    return;
  }
  const confirm = await askHidden('Type it again: ');
  if (confirm !== password) {
    console.error('The two passwords did not match. Nothing was changed.');
    process.exitCode = 1;
    return;
  }

  const hash = await bcrypt.hash(password, 12);
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `UPDATE users
       SET password_hash = $1, login_attempts = 0, locked_until = NULL, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [hash, admin.id]
    );
    await client.query('UPDATE refresh_tokens SET revoked = TRUE WHERE user_id = $1', [admin.id]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  console.log('Password changed. The account is unlocked and every existing session was signed out.');
}

async function main() {
  const [command, email] = process.argv.slice(2);
  if (!['list', 'reset'].includes(command) || (command === 'reset' && !email)) {
    usage();
    process.exitCode = command ? 1 : 0;
    return;
  }

  const db = require('../config/db');
  try {
    if (command === 'list') await listAdmins(db);
    else await resetPassword(db, email.trim());
  } finally {
    await db.end();
  }
}

main().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});
