# Security follow-ups

Open items from the security audit of 30 November 2026. Everything else found
in that audit was fixed; re-test the fixes any time with `npm run security:check`
(backend running).

## 1. Admin lockout can be triggered on purpose

**Status:** open, accepted for now.

Three wrong passwords lock an admin account for 30 minutes
(`users.login_attempts`, `users.locked_until`, see `authController.loginAdmin`).
This stops password guessing, but anyone who knows an admin's email can lock
that admin out on purpose by failing three times, again and again.

Admin emails are harder to discover since the audit (login and OTP forms no
longer reveal them), which lowers the risk without removing it.

**Proper fix:** two-factor sign-in for administrators (an emailed code or an
authenticator app after the password). With a second factor in place the lock
can be gentler, for example a short, growing delay per IP and account instead
of a hard 30-minute lock, because a guessed password alone no longer gets in.

## 2. Public AI assistant costs money per message

**Status:** open, monitor.

`POST /ai/...` (the "Ask the assistant" chat on the public site) is
rate-limited per IP (`AI_PUBLIC_CHAT_RATE_LIMIT_MAX`, `routes/aiRoutes.js`),
but every allowed message is a paid model call. Someone using many IP
addresses could still run up the bill.

**To do:**
- Set a monthly spending limit and usage alerts in the AI provider's dashboard.
- Add a daily cap across all users (stop answering and show a polite message
  once reached), on top of the per-IP limit.
- Keep an eye on the logs for unusual volume.
