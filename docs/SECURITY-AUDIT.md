# Solomon’s Porch — defensive security audit

**Date:** 2026-12-23 • **Baseline:** `e574f67038593e510d3772927e2ad6edbc9c77c6`
**Scope:** repository source, configuration, lockfile, migration definitions, Git history, and isolated tests. No requests were sent to the live website to test security, no production database was accessed, and nothing was deployed. This is not a certification or a completed third-party penetration test.

The repository is public. This report deliberately records defensive findings and evidence at a level suitable for public source control; it does not contain working attack recipes, secret material, private contact information, or production identifiers. Keep operational screenshots, real logs, and detailed incident evidence in private owner-controlled storage.

## Method and baseline

Reviewed the application against [OWASP ASVS 5.0.0](https://asvs.owasp.org/) and the [OWASP Top 10:2025](https://top10.owasp.org/2025/). ASVS is the verification framework; Top 10 is an awareness/risk taxonomy. This is a control-area review, not a claim of item-by-item ASVS conformance.

* All 151 tracked text files were retrieved and verified by Git blob SHA; an independent full checkout also contained five image assets. The source inventory includes the Worker entry and routes, app pages, editors, migrations, CI, config and dependency lock. Focused manual review prioritized first-party security-sensitive flows; vendored UI/library internals were not manually audited line by line.
* Reviewed 51 commits reachable from baseline main (62 unique commits across fetched refs). A limited offline credential-signature check covered 278 historical blobs and 156 tracked paths before the new commit. It returned no matches. This is not equivalent to a comprehensive entropy-based scanner or credential revocation check.
* Installed locked dependencies without lifecycle scripts, built with no production D1 ID, and tested in-memory SQLite and local Miniflare, synthetic identities, stubbed provider calls.
* Ran ESLint on 29 app/Worker/editor files: 12 errors and 4 warnings, primarily React hook and Next navigation rules, not validated vulnerabilities. The two hardened trust-boundary modules passed ESLint.
* Tried npm audit twice with bounded timeouts; no advisory response was obtained. Lockfile inspection counted 955 package entries, 949 resolved from the npm registry and six bundled WASM-related dependency entries without individual resolved/integrity fields. Do not treat **npm audit** as verified. An independent offline advisory comparison is recorded below.
* GitHub repository metadata established public visibility and main as default branch. The branch-protection read returned HTTP 403 (integration permission); the repository ruleset list returned empty. Organization-level restrictions and account MFA remain unverified.

## Trust boundaries

Browser → Cloudflare edge / Access → application Worker → D1. Admin requests require a cryptographically validated Access assertion and allowlisted identity. Public routes expose only intended published content, accept directory feedback and manage opt-in notification state. GitHub Actions builds the Worker; email and push providers are separate egress trust boundaries. Preview and local development must not share production bindings or mail credentials.

## Findings and remediation register

Severity is potential impact and likelihood, not a claim that exploitation occurred. **Confirmed** means observed in source or local tests. **Conditional/untested** means live configuration or independent verification is still needed. No confirmed critical or high-severity exploit of the website was established in this non-production review. Known affected dependency ranges are separately classified as a release blocker; deployment reachability is not established.

| ID | Severity | Status | Evidence / affected area | Work and follow-up |
|---|---|---|---|---|
| SP-01 | High | Untested release blocker | Cloudflare Access / GitHub identity policy, alternate Worker host and preview settings; Cloudflare dashboard access stopped at its security verification page; deployment workflow config is repository-visible, actual dashboard rules are not | Verify correct application coverage, approved exact identities, MFA, session lifetime, no bypass policy; confirm preview and Worker host protections privately. |
| SP-02 | Critical (baseline) | Remediated in candidate; residual Moderate, reachability untested | `package-lock.json`; fallback comparison with GitHub-reviewed advisory records identified affected versions, including critical-severity advisories | Compatible direct, transitive and build-tool updates removed all matching Critical and High ranges in the reviewed dataset. Four Moderate matches remain in lockfile dev-only entries; verify CI and review applicability before merge. |
| SP-03 | Medium | Confirmed, hardening implemented | `worker/admin-access.ts`: existing signature, issuer, audience, expiry and email checks; added strict token shape/claim/key checks and bounded certificate lookup | Synthetic signature, wrong identity/audience/issuer, expiry, not-before, key, algorithm and missing-config tests pass. Verify real Access compatibility privately. |
| SP-04 | Medium | Confirmed, hardening implemented | Directory, site content, Bible Studies and notification JSON handlers: consistent early streaming byte limit / JSON type validation needed; feedback already bounded its streaming input | `worker/request-security.ts` and dependent handlers now share bounded, strict UTF-8 parsing and same-origin media validation. Local boundary and functional tests cover this. |
| SP-05 | Medium | Confirmed, hardening implemented | `worker/index.ts`: no shared defensive response header policy across all response paths | Shared nosniff, frame policy, referrer policy and restricted unused browser capabilities added; retains stricter route policies. Public CSP/HSTS are pending compatibility and dashboard review. |
| SP-06 | Medium | Confirmed, partial hardening | `worker/directory-admin.ts`: CSV preview/import integrity and resource boundaries | Bound file and row sizes, reject inconsistent columns, invalidate previous plan when preview starts. Local parser regression passed. Remaining: transactional batch writes, revision/concurrency checks, duplicate-row detection, real-browser preview/apply review and restore rehearsal. |
| SP-07 | Medium | Source-reviewed, residual risk | Public feedback and notification routes; public input validation, request quotas and consent exist | Verify edge limits and logging; consider privacy-preserving rate keys, per-client abuse control, dead-letter handling, bounded public search/paging, and provider quota monitoring. Do not test high traffic on production. |
| SP-08 | Medium | Source-confirmed operational gap | D1 stores notification and moderation state, including private contact data; no documented complete verified recovery process in baseline | A local synthetic SQLite snapshot/restore test passed; actual D1 Time Travel and private export procedures remain untested. Verify recovery before release. |
| SP-09 | Medium | Untested configuration | Deployment workflow targets main; generated Worker bindings and Cloudflare dashboard build/preview behavior are not fully observable | Confirm no preview uses production D1, mail credentials, scheduled jobs or privileged Access policies. Require review and passing security checks before deployment. |
| SP-10 | Medium | Source-reviewed; mitigation pending | Notification privacy, feedback moderation storage and ISP/provider trust boundaries | New email confirmation links use stored digests; malformed subscription requests are rejected before initialization; replay rejection and consent still pass. Legacy short-lived pending links remain supported. Verify retention, remaining token/credential storage, restricted backups and data disclosures; avoid logging private identifiers. Professional review required prior to any schema changes. |
| SP-11 | Low | Confirmed, partial hardening | `.gitignore`, CI | Ignore additional local secrets and recovery formats; redacted history scan, commit-pinned CI actions and verification-only CI added. Use full secret scanning and GitHub push protection privately; no matches in limited scan. |
| SP-12 | Low | Open | Routine logging and change attribution; errors generally generic | Add privacy-safe events for admin mutations, publication, review and notification failures; establish retention, alerting, and review cadence. Avoid payloads, tokens, email addresses, or raw IP addresses. |
| SP-13 | Informational | Verified in scope | Parameterized SQL, server-side validated study document renderer, admin-route checks, consent and visibility tests | Retain and rerun automated tests. These safeguards do not prove the absence of SQL injection, XSS, or authorization defects in all contexts. |

## Control coverage and test evidence

| Control area | Evidence | Confidence / scope |
|---|---|---|
| Authentication and authorization (ASVS authentication, tokens, authorization; Top 10 access control/authentication) | `worker/admin-access.ts` and all five administrative route modules; test checks 9 route paths × 4 methods; asserts storage is untouched on anonymous requests. Tests valid signed synthetic token and rejection cases. | Local source regression; actual IdP, cookie/session, edge policy and revocation not tested. |
| CSRF and request validation | Same-origin and exact JSON media checks for write endpoints, POST confirmation/unsubscribe. GET confirmation does not change state. | Local validation tests and existing functional tests; browser/edge origin behavior pending. |
| Injection | D1 `.prepare().bind()` in directory, feedback, site content, study reader/editor, delivery state; review of constant-built column lists. | Synthetic directory writes including punctuation, duplicate detection and validation; no full database fuzzing. |
| XSS / content encoding | Closed study-node schema with tag/attribute allowlist, URL validation and escaped rendering; admin DOM uses textContent; component HTML sinks inspected. | Existing study test checks renderer rejection/escaping; CSV parser test. Browser-based editor test could not start; comprehensive browser CSP and rendering review pending. |
| Privacy and cryptography | Public readers select visible snapshots; private feedback handling; subscription double opt-in, link confirmation POST, push endpoint allowlist, mock encryption/signature and unsubscribe tests. | Local SQLite and Miniflare; provider configuration, token-at-rest controls, production retention and backups untested. |
| Configuration / supply chain | Lockfile, production deploy conditions, repository rulesets, build scripts, ignored secrets, limited history scan. | Local build verified; dependency advisories pending; GitHub and Cloudflare account permissions unverified. |
| Error handling / logging | Route responses generally generic; no credentials included in new error messages or scanner output. | Existing provider mocks, local tests; production logs and alerting not accessible. |
| Availability | Bounded body reading, CSV size and external YouTube response reads/timeouts; existing notification quotas, feedback throttling. | Only deterministic local tests. No load test or production traffic. |

## Verification results

* Local source-only security regressions: 8 tests passed, including 36 unauthenticated administrative method/route combinations and synthetic directory validation.
* A production-style build with no production credentials or database binding succeeded.
* Focused compiled Worker regression command: see the final verification entry below.
* An earlier full suite had 14 passes and 2 failures. Both failures were reproduced on untouched baseline: preview metadata and catalog animation/scrollbar CSS. They are not attributed to these security changes.
* Chromium editor test could not start because the environment's Chromium launcher points at a missing executable, and Playwright's browser download also failed. Browser behavior remains unverified here; existing browser regression remains in the deployment workflow.
* npm audit: unsuccessful due to timeout; not a finding of zero vulnerabilities. The security workflow will run a fresh registry check on GitHub. An offline GitHub Advisory Database comparison found known affected version ranges (see below).
* No live verification or production configuration/data changes.

## Before merge or any deployment

1. Review this branch and validate CI results; resolve red or unavailable dependency/security checks. No automatic merge.
2. Confirm Cloudflare Access / GitHub policies and preview isolation against the checklist in [SECURITY-OPERATIONS.md](SECURITY-OPERATIONS.md).
3. Rehearse D1 backup and restore against a separate synthetic database; verify private-data retention and mail suppression.
4. Run local browser functionality and security checks with a working Chromium installation. Review public CSP and external integrations in a private staging environment.
5. Have an independent professional review the actual deployment and code; decide remediation priority for conditional risks. Do not interpret this report as a guarantee of security.

## Static security linter and offline dependency comparison

The additional security-specific ESLint plugin (eslint-plugin-security 4.2.1, outside the application dependency tree) examined 105 first-party/template source files. It emitted 38 heuristic warnings: 33 dynamic object index operations, four regular expressions and one apparent timing comparison. Manual examination found that many were fixed-field allowlists, ordinary route comparisons or bounded editor values, not confirmed flaws. These signals should be reviewed again by the independent reviewer; static patterns alone do not prove reachability or absence of defects.

The fallback scan used [GitHub Advisory Database](https://github.com/github/advisory-database) at commit `7ade0a60e77949b38907ba68c900cbbe423b1069`. It parsed 38,877 GitHub-reviewed JSON records, excluding withdrawn advisories, and compared npm affected-version ranges to installed versions in the lockfile using semver. One unsupported range event was flagged for separate manual verification. This is a preliminary independent comparison, not the npm advisory API, a full dependency graph reachability analysis, or a substitute for a maintained scanner.

Baseline matches: 127 distinct advisory/package/version combinations (117 unique advisories; 25 packages), of which 50 matched entries not marked dev-only by the lockfile and 77 matched dev-only entries. Severity: 8 Critical, 57 High, 50 Moderate, 12 Low. These are affected dependency ranges, **not confirmed vulnerabilities exploitable in the website**. Dev-dependency classification is not proof a package is absent from bundled runtime output. Framework, bundler and build-chain upgrades need compatibility validation. Any exact provider advisory details should be assessed privately before publication of an operational risk assessment.

## Final verification entry

### Dependency remediation

| Reviewed advisory severity | Baseline matches | Hardening candidate matches |
|---|---:|---:|
| Critical | 8 | 0 |
| High | 57 | 0 |
| Moderate | 50 | 4 |
| Low | 12 | 0 |
| **Total** | **127** | **4** |

This is a 96.9% reduction in distinct matched advisory/package/version combinations in the same data snapshot, not a 96.9% reduction in website risk. The remaining matches are in developer/build dependencies (old esbuild transitively required by legacy Drizzle tooling, minimatch in TypeScript ESLint, and satori in the framework's OG dependency). No critical/high matches remain in this particular reviewed dataset. Further upgrades across incompatible dependency constraints are deferred for a separate compatibility review. The official npm advisory API could not be reached; CI checks and a maintained independent scanner are still required.

The branch updates Next, React and React Server Components, Vite, Zod, compatible transitive dependencies, and Cloudflare build/test tooling. The two narrow npm overrides stay within the relevant dependency's major version and remove affected versions from the lockfile. Miniflare 5 necessitated replacing the older implicit module glob with an explicit manifest of the same locally built modules; the full public/private-content assertions are unchanged. Inspect the generated Wrangler configuration in a private staging environment before deployment, because Cloudflare build tooling changed. Root package versions are intentionally exact where updated.

### Local final verification

Provisioning and build used the dependency lock with lifecycle scripts disabled during installation and no production credentials. The SQLite backup/restore rehearsal validated integrity, schema presence, published-vs-draft visibility and inactive subscription state, without real D1 or mail providers. Both unrelated legacy UI failures were reproduced on baseline. Full browser and npm-registry advisory checks remain unavailable locally. See final test counts below.

* Final locked install and production-style build: **passed**.
* Focused security and feature regression assertions: **15/15 passed**.
* Complete non-browser suite: **18/20 passed**. The only two failures remain the pre-existing preview-metadata and CSS utility assertions; neither was suppressed or changed.
* Browser editor test: blocked by missing Chromium executable and failed download; this is an untested area, not a passed check.
* Cloudflare private dashboard: access attempt stopped at the security verification screen. No credentials or subscriber data were requested or collected. GitHub branch protection read was forbidden. Both require owner/private reviewer verification.
* Production site was not probed, deployment was not run, and no production configuration or data was modified.

## Continuation — concurrent notification update and hosted CI

While the audit was underway, main independently advanced to `7403adf8eadbc9d865f74bae29e06b291935becd` (private Gmail delivery bridge). The security candidate incorporates this commit and preserves its feature. The five-file change set, additive mail queue schema, authenticated claim/ack API, and local Apps Script were reviewed; neither a real Gmail account nor the live API was accessed.

* **SP-14 / Medium / confirmed hardening:** new bridge input originally used a post-read length check and initialized storage before validating an authenticated payload. Apply the bounded strict parser and validate method, content type, sender, action, and acknowledgement fields before storage access. Bearer checks remain fail-closed, and confirmation secrets are generated at the authorized claim step, with only a digest persisted. Existing sent pending links remain compatible until expiry; a queued link not yet sent uses the newly generated token. Claim/ack, replay, daily quotas, stale claim handling, unsubscribe, exact Gmail account matching and mock mail delivery regressions passed.
* **Residual private operational review:** verify Apps Script ownership, restricted Script Properties, Worker secret rotation and egress, account MFA, queue retention, privileged bridge logging/replay exposure, authorization and privacy boundaries, and the recovery behavior of queued mail. Keep actual bridge secrets, real recipients and logs private. No live trigger or real email was created or sent by this audit.
* **Updated local results:** production-style build passed; complete non-browser suite 21/23 passed (the same two pre-existing UI assertions). Security-focused suite 18/18 passed. The synthetic backup rehearsal now includes the additive Gmail queue migration and queued-mail state. Limited history scan found no credential-signature matches, including the new source; no claim that all secrets are absent.
* **Hosted CI on the first published candidate:** [Security verification run 51453395349](https://github.com/Strongblood-Sites/Solomons-Porch/actions/runs/51453395349) completed successfully. Regression and dependency-audit jobs both passed. The registry npm audit in CI reported **14 Moderate severity vulnerabilities** and passed its High severity threshold. This count includes dependency-chain effects and differs from the lockfile's four distinct reviewed-advisory matches; neither count is a proof of exploitability. The offline advisory result and dependency lock are unchanged by the Gmail update. The integrated revision must pass its own hosted verification before merge.
