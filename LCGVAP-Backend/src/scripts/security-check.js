/**
 * security-check.js — re-runnable live checks for the security fixes.
 * Usage: npm run security:check   (backend must be running on BASE_URL or :5000)
 *
 * Read-only against real data: it signs tokens locally to prove which kinds
 * the server accepts, probes file paths, and sends uploads that must be
 * rejected. It never creates accounts or changes records.
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { generateAccessToken } = require('../utils/jwtUtils');
const { signFileAccessToken } = require('../utils/fileAccessToken');

const BASE = (process.env.SECURITY_CHECK_URL || 'http://localhost:5000').replace(/\/$/, '');
const UPLOADS = path.resolve(__dirname, '../../uploads');
let failures = 0;

const check = (name, ok, detail = '') => {
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const status = async (url, init) => (await fetch(`${BASE}${url}`, init)).status;
const bearer = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

(async () => {
  // ── Uploads: only images are served, decoded paths are checked ──
  const probe = path.join(UPLOADS, 'degree_file-security-probe.jpg');
  const htmlProbe = path.join(UPLOADS, 'security-probe.html');
  fs.writeFileSync(probe, 'x');
  fs.writeFileSync(htmlProbe, '<p>probe</p>');
  try {
    check('Degree file blocked (plain name)', (await status('/uploads/degree_file-security-probe.jpg')) === 403);
    check('Degree file blocked (encoded name %5F)', (await status('/uploads/degree%5Ffile-security-probe.jpg')) === 403);
    check('HTML file in uploads not served', (await status('/uploads/security-probe.html')) === 403);
    check('Encoded extension trick blocked', (await status('/uploads/security-probe%2Ehtml')) === 403);
  } finally {
    fs.rmSync(probe, { force: true });
    fs.rmSync(htmlProbe, { force: true });
  }
  const sampleImage = fs.readdirSync(UPLOADS).find((f) => /\.(jpe?g|png|webp)$/i.test(f) && !f.startsWith('degree_file'));
  if (sampleImage) check('Normal images still served', (await status(`/uploads/${encodeURIComponent(sampleImage)}`)) === 200);

  // ── Tokens: each kind only works for its own purpose ──
  const { rows: [admin] } = await db.query("SELECT id, email, role FROM users WHERE role IN ('admin','master_admin') AND archived_at IS NULL ORDER BY id LIMIT 1");
  const fileToken = signFileAccessToken({ filename: 'x.pdf', userId: admin.id, role: admin.role });
  check('File link cannot be used as a login', (await status('/users/stats', bearer(fileToken))) === 401);

  const legacyToken = jwt.sign({ id: admin.id, email: admin.email, role: admin.role }, process.env.JWT_ACCESS_SECRET, { expiresIn: '1m' });
  check('Untyped token (old format / other purpose) rejected', (await status('/users/stats', bearer(legacyToken))) === 401);

  const noneAlg = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ id: admin.id, role: 'admin', typ: 'access' })).toString('base64url')}.`;
  check('Unsigned "alg:none" token rejected', (await status('/users/stats', bearer(noneAlg))) === 401);

  check('Real admin token accepted', (await status('/users/stats', bearer(generateAccessToken(admin)))) === 200);
  const ghost = generateAccessToken({ id: 2147483000, email: 'ghost@example.invalid', role: 'admin' });
  check('Token for a removed admin refused at once', (await status('/users/stats', bearer(ghost))) === 403);
  check('Anonymous admin request refused', (await status('/users/stats')) === 401);

  // ── Login and OTP forms do not reveal which emails are admins ──
  const login = await fetch(`${BASE}/auth/admin/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'nobody-security-probe@example.invalid', password: 'not-a-real-password' }),
  });
  const loginBody = await login.json();
  check('Unknown admin email gets the generic answer', login.status === 401 && /After 3 failed attempts/.test(loginBody.error || ''), loginBody.error);

  const otpAdmin = await fetch(`${BASE}/auth/otp/request`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: admin.email }) });
  const otpNobody = await fetch(`${BASE}/auth/otp/request`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'nobody-security-probe@example.invalid' }) });
  check('OTP form treats admin emails like unknown ones', otpAdmin.status === otpNobody.status && (await otpAdmin.text()) === (await otpNobody.text()));

  // ── Disguised uploads are rejected and nothing is left on disk ──
  const before = new Set(fs.readdirSync(UPLOADS));
  const form = new FormData();
  form.append('profile_photo', new Blob(['\x89PNG\r\n\x1a\n<html><script>alert(1)</script></html>'], { type: 'image/png' }), 'evil.html');
  const reg = await fetch(`${BASE}/auth/register`, { method: 'POST', body: form });
  await new Promise((r) => setTimeout(r, 300));
  const leftovers = fs.readdirSync(UPLOADS).filter((f) => !before.has(f));
  check('Fake image (HTML inside a PNG) rejected', reg.status === 400, `status ${reg.status}`);
  check('Rejected upload left no file behind', leftovers.length === 0, leftovers.join(', '));
  check('No .html/.svg/.js files in uploads', !fs.readdirSync(UPLOADS, { recursive: true }).some((f) => /\.(html?|svg|js|mjs)$/i.test(String(f))));

  // ── Public data ──
  const { rows: [grad] } = await db.query("SELECT id FROM users WHERE role = 'graduate' AND is_verified = TRUE LIMIT 1");
  if (grad) {
    const body = await (await fetch(`${BASE}/users/${grad.id}/degrees`)).json();
    check('Public degrees hide file names and review notes', (body.degrees || []).every((d) => !('degree_file' in d) && !('rejection_reason' in d)));
  }

  console.log(failures ? `\n${failures} check(s) failed.` : '\nAll checks passed.');
  await db.end?.();
  process.exit(failures ? 1 : 0);
})().catch((err) => { console.error(err); process.exit(1); });
