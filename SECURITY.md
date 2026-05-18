# LingoSpark — Security Runbook

## Incident Response Playbooks

### P1 — Stripe Webhook Failure
**Symptom:** User pays but subscription stays inactive. Admin overview shows sync mismatch (red card).

**Steps:**
1. Open `/admin` → check Subscription Sync card for mismatch
2. Go to Stripe Dashboard → Webhooks → Event Deliveries → find failed event → Resend
3. If still failing: Stripe Dashboard → Customers → find customer → copy `cus_` and `sub_` IDs
4. Run in Supabase SQL Editor:
   ```sql
   UPDATE subscriptions
   SET stripe_subscription_id = 'sub_xxx', status = 'active',
       plan = 'yearly', current_period_end = NOW() + INTERVAL '1 year',
       updated_at = NOW()
   WHERE user_id = '<uuid>';
   ```
5. Ask user to logout and login again

**Root cause check:** Verify `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` exist in Vercel env vars.

---

### P1 — Admin Account Compromised
**Symptom:** Unauthorized access to `/admin`, unknown actions in audit log, MFA warning shows.

**Steps:**
1. Immediately remove compromised email from `ADMIN_EMAILS` in Vercel → redeploy
2. Go to Supabase → Authentication → Users → find admin user → "Sign out user"
3. Rotate `SUPABASE_SERVICE_ROLE_KEY` in Supabase → Settings → API → regenerate
4. Update new key in Vercel env vars → redeploy
5. Review admin_audit_logs for unauthorized actions:
   ```sql
   SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT 50;
   ```
6. If data was accessed: notify affected users per GDPR/privacy policy

---

### P1 — Stripe API Key Exposed
**Symptom:** Key appears in logs, GitHub, or is suspected to be compromised.

**Steps:**
1. Stripe Dashboard → Developers → API Keys → Roll secret key immediately
2. Update `STRIPE_SECRET_KEY` in Vercel env vars → redeploy
3. Stripe Dashboard → Webhooks → Roll endpoint signing secret
4. Update `STRIPE_WEBHOOK_SECRET` in Vercel env vars → redeploy
5. Review Stripe logs for unauthorized API calls

---

### P1 — Supabase Service Role Key Exposed
**Steps:**
1. Supabase → Settings → API → Regenerate service_role key
2. Update `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` in Vercel → redeploy
3. Review api_usage_logs and admin_audit_logs for suspicious activity:
   ```sql
   SELECT * FROM admin_audit_logs WHERE created_at > NOW() - INTERVAL '7 days';
   ```

---

### P2 — Gemini API Key Exposed
**Steps:**
1. Google AI Studio → API Keys → Delete old key → Create new key
2. Update `GEMINI_API_KEY` in Vercel env vars → redeploy
3. Check api_usage_logs for unexpected high usage:
   ```sql
   SELECT COUNT(*), date_trunc('hour', created_at) as hour
   FROM api_usage_logs WHERE api_type = 'gemini'
   GROUP BY hour ORDER BY hour DESC LIMIT 24;
   ```

---

### P2 — User Reports Unauthorized Access
**Steps:**
1. Supabase → Authentication → Users → find user → "Sign out user" (revokes all sessions)
2. Or via API (admin):
   - Call `POST /api/auth/logout-all` with user's Bearer token
3. Check if user has active subscription still valid
4. Advise user to change password and enable Google 2FA

---

### P3 — Anomaly Detection Alert
**Symptom:** Admin overview shows anomaly flag (red bell icon).

**Steps:**
1. Check user's usage in `/admin/usage` → filter by user
2. If legitimate use (teacher bulk-generating) → click Resolve
3. If suspicious → review IP in api_usage_logs:
   ```sql
   SELECT metadata->>'ip' as ip, COUNT(*) as calls, MIN(created_at), MAX(created_at)
   FROM api_usage_logs
   WHERE user_id = '<uuid>' AND created_at > NOW() - INTERVAL '24 hours'
   GROUP BY ip;
   ```
4. If abuse: ban user via Supabase → Authentication → Users → delete user

---

## API Key Rotation Schedule

| Key | Location | Rotate When |
|-----|----------|-------------|
| `STRIPE_SECRET_KEY` | Vercel env | If exposed or compromised |
| `STRIPE_WEBHOOK_SECRET` | Vercel env | If endpoint URL changes or compromised |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel env | If exposed or compromised |
| `GEMINI_API_KEY` | Vercel env | Every 90 days OR if exposed |
| `CRON_SECRET` | Vercel env | If exposed |
| `UPSTASH_REDIS_REST_TOKEN` | Vercel env | If exposed |

**How to rotate:** Update the value in Vercel → Settings → Environment Variables → redeploy.

---

## Security Contacts

- Stripe security: security@stripe.com
- Supabase security: security@supabase.io
- Google (Gemini): https://cloud.google.com/support

---

## Never Do

- ❌ Share admin credentials with anyone
- ❌ Store card numbers, CVV, or bank account data
- ❌ Expose `SUPABASE_SERVICE_ROLE_KEY` in client-side code
- ❌ Return HTTP 200 when webhook DB write fails (Stripe won't retry)
- ❌ Skip MFA on admin accounts
