# Security operations — owner checklist

This runbook is intentionally non-operational: do not apply dashboard changes,
run production recovery, or deploy without the owner's explicit approval.
Keep screenshots, configuration exports, API tokens, passwords, and unredacted
logs out of the public repository.

## Access and GitHub

- [ ] Confirm each administrative page/API is covered by the intended Access application, including any alternate hostname and preview environment.
- [ ] Restrict to the specific approved administrators; enforce MFA in the identity provider, review session lifetime and removal/revocation procedure.
- [ ] Confirm the Worker uses the expected issuer, audience and admin allowlist; no anonymous fail-open behavior; do not post real assertions.
- [ ] Verify GitHub organization/account 2FA, least-privilege collaborators and deploy token scopes. Review repository branch protections, required reviews and status checks. The security verification workflow is read-only and contains no deployment job.
- [ ] Disable or isolate unwanted automatic previews; use a separate account/environment or distinct D1 binding and Access app for staging. No production mail provider secrets or scheduled jobs in local or preview builds.
- [ ] Review Cloudflare TLS/HSTS, application security settings, edge limits and logs; test CSP in report-only mode privately before enforcing a restrictive public policy.

## D1 backups and recovery (no production access in this audit)

Cloudflare documents point-in-time [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/), with retention depending on database backend and plan (currently 7 days on Free for supported databases). Verify the actual database backend, current plan and retention in the owner dashboard; don't assume backups exist or are recoverable based on this repo.

1. Identify the production binding privately. Record a recovery-point objective and recovery-time objective (suggest initial targets: 24 hours and a same-day restore).
2. Take approved periodic exports to encrypted, access-restricted storage, outside the repository; verify integrity and keep a retention policy. D1 exports include private moderation/subscription records and powerful secrets: handle the whole artifact as sensitive.
3. Rehearse on a separate synthetic D1 database with no production bindings, real addresses, push endpoints, or mail service credentials. Apply migrations and insert synthetic directory, draft/published studies and subscription fixtures; make a local export, restore into a second isolated database, and check row counts, schema, integrity and public/private boundaries. Record elapsed time and results privately.
4. Prior to an approved deployment, establish a rollback point and check migration compatibility. Restoring code does not undo database changes. Restoring an older D1 snapshot can reintroduce revoked subscriptions or delivery state; suppress outbound messaging during recovery, reconcile consent and deduplication, and confirm before reenabling. Rolling back to a Worker version before confirmation-token hashing may require pending readers to request a fresh confirmation link; do not re-enable previously revoked consent.
5. In an actual incident, freeze changes, preserve redacted logs privately, identify the recovery point, obtain approval, and restore only the intended database. Review authorization and content visibility before reopening. Rotate any compromised secrets and prevent replay of notifications. Never test production restore as a rehearsal.

## Data handling and incident response

- [ ] Verify that church contact data is intended for public listing and that directory submission/contact consent is meaningful.
- [ ] Define retention/deletion for feedback, rejected submissions, notification data and backups, including restoration behavior. Consider the sensitivity of information associated with religious affiliation.
- [ ] Restrict D1 and email service access, review provider processing, and regularly check that unsubscribed or expired addresses are not retained unnecessarily.
- [ ] Store provider credentials as secrets, not source, variables exposed to the browser, or log output. Use access-scoped backup keys and documented rotation.
- [ ] Use privacy-preserving logs: action, timestamp, result and non-sensitive correlation ID. Do not log tokens, private email addresses, full URLs containing tokens, push payloads or raw input.
- [ ] Set a responsible reviewer and incident contact; keep account recovery factors secured offline. Investigate unusual publication, admin mutation and delivery behavior. Avoid public disclosure of unresolved security details.

## Local verification

From a checkout with Node 22 (latest patch) or newer, use only local synthetic data:

```sh
npm ci
npm run build
node --test tests/security-regression.test.mjs tests/site-content.test.mjs tests/directory-feedback.test.mjs tests/bible-studies.test.mjs tests/study-reader.test.mjs tests/study-notifications.test.mjs
python3 scripts/security-secret-scan.py
npm audit --audit=true --audit-level=high
```

Use a working Chromium installation for the existing editor test. Never supply real
production tokens or database IDs when running regression tests. Before merging,
check CI results in GitHub and confirm the deployment workflow will only deploy an
explicitly approved main revision. The separate security workflow does not deploy.

## Dedicated Gmail delivery bridge

- [ ] Confirm the Apps Script is owned only by the approved dedicated church account, has appropriate OAuth scopes, is not published as a public web app, and the scheduled trigger is installed only after approval.
- [ ] Confirm the exact sender and bridge secret match privately, verify strong secret generation, rotate it if suspected exposed, and ensure the script's project editors and Worker secret permissions are restricted. Do not put the secret in code or logs.
- [ ] Review the mail-queue migration, claim/ack atomicity, expiry, cancellation and record retention. Pause the trigger and suppress scheduled delivery during staging, backup/restore or rollback. Reconcile claims and unsubscribe state before enabling mail; never replay an ambiguous send automatically.
- [ ] Rehearse the bridge with mocked mail only, no real accounts or recipient data. Any actual account integration test requires explicit approval.
