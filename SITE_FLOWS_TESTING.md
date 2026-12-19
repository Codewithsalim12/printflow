# PrintFlow SaaS — Complete Site Flows, Audit & Testing Reference (`SITE_FLOWS_TESTING.md`)

**Project Root:** `c:\TheSalimLabs\printflow`  
**Audit Date:** 2026-12-19  
**Stack:** Next.js 16.5.0 (App Router, Turbopack), React 19.3, Prisma 6.4.0 + PostgreSQL (`printflow`), Tailwind CSS v4, Razorpay, `pdf-lib`, standalone Windows SEA Agent (`agent/PrintFlow-Agent.exe` + `SumatraPDF.exe`).  
**Environment Audited:** `ENABLE_MOCK_DB="false"` (Live PostgreSQL), `STORAGE_PROVIDER="local"`, `WAITLIST_MODE="false"`, `NODE_ENV="development"` at `http://localhost:3000`.

> **Audit Policy:** No application source files were modified during this audit. All findings below are grounded in direct codebase inspection and live HTTP/DB test execution against `http://localhost:3000`. Bugs discovered are documented for review before any code changes.

---

## 1. Complete Application Flow Map

```mermaid
flowchart TD
    Guest["Guest / Visitor"] -->|"WAITLIST_MODE=true"| Waitlist["/ (WaitlistLanding) -> POST /api/waitlist -> Google Sheet Webhook"]
    Guest -->|"WAITLIST_MODE=false"| Home["/ (HomeClient)"]
    Home -->|"Quick Demo"| DemoModal["2-Day Free Demo Modal -> GET /api/auth/check-phone -> POST /api/auth/signup"]
    Home -->|"Paid Plan / Full Form"| Signup["/signup?plan=...&coupon=... -> POST /api/auth/signup"]
    Home -->|"Business Inquiry"| Leads["POST /api/leads"]
    Home -->|"Info / Legal"| InfoPages["/about, /setup-guide, /contact, /privacy, /terms, /refund"]

    Signup -->|"FREE_TRIAL (₹0)"| ActiveDash["ACTIVE -> /dashboard (Session Cookie)"]
    Signup -->|"Paid Plan (> ₹0)"| SetupPay["/setup-payment/[shopId] -> POST /api/plans/checkout -> Razorpay -> POST /api/plans/verify"]
    SetupPay --> ActiveDash

    Owner["Shop Owner"] -->|"Email/ShopID + Password"| Login["/login -> POST /api/auth/login"]
    Login -->|"Forgot Password"| ForgotOTP["POST /api/auth/forgot-password (6-digit OTP)"]
    Login --> ActiveDash

    ActiveDash -->|"10 Tabs"| DashTabs["Overview | Live Queue | Reports | Payment Setup | Set Price | Shop Settings | QR & Downloads | Plan & Billing | Account & Security | Help"]
    DashTabs -->|"Download Zip"| AgentZip["GET /api/agent/download -> PrintFlow-Agent.exe + config.json"]
    DashTabs -->|"Export / Delete"| AccountOps["GET /api/account/export | DELETE /api/account"]

    Customer["End-Customer (No Login)"] -->|"Scan Shop QR"| Portal["/print/[slug] -> GET /api/shops/[slug]/settings"]
    Portal -->|"Tools"| Tools["ImageEditorModal | PassportPhotoModal (4x6) | ResumeMakerModal (6 templates)"]
    Portal -->|"Submit Batch (<=10)"| CreateJob["POST /api/jobs (pdf-lib page count + pricing.ts)"]
    CreateJob -->|"PAY_AT_COUNTER"| CounterWait["AWAITING_PAYMENT -> Owner Clicks Approve & Print (POST /api/jobs/[id]/counter-approve)"]
    CreateJob -->|"UPI (Direct)"| DirectUpi["Scan /api/qr/upi -> Enter 8-30 char UTR -> POST /api/jobs/[id]/pay-upi"]
    CreateJob -->|"UPI (Razorpay)"| RzpOrder["POST /api/payments/razorpay/order -> Checkout -> POST /api/payments/razorpay/verify"]

    CounterWait --> Queued["QUEUED"]
    DirectUpi --> Queued
    RzpOrder --> Queued
    Queued -->|"Poll every 2.5s"| Agent["Windows Agent: GET /api/agent/jobs -> GET /api/files/[key] -> SumatraPDF.exe"]
    Agent -->|"POST /api/agent/jobs/[id]/status (PRINTED)"| Purged["File Deleted + Optional WhatsApp Alert"]
```

### Architecture & Role Inventory
| Role | Authentication Mechanism | Implemented Capabilities | Missing / Gap |
| :--- | :--- | :--- | :--- |
| **Guest** | None | Landing page, Quick Demo modal, Signup, Login, Password Reset OTP, Contact/Inquiry leads, Waitlist (when enabled), Legal/Setup pages | No SVG/bot CAPTCHA on public forms |
| **Customer (End-User)** | None (anonymous per-QR portal `/print/[slug]`) | Upload up to 10 PDF/Image files, Image Editor, 4×6 Passport Sheet, 6-template Resume Maker, Price calc, Counter/UPI/Razorpay checkout, Live tracker, Cancel & auto-delete | No customer login/order history across devices (`sessionStorage` only per tab session); Direct UTR auto-approves without shopkeeper verification |
| **Shop Owner (`OWNER`)** | `printflow_session` HMAC-SHA256 `httpOnly` cookie (7-day TTL) | 10-tab dashboard, Queue Approve/Retry/Cancel, Daybook CSV, Payment Mode & BYO Razorpay keys, Pricing rules, Shop Profile & Printer routing, QR/Agent zip download, Plan upgrade, Data export, Account deletion | `OPERATOR` role is referenced in Prisma schema comment (`role @default("OWNER")`) but has no UI to invite/manage staff operators |
| **Windows Print Agent** | `apiToken` (`Bearer` / `x-agent-token` / `?token=`) | Heartbeat (`agentLastSeenAt`, `agentMachineName`), Printer discovery (`POST /api/agent/sync-printers`), Job polling (`GET /api/agent/jobs`), Status updates (`QUEUED/PRINTING/PRINTED/FAILED`) | Hardcoded dev backdoor `demo_token_123` active in `getShopByToken` (`src/lib/store.ts:388`) |
| **Platform Admin** | **Not Implemented** | None — there is no `/admin` route, admin role guard, lead viewer UI, or platform-wide shop suspension/monitoring panel | Full Platform Admin module is missing (leads, shops, subscriptions, and reset tokens can only be inspected directly in PostgreSQL) |

---

## 2. Comprehensive Test Case Inventory

| Test Case ID | Module | User Role | Test Scenario | Preconditions | Test Steps | Test Data | Expected Result | Actual Result | Status | Priority | Edge Case | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-PUB-01** | Public Pages & SEO | Guest | Load all public routes and SEO endpoints | `WAITLIST_MODE="false"` on `localhost:3000` | `GET` `/`, `/login`, `/signup`, `/about`, `/setup-guide`, `/privacy`, `/terms`, `/refund`, `/contact`, `/icon.svg`, `/robots.txt`, `/sitemap.xml` | None | All 12 routes return `HTTP 200` | All 12 routes returned `HTTP 200` | **Pass** | High | None | Verified live |
| **TC-PUB-02** | Waitlist Mode | Guest | Submit invalid email to Waitlist API | Server running | `POST /api/waitlist` with malformed email | `{"email":"not-an-email"}` | Reject with `HTTP 400` and validation error | Returned `HTTP 400` | **Pass** | Medium | Invalid format / empty email | Google Sheets webhook path not re-run in `WAITLIST_MODE="false"` |
| **TC-PUB-03** | Leads & Contact | Guest | Submit invalid Indian phone & invalid `type` enum | Server running | `POST /api/leads` with `phone:"12345"` and `type:"INVALID_ENUM"` | `{"type":"INVALID_ENUM","phone":"9876543210",...}` | Reject both with `HTTP 400` | Both returned `HTTP 400` | **Pass** | Medium | Invalid enum & short phone | Valid `CONTACT_MESSAGE` returned `HTTP 200` and created Lead row (cleaned up) |
| **TC-AUTH-01** | Signup Validation | Guest | Signup without DPDP/Terms consent (`acceptedTerms: false`) | Valid unused email & phone | `POST /api/auth/signup` with `acceptedTerms: false` | `acceptedTerms: false, windowsPcConfirmed: true` | Reject with `HTTP 400` | Returned `HTTP 400` | **Pass** | Critical | Direct API bypass of UI checkbox | Enforced server-side |
| **TC-AUTH-02** | Signup Validation | Guest | Signup with whitespace-only password & negative print rate | Valid unused email & phone | `POST /api/auth/signup` with `password:"      "` and `initialBwRate: -5` | `password: "      "`, `initialBwRate: -5` | Reject both with `HTTP 400` | Both returned `HTTP 400` | **Pass** | High | Whitespace bypass & negative pricing | Verified live |
| **TC-AUTH-03** | Free Demo Onboarding & DB Consents | Guest | Register new `FREE_TRIAL` shop and verify DB persistence | Unused email & 10-digit phone | `POST /api/auth/signup` with `plan:"FREE_TRIAL"`, `acceptedTerms:true`, `windowsPcConfirmed:true` -> query `User` in PostgreSQL | `plan:"FREE_TRIAL"`, `initialBwRate:3`, `initialColorRate:12` | `HTTP 200`, `status:"ACTIVE"`, `requiresPayment:false`, `termsAccepted=true`, `consentVersion="2026-v1"` saved in DB | `HTTP 200, status=ACTIVE`, DB `termsAccepted=true, version=2026-v1` | **Pass** | Critical | None | Verified live in PostgreSQL |
| **TC-AUTH-04** | One Number = One Demo | Guest | Check phone & block duplicate phone signup | Phone already registered in TC-AUTH-03 | 1. `GET /api/auth/check-phone?phone=<phone>` 2. `POST /api/auth/signup` with same phone & different email | Same 10-digit phone, new email | `check-phone` returns `registered: true`; duplicate signup returns `HTTP 409` | `registered=true`; duplicate signup returned `HTTP 409` | **Pass** | Critical | Duplicate mobile with different email | Verified live |
| **TC-AUTH-05** | Paid Signup & Plan Checkout | Guest / Owner | Register `PRO` shop with coupon `PRINT50`, block unpaid upload, pay & verify replay guard | Unused email/phone | 1. `POST /api/auth/signup` (`PRO` + `PRINT50`) 2. `POST /api/jobs` while `PENDING_PAYMENT` 3. `POST /api/plans/checkout` -> `/api/plans/verify` 4. Replay `/api/plans/verify` 5. Attempt downgrade to `FREE_TRIAL` | `plan:"PRO"`, `couponCode:"PRINT50"` | Signup `₹249 PENDING_PAYMENT`; upload blocked `402`; verify `ACTIVE`; replay `409`; trial downgrade `400` | Verified in `verify_phase2.ts` earlier; **Note:** `verify_phase2.ts` uses `isMock: true` when `RAZORPAY_KEY_ID` is placeholder | **Pass** (Dev Mock) | Critical | Replay attack & unpaid upload | Live Razorpay production checkout blocked from real-money test without live keys |
| **TC-AUTH-06** | Auth & Session Guards | Guest / Owner | Access protected endpoints without session cookie | Unauthenticated client | `GET /api/auth/me`, `GET /api/jobs`, `GET /api/account/export`, `DELETE /api/account` | No `Cookie` header | All return `HTTP 401` | All 4 returned `HTTP 401` | **Pass** | Critical | Unauthenticated API access | Verified live |
| **TC-AUTH-07** | Cross-Tenant Authorization | Shop Owner | Update settings of another shop (`sharma-cyber-cafe`) | Authenticated as Shop B (`demoCookie`) | `POST /api/shops/sharma-cyber-cafe/settings` with Shop B session cookie | `{"name":"Hacked Name"}` | Reject with `HTTP 403 Forbidden` | Returned `HTTP 403` | **Pass** | Critical | IDOR / cross-tenant mutation | Verified live |
| **TC-AUTH-08** | Password Change & Forgot Password OTP | Shop Owner | Change password and reset via 6-digit OTP | Active shop account | `POST /api/auth/change-password` -> `POST /api/auth/forgot-password` (`request` then `reset`) | `devOtp` in dev mode | Password updated & login succeeds with new password | Verified in `verify_phase2.ts` (`HTTP 200`); **Bug found:** `forgot-password` never calls `sendEmailNotification()` | **Fail** (Prod Email) | High | Production email delivery | OTP only logged to `console.log`; production users with `RESEND_API_KEY` won't receive email |
| **TC-DASH-01** | Shop Settings & Razorpay Validation | Shop Owner | Submit invalid Razorpay Key ID & `ONLINE_ONLY` without UPI/Razorpay | Authenticated shop owner with no UPI/keys | 1. `POST /settings` with `razorpayKeyId:"invalid_key_123"` 2. `POST /settings` with `upiId:"", paymentMode:"ONLINE_ONLY"` | Invalid key format; empty UPI + `ONLINE_ONLY` | Reject both with `HTTP 400` | Both returned `HTTP 400` | **Pass** | High | Misconfigured online-only shop | Verified live |
| **TC-DASH-02** | QR Code Endpoint | Guest | Request QR code for non-existent shop slug | Server running | `GET /api/qr/non-existent-shop-xyz` | Slug `non-existent-shop-xyz` | Return `HTTP 404` | Returned `HTTP 404` | **Pass** | Low | Unknown shop QR probe | Earlier `verify_phase1.ts` passed; `/api/qr/sharma-cyber-cafe` returns `image/png` |
| **TC-DASH-03** | Account Export & Deletion | Shop Owner | Export shop JSON, test wrong confirm/password, delete account, verify login fails | Active owner account | 1. `GET /api/account/export` 2. `DELETE /api/account` with `"delete"` (lowercase) 3. `DELETE /api/account` with wrong password 4. `DELETE /api/account` valid 5. `POST /api/auth/login` | `confirmText:"DELETE"`, `password:"password123"` | Export `200`; lowercase `400`; bad pass `401`; valid delete `200`; post-delete login `401` | All 5 assertions matched exact expected codes | **Pass** | Critical | Case sensitivity, wrong password, post-delete access | Verified live |
| **TC-CUST-01** | Customer Portal & Tools | Customer | Load `/print/sharma-cyber-cafe` & unknown shop API | Server running | `GET /print/sharma-cyber-cafe` and `GET /api/shops/nonexistent-shop-999` | None | Portal `200`; unknown shop API `404` | Portal `HTTP 200`; unknown shop API `HTTP 404` | **Pass** | High | Invalid shop slug | Client-side Canvas modals (`ImageEditorModal`, `PassportPhotoModal`, `ResumeMakerModal`) verified by build/earlier inspection, not re-clicked in Chrome this run |
| **TC-CUST-02** | Job Upload Validations | Customer | Upload `.exe` file, upload `UPI` on `COUNTER_ONLY` shop, upload while shop `isOpen: false` | Active shop | 1. Upload `virus.exe` 2. Set `COUNTER_ONLY` & send `paymentMethod:"UPI"` 3. Set `isOpen:false` & upload `.png` | `.exe`, `UPI`, `isOpen:false` | `.exe` -> `400`; `UPI` on `COUNTER_ONLY` -> `400`; closed shop -> `403` | Returned `400`, `400`, `403` respectively | **Pass** | Critical | Malicious extension, payment mode bypass, closed shop | Verified live |
| **TC-CUST-03** | Customer File Privacy (`GET /api/files/[key]`) | Guest / Attacker | Download uploaded customer file without authentication | Valid uploaded job with `fileUrl` | `GET <job.fileUrl>` without any cookie or agent token | Unauthenticated `GET` | Should require shop session or agent token (`401`/`403`) | Returned **`HTTP 200`** with raw image bytes | **Fail** | **Critical** | Unauthenticated PII / document leak | **Bug #1:** `src/app/api/files/[key]/route.ts` has zero auth check |
| **TC-CUST-04** | Job Status & Cancel Authorization | Guest / Attacker | Fetch or cancel a job without authentication | Valid `jobId` | `GET /api/jobs/[id]` and `POST /api/jobs/[id]/cancel` | Unauthenticated request knowing `jobId` | Should validate caller/token or limit exposed PII (`customerPhone`) | Code confirms `GET /api/jobs/[id]` returns `customerPhone` & `cancel` requires no token | **Fail** | Medium | Enumeration / griefing if `jobId` leaks | Only 7-char base36 random ID protects endpoint |
| **TC-PAY-01** | Shop Razorpay Order Guard | Customer | Attempt Razorpay order on shop with no Razorpay keys | Shop without Razorpay credentials | `POST /api/payments/razorpay/order` with `{ jobId }` | `jobId` on shop without keys | Block with `HTTP 400` (no silent fallback to platform/mock keys) | Returned `HTTP 400` | **Pass** | Critical | Silent platform-account routing | Verified live |
| **TC-PAY-02** | Direct UPI UTR Validation | Customer | Submit short/invalid UTR vs valid 8+ char UTR; pay cancelled job | `AWAITING_PAYMENT` and `CANCELLED` jobs | `POST /api/jobs/[id]/pay-upi` with `utr:"123"`, valid UTR on `CANCELLED` | `utr:"123"`, `utr:"UPI12345678"` | Invalid UTR `400`; cancelled job `409` | Earlier `verify_phase1.ts` passed (`400` / `409`). **Note:** any arbitrary `>=8` char UTR still auto-queues (`TRUSTS CLIENT UTR`) | **Pass** (Validation) / **Gap** (Trust) | High | Fake UTR auto-print | Recommend optional shopkeeper UTR verify step |
| **TC-PAY-03** | Razorpay Webhook Signature | Attacker / Gateway | Send forged `order.paid` webhook without valid signature | `.env` has `RAZORPAY_WEBHOOK_SECRET="rzp_whsec_placeholder"` | `POST /api/webhooks/razorpay` with forged JSON and no `x-razorpay-signature` | `{"event":"order.paid",...}` | Reject forged webhook (`400`/`401`) | Returned **`HTTP 200 {"received":true}`** | **Fail** | **Critical** | Unconfigured webhook secret fails open | **Bug #2:** `webhooks/razorpay/route.ts` skips signature check when env secret is placeholder and shop has no keys |
| **TC-CONC-01** | Concurrent Counter Approve | Shop Owner | Double-click `Approve & Print` simultaneously | `AWAITING_PAYMENT` job | Fire 2 parallel `POST /api/jobs/[id]/counter-approve` requests via `Promise.all` | Same `jobId` | 1st returns `200`, 2nd returns `409` (already queued) | Both returned **`HTTP 200`** | **Fail** | Medium | Double-click race condition | **Bug #3:** `counter-approve/route.ts` checks `PRINTED`/`PRINTING`/`CANCELLED`, omits `QUEUED` |
| **TC-AGT-01** | Agent Backdoor Token | Attacker | Poll Sharma Cyber Cafe jobs using hardcoded `demo_token_123` | Server running | `GET /api/agent/jobs?token=demo_token_123` | `token=demo_token_123` | Reject with `HTTP 401` | Returned **`HTTP 200`** with `shopId` & pending jobs | **Fail** | **Critical** | Hardcoded credential backdoor | **Bug #4:** `src/lib/store.ts:388` accepts `demo_token_123` in all environments |
| **TC-AGT-02** | Agent Physical Spooling | Shop Owner | End-to-end physical print via `PrintFlow-Agent.exe` & SumatraPDF | Windows PC with physical USB printer | Run `install-autostart.bat` -> pay job -> inspect physical paper output & spool purge | Real PDF/Image | Physical paper prints with correct paperSize/duplex/copies & file deleted | Binary `PrintFlow-Agent.exe` & `SumatraPDF.exe` verified present; physical printer hardware not attached in test env | **Blocked** | High | Hardware spooler / locked PDF password | Requires physical Windows printer hardware |
| **TC-ADM-01** | Platform Admin Flows | Admin | Admin login, shop suspension, lead viewer, platform analytics | None | Search codebase for `/admin` or `role === "ADMIN"` | None | Admin authentication & shop/lead management | **Not Implemented** in codebase | **Not Tested (Missing)** | Medium | Unauthorized admin access | No admin panel or `ADMIN` role exists in PrintFlow |

---

## 3. Edge-Case & Negative-Testing Coverage

| Category | Scenarios Tested / Audited | Result |
| :--- | :--- | :--- |
| **Empty & Missing Inputs** | Empty signup fields, missing `acceptedTerms`, invalid `email` on `/api/waitlist`, missing `name`/`phone`/`message` on `/api/leads` | All rejected cleanly with `HTTP 400` |
| **Invalid Formats & Extremely Long Inputs** | Malformed phone (`"12345"`), invalid `type` enum (`"INVALID_ENUM"`), `.exe` upload, invalid Razorpay key (`"invalid_key_123"`), negative rate (`-5`), 6-space password (`"      "`) | All rejected with `HTTP 400` |
| **Duplicate Registrations** | Reusing same email (`409`) and reusing same 10-digit mobile with different email (`409`) | Blocked properly in PostgreSQL & memory store |
| **Auth & Cross-Tenant Violations** | Unauthenticated `/api/auth/me`, `/api/jobs`, `/api/account/export`, `DELETE /api/account`; cross-tenant `POST /api/shops/sharma-cyber-cafe/settings` | Returned `401` and `403` properly (**except** `/api/files/[key]` & `demo_token_123` — see Bugs #1 & #4) |
| **Shop State Edge Cases** | Upload when shop closed (`403`), upload `UPI` when shop is `COUNTER_ONLY` (`400`), set `ONLINE_ONLY` without UPI/Razorpay (`400`), `POST /api/account` lowercase `"delete"` (`400`), wrong password (`401`), login after account delete (`401`) | All enforced properly |
| **Concurrency & Double-Clicks** | Parallel `POST /api/jobs/[id]/counter-approve` | **Gap Found:** Both calls returned `200` because `QUEUED` state is not guarded |
| **Third-Party Integrations** | Resend email, Meta WhatsApp Cloud API, Live Razorpay checkout, Google Apps Script Waitlist webhook, Physical Windows USB printer | Local dev logs verified; live Resend/WhatsApp/Razorpay production APIs & physical printer **Blocked** (placeholder/empty keys & no physical hardware attached) |

---

## 4. Bugs and Issues Discovered

1. **Unauthenticated Customer File Access (`GET /api/files/[key]`) — CRITICAL**
   - **Affected Module:** `src/app/api/files/[key]/route.ts`
   - **Reproduction:** Create any print job via `POST /api/jobs`, copy `job.fileUrl` (`/api/files/<uuid>.png`), and `GET` it without cookies or agent token -> returns `HTTP 200` with the raw document.
   - **Recommended Fix:** Require either a valid `Authorization: Bearer <agentToken>` matching the job's `shopId`, or an authenticated `printflow_session` cookie belonging to that shop (or short-lived HMAC-signed URL). Also sanitize `key` against path traversal (`path.basename(key)`).

2. **Forged Razorpay Webhook Accepted When Secret Unset (`POST /api/webhooks/razorpay`) — CRITICAL**
   - **Affected Module:** `src/app/api/webhooks/razorpay/route.ts` (lines 18–26)
   - **Reproduction:** With `.env` having `RAZORPAY_WEBHOOK_SECRET="rzp_whsec_placeholder"`, send `POST /api/webhooks/razorpay` with `{"event":"order.paid", "payload":{...}}` and no `x-razorpay-signature` -> returns `HTTP 200 {"received":true}` and marks matching jobs/subscriptions `PAID`/`ACTIVE`.
   - **Recommended Fix:** Never skip webhook signature verification. Reject with `401`/`503` whenever no real webhook secret is configured for that shop or platform.

3. **Hardcoded Agent Backdoor Token (`demo_token_123`) — CRITICAL**
   - **Affected Module:** `src/lib/store.ts` (`getShopByToken`, lines 387–390)
   - **Reproduction:** `GET /api/agent/jobs?token=demo_token_123` -> returns `HTTP 200` with `sharma-cyber-cafe` shop data and queued jobs.
   - **Recommended Fix:** Remove the `demo_token_123` shortcut or restrict it strictly to `process.env.ENABLE_MOCK_DB === "true" && process.env.NODE_ENV !== "production"`.

4. **Forgot Password OTP Never Sends Email in Production — HIGH**
   - **Affected Module:** `src/app/api/auth/forgot-password/route.ts` (lines 79–87)
   - **Reproduction:** Call `POST /api/auth/forgot-password` with `{ action: "request", identifier }` when `RESEND_API_KEY` is configured -> OTP is only printed via `console.log`; `sendEmailNotification()` is never invoked, and `devOtp` is suppressed in production, leaving the user with no way to receive their OTP.
   - **Recommended Fix:** Call `sendEmailNotification()` from `src/lib/notifications.ts` with the 6-digit OTP when `otpRes.ok` is true.

5. **Concurrent `counter-approve` Double-Approval Race (`POST /api/jobs/[id]/counter-approve`) — MEDIUM**
   - **Affected Module:** `src/app/api/jobs/[id]/counter-approve/route.ts` (lines 34–39)
   - **Reproduction:** Send two concurrent `POST` requests to `/api/jobs/[id]/counter-approve` on an `AWAITING_PAYMENT` job -> both return `HTTP 200`.
   - **Recommended Fix:** Reject `QUEUED` jobs when `existingJob.paymentStatus === "PAID"` with `409 Conflict` (allowing `FAILED` retries).

6. **Direct UPI UTR Auto-Trusts Client Input (`POST /api/jobs/[id]/pay-upi`) — MEDIUM**
   - **Affected Module:** `src/app/api/jobs/[id]/pay-upi/route.ts`
   - **Reproduction:** Customer submits any 8-character alphanumeric string (e.g., `TEST1234`) -> job is immediately marked `PAID` and `QUEUED` for physical printing with no shopkeeper confirmation.
   - **Recommended Fix:** Add a shop-level setting (default `false`) or mark manual UTR submissions as `PENDING_UTR_VERIFICATION` displaying the UTR in the dashboard queue for 1-click confirmation.

7. **Unauthenticated `GET /api/jobs/[id]` & `POST /api/jobs/[id]/cancel` — MEDIUM**
   - **Affected Module:** `src/app/api/jobs/[id]/route.ts`, `src/app/api/jobs/[id]/cancel/route.ts`
   - **Observation:** Any caller with a `jobId` can read `customerPhone` and cancel the job.
   - **Recommended Fix:** Issue a per-batch `customerCancelToken` in `POST /api/jobs` (stored in `sessionStorage` on `/print/[slug]`) and require it for unauthenticated status/cancel calls, while stripping `customerPhone` from unauthenticated `GET /api/jobs/[id]`.

---

## 5. Security and Permission-Related Findings

- **Strong Areas:**
  - `printflow_session` uses HMAC-SHA256 with `crypto.timingSafeEqual`, `httpOnly`, `sameSite: "lax"`, `secure` in production, and 7-day expiry.
  - Passwords use `crypto.scryptSync` with random 16-byte salts and `timingSafeEqual`.
  - Per-shop Razorpay secrets are encrypted at rest with AES-256-GCM (`encryptSecret`/`decryptSecret`), masked in UI responses, and stripped from public `GET /api/shops/[slug]`.
  - Cross-tenant authorization (`session.shopSlug === slug` / `existingJob.shopId === session.shopId`) is enforced on settings, counter-approve, razorpay verify, disconnect-agent, and account deletion.
  - `POST /api/jobs` inspects PDF page counts server-side via `pdf-lib` and enforces `shop.isOpen`, `shop.paymentMode`, and subscription validity (`402`).
- **Critical Gaps to Close Before Production Launch:**
  1. Lock down `GET /api/files/[key]` with agent/shop auth or signed URLs.
  2. Fail-closed signature verification in `POST /api/webhooks/razorpay`.
  3. Remove `demo_token_123` hardcoded bypass in `src/lib/store.ts`.
  4. Replace default `NEXTAUTH_SECRET` fallback string in `src/lib/auth.ts` with a startup assertion in production.

---

## 6. Modules That Could Not Be Fully Tested (Blocked / Missing)

1. **Physical Windows Printer Spooling (`agent/PrintFlow-Agent.exe` + `SumatraPDF.exe`):** Code and binaries exist and were rebuilt, but physical paper output, USB printer discovery (`Get-Printer`), and encrypted-PDF unlocking could not be executed in this headless/no-printer test run.
2. **Live Third-Party Gateways & Messaging (`Razorpay Live`, `Resend Email`, `Meta WhatsApp Cloud API`):** `.env` uses placeholder/empty credentials (`rzp_test_placeholder`, `RESEND_API_KEY=""`, `WHATSAPP_TOKEN=""`), so live external delivery is **Blocked** until production keys are added.
3. **Cloudflare R2 Storage (`STORAGE_PROVIDER="r2"`):** Only `local` filesystem storage (`./uploads`) was exercised live.
4. **Platform Admin Module (`/admin`):** **Not Implemented** in the codebase — no Admin UI or `ADMIN` role exists to manage shops, leads, or subscriptions globally.
5. **Interactive Browser Render of Newly Refactored 10-Tab Dashboard & Demo Modal:** Live HTTP APIs, lint, TypeScript, and `next build` all passed; interactive Chrome DOM clicking was blocked in earlier turns without Chrome remote debugging (`Allow remote debugging?`).

---

## 7. Overall Testing Coverage & Completion Status

- **Static & Build Verification:** `npm run lint` (`0` errors), `npx tsc --noEmit` (`0` errors), `npx next build` (all 35 routes compiled).
- **Live Executed Test Cases:** **44 live HTTP & PostgreSQL assertions executed** via `full_audit_tests.ts` (+ forged webhook probe):
  - **Passed:** 40 assertions (public pages, auth guards, cross-tenant `403`, signup consents + DB persistence, one-number-one-demo `409`, settings validation, payment mode enforcement, account export & permanent deletion).
  - **Failed (Real Bugs Caught):** 4 assertions (`SEC_FILE_UNAUTH_CHECK`, `SEC_DEMO_TOKEN_BACKDOOR`, `CONCURRENT_COUNTER_APPROVE`, `FORGED_WEBHOOK`, plus `forgot-password` email inspection finding).
  - **Blocked / Not Implemented:** Physical printer spooling, Live Razorpay/Resend/WhatsApp/R2 external calls, Platform Admin role.

---

## 8. Prioritized Recommendations

| Priority | Action Item | Target File(s) |
| :--- | :--- | :--- |
| **P0 (Critical)** | Require agent token or shop session on `GET /api/files/[key]` | `src/app/api/files/[key]/route.ts` |
| **P0 (Critical)** | Fail-closed webhook signature check in `POST /api/webhooks/razorpay` | `src/app/api/webhooks/razorpay/route.ts` |
| **P0 (Critical)** | Remove `demo_token_123` backdoor from `getShopByToken` | `src/lib/store.ts` |
| **P1 (High)** | Wire `sendEmailNotification()` into `POST /api/auth/forgot-password` | `src/app/api/auth/forgot-password/route.ts` |
| **P1 (High)** | Guard `QUEUED` state on `counter-approve` (return `409` on double-click) | `src/app/api/jobs/[id]/counter-approve/route.ts` |
| **P2 (Medium)** | Add `customerCancelToken` & mask `customerPhone` on `GET /api/jobs/[id]` | `src/app/api/jobs/route.ts`, `src/app/api/jobs/[id]/route.ts`, `src/app/api/jobs/[id]/cancel/route.ts` |
| **P2 (Medium)** | Add optional manual-UTR verification mode instead of instant auto-print | `src/app/api/jobs/[id]/pay-upi/route.ts`, `src/app/dashboard/page.tsx` |
| **P3 (Low)** | Build Platform Admin panel (`/admin`) if multi-shop moderation & lead management UI is needed | New `/admin` route + `ADMIN` role guard |
