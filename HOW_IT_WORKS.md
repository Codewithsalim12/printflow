# PrintFlow — Complete Step-by-Step Operations & Money-Flow Guide

This guide explains how **PrintFlow** works end-to-end for all three participants:
1. **You — SaaS Website Owner** (platform operator running PrintFlow)
2. **Your Customer — Cyber Café / Xerox Shopkeeper** (subscribes to a PrintFlow plan)
3. **End-Users — Walk-in Print Customers** (scan the counter QR, upload files, pay, and collect prints)

---

## 1. System Architecture at a Glance

```mermaid
flowchart LR
    U["End-User Phone (/print/slug)"] -->|1. Upload PDF/Photo + Settings| API["PrintFlow Cloud API (Next.js)"]
    API -->|2. Store Temp File| ST["Storage (Local ./uploads or Cloudflare R2)"]
    API -->|3. Save Job & Calculate ₹| DB["PostgreSQL (Prisma)"]
    U -->|4a. Pay Online / UPI| PAY["UPI QR / Razorpay Webhook"]
    SH["Shopkeeper (/dashboard)"] -->|4b. Cash Approve & Print| API
    PAY -->|5. Mark PAID & QUEUED| DB
    AG["Windows Print Agent on Shop PC"] -->|6. Poll Every 2.5s| API
    AG -->|7. Silent Print (SumatraPDF)| PR["Physical Printer (Brother / HP / Epson)"]
    AG -->|8. Shred Temp File + Update PRINTED| API
```

---

## 2. How It Works for You (Website Owner)

### A. Hosting & Infrastructure You Manage
1. **Web App (`Next.js 16.5.0`)**: Serves landing page (`/`), shop onboarding (`/signup`, `/login`), shopkeeper console (`/dashboard`), and mobile customer print portal (`/print/[slug]`).
2. **PostgreSQL Database ([prisma/schema.prisma](prisma/schema.prisma))**: Stores shops, owner logins, pricing rules, synced printers, print jobs, payments, and shop subscriptions.
3. **Temporary File Storage ([src/lib/storage.ts](src/lib/storage.ts))**:
   - **Local Dev**: Saves files to `./uploads`.
   - **Cloud Production**: Set `STORAGE_PROVIDER="r2"` and configure Cloudflare `R2_*` credentials in `.env`. Files are automatically deleted immediately after printing completes.
4. **Payment Gateway ([src/lib/razorpay.ts](src/lib/razorpay.ts))**:
   - Powered by `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.
   - When placeholder credentials are in `.env`, Razorpay runs in automatic **Sandbox / Mock Mode** (`order_mock_*`) for risk-free testing.

### B. How Shopkeepers Purchase a Plan & How Subscriptions Work
1. A shopkeeper visits `/signup` ([src/app/signup/page.tsx](src/app/signup/page.tsx)) and enters:
   - **Shop Name**, **Owner Name**, **Mobile/WhatsApp**, **Email**, **City**, optional **UPI ID**, and **Password** (`scrypt` salted hash).
   - Selects a **Plan** ([src/lib/store.ts](src/lib/store.ts)):
     | Plan Code | Duration | Listed Price |
     |---|---|---|
     | `FREE_TRIAL` | 2 days | ₹0 |
     | `BASIC` | 30 days | ₹49 |
     | `STANDARD` | 180 days | ₹249 |
     | `PRO` | 365 days | ₹499 |
     | `LIFETIME` | ~100 years (`36500` days) | ₹1,499 |
2. `POST /api/auth/signup` atomically creates:
   - A unique **Shop ID** (e.g. `PF-CITYXE-7165`), URL slug (`/print/city-xerox-hub`), **Counter Code**, and secret **Agent Token**.
   - Default `PricingRule` rows (`A4` & `Legal`, B&W/Colour, Single/Duplex).
   - A `Subscription` row with `startsAt` and `expiresAt`.
   - An authenticated session cookie (`printflow_session`), signing them straight into `/dashboard`.
3. **Automatic Subscription Enforcement**:
   - Every time an end-user tries to upload a document (`POST /api/jobs`), `isShopSubscriptionActive()` verifies `shop.status === "ACTIVE"` and `subscriptionExpiresAt > now`.
   - If expired or suspended, uploads return **HTTP `402`** with a renewal notice.

> **Important Note on Plan Checkout Today:** Self-serve Razorpay checkout for *buying/renewing* the SaaS subscription plan itself is not yet wired to charge money at `/signup` — plans activate immediately upon registration. For production billing, you can either collect the plan fee via your Razorpay Payment Link / WhatsApp and mark the shop active, or add a Razorpay subscription checkout route before opening public paid signups.

---

## 3. How It Works for Your Customer (Shopkeeper)

### Step 1: Register & Log In
- Register at `/signup` or log in at `/login` using **Email or Shop ID + Password** *(Demo account: `sharma@printflow.in` / `demo1234`)*.
- Inside `/dashboard`, the shopkeeper sees their **Shop ID**, **Counter Code**, **Plan & Expiry**, and live incoming queue.

### Step 2: Configure Shop Rates, UPI ID & Default Printers
- Open **Rates & Payment Settings** (`Rates & UPI` tab on `/dashboard`):
  - **Shop Display Name**
  - **Shop UPI ID** (e.g. `9876543210@paytm` or `sharma.cyber@upi`)
  - **Default Black & White Printer** & **Default Colour Printer** (dropdown populated automatically from the Windows PC agent)
  - **Per-Page Rate Card**:
    - A4 B&W Single (default `₹2`)
    - A4 B&W Duplex / Both Sides (default `₹3`)
    - A4 Colour Single (default `₹10`)
    - A4 Colour Duplex (default `₹18`)
    - Legal B&W Single (default `₹3`, Duplex auto-calculated at `1.6x` or `₹5` default)
    - Minimum Order Charge (default `₹2`)

### Step 3: Connect the Shop Windows PC (One-Time Setup)
1. Click **Connect Printer** on `/dashboard` and download the personalized zip (`/api/agent/download`), which already embeds that shop's `apiUrl`, `shopId`, and secret `agentToken` inside `config.json`.
2. Extract the zip on the shop's Windows PC and double-click:
   - `start-agent.bat` (or `PrintFlow-Agent.exe` if compiled via `npm run agent:build-exe`) to run right away.
   - `install-autostart.bat` once so the agent starts silently in the background every morning when Windows boots (`run-silent.vbs`).
3. The agent runs a native Windows PowerShell printer scan (`Get-Printer`) every 20 seconds, automatically detecting all USB/Wi-Fi/LAN printers (Brother, HP, Epson, Canon, etc.) and syncing them to `/dashboard`.

### Step 4: Display Counter QR Standee
- Click **Print Standee QR** on `/dashboard` to print the counter standee linking directly to `/print/<shop-slug>`.

### Step 5: Daily Operations & Accounting
- **Online-paid jobs** go straight to `QUEUED` and print automatically on the assigned physical printer with **zero clicks**.
- **Pay at Counter (Cash)** jobs show in the queue as `AWAITING_PAYMENT` — once the customer hands cash (or pays the counter soundbox), the shopkeeper clicks **Approve & Print**.
- Open the **Reports & Daybook** tab anytime (`Today`, `Last 7 Days`, `All Time`) to view Cash vs. Online UPI revenue, B&W vs. Colour page totals, and export an Excel-ready **CSV Daybook**.

---

## 4. How It Works for End-Users (Walk-In Customers)

1. **Scan QR (Zero App, Zero Login)**:
   - End-user scans the shop's counter standee QR on their phone, opening `/print/<shop-slug>`.
2. **Upload & Configure Print**:
   - Uploads any PDF, JPG, or PNG (up to 50 MB).
   - Chooses **Total Pages**, **Copies**, **B&W vs. Colour**, **Single vs. Both Sides (Duplex)**, and enters **e-Aadhaar / PDF Password** if the PDF is locked.
3. **Pay & Track Live**:
   - Picks **Pay at Counter** (gets Token ID like `#job_1YL2UDU`, pays shopkeeper, waits for 1-click approval) OR **Instant UPI** (pays via Razorpay Checkout, Dynamic UPI QR, or 1-tap `upi://pay` button).
   - Watches live progress on screen: *Uploaded* → *Payment Confirmed* → *Printing via Shop Agent* → *Printed & Auto-Deleted*.
4. **Privacy Guarantee**:
   - Immediately after SumatraPDF sends the job to the Windows printer spooler:
     - The agent deletes the temp file from `agent/temp_print_spool/`.
     - `POST /api/agent/jobs/[id]/status` deletes the file from `./uploads` (or Cloudflare R2) and clears `pdfPassword`, setting `fileDeletedAt` in PostgreSQL.

---

## 5. Exact Pricing Formula & How Money Reaches the Shopkeeper

### A. How Print Price Is Calculated ([src/app/api/jobs/route.ts](src/app/api/jobs/route.ts))
Both the live customer preview (`/print/[slug]`) and the server (`POST /api/jobs`) compute the final bill identically using the shop's saved `PricingRule` matrix:

```text
chargeableUnits = isDuplex ? ceil(totalPages / 2) : totalPages
calculatedAmount = max(minimumOrder, chargeableUnits * perPagePrice * copies)
```

**Worked Examples (using default rates):**
- **4 pages B&W Single, 1 copy**: `4 * ₹2 * 1 = ₹8.00`
- **5 pages B&W Duplex (both sides), 1 copy**: `ceil(5/2) = 3 sheets` → `3 * ₹3 * 1 = ₹9.00`
- **1 page Colour Single, 2 copies**: `1 * ₹10 * 2 = ₹20.00`
- **1 page B&W Single (`₹2`), if shop's `minimumOrder` = `₹5`**: `max(5, 2) = ₹5.00`

### B. How End-User Payments Are Credited to the Shopkeeper's Account

PrintFlow supports **3 payment flows**:

| Payment Path | How Money Moves | Verification Trigger | Fee |
|---|---|---|---|
| **1. Pay at Counter (Cash / Counter QR)** | End-user hands cash or pays the shopkeeper's counter Paytm/PhonePe QR directly. | Shopkeeper clicks **Approve & Print** on `/dashboard` (`POST /api/jobs/[id]/counter-approve`). | ₹0 |
| **2. Direct UPI QR / 1-Tap Intent (`upi://pay`)** | Uses the shopkeeper's saved **`upiId`**. Money transfers from customer's GPay/PhonePe **directly into the shopkeeper's bank account**. | Customer scans `/api/qr/upi` or taps `upi://pay` app link, then taps verify (`POST /api/jobs/[id]/pay-upi`). *(Note: Peer UPI links have no bank callback webhook, so shopkeeper can verify soundbox/notification or enable Razorpay below for automated confirmation.)* | 0% MDR (NPCI UPI rule) |
| **3. Razorpay Gateway + Webhook** | End-user clicks **Pay with Razorpay Gateway**. Gateway order created via `POST /api/payments/razorpay/order`. | Cryptographic HMAC-SHA256 verification via `POST /api/payments/razorpay/verify` and server webhook `POST /api/webhooks/razorpay` (`payment.captured` / `order.paid`). Immediately transitions job to `PAID` + `QUEUED`. | Per Razorpay merchant plan |

#### Important SaaS Architecture Note on Crediting Multi-Tenant Razorpay Payments:
Currently, `src/lib/razorpay.ts` uses **one global `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`** from `.env`. That means:
- For **your own shop** (single-tenant deployment): All Razorpay settlements go directly to your linked bank account.
- For **multiple independent shopkeepers** using Razorpay Checkout: Money settles into **your** Razorpay platform account unless you choose one of two standard SaaS payout models:
  1. **Zero-Intermediary UPI / Counter Model (Already Built)**: Shops use their own `upiId` (Direct UPI QR / 1-Tap `upi://pay`) + Counter Soundbox + **Approve & Print**, so money goes 100% straight into each shopkeeper's bank without touching your account.
  2. **Automated Razorpay Route Split (Next Evolution when scaling)**: Add a `razorpayLinkedAccountId` field per `Shop` and pass Razorpay `transfers` in `createRazorpayOrder()`, so Razorpay automatically routes `(totalAmount - platformFee)` into that specific shopkeeper's bank account and sends the webhook to auto-print.

---

## 6. Quick Reference: Key Routes & Commands

- **Landing Page**: `/`
- **Shopkeeper Registration**: `/signup`
- **Shopkeeper Login**: `/login` *(Demo: `sharma@printflow.in` / `demo1234`)*
- **Shopkeeper Console**: `/dashboard` *(Queue, Reports & CSV Daybook, Rates & UPI, Connect Printer, Counter QR)*
- **End-User Print Portal**: `/print/<shop-slug>` *(e.g. `/print/sharma-cyber-cafe`)*
- **Build Standalone Windows `.exe`**: `npm run agent:build-exe` → outputs `agent/PrintFlow-Agent.exe`
