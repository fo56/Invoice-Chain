# InvoiceChain codebase knowledge
| | |
|---|---|
| Documented commit | `d8a6488298d2a0911002395d2af89872a34bc14f` (merge of pull request 1), branch `main` |
| Changes since | Only documentation, example settings files, and the text and settings template written by the deploy script. Application code is the same |
| Written | 2026-12-26 |
| Checks run | Backend tests (16), frontend test (1) and contract tests (70) pass, and the frontend builds (section 13). flake8: 96 findings, including three uses of an undefined name (section 14) |

All paths are relative to the repo root. `path:line` points at the documented commit. Text marked *(inferred: …)* was not confirmed directly in code. Findings come from reading the code, unless the text says otherwise.

## TL;DR
InvoiceChain is a finished demo of an invoice-financing marketplace: small businesses upload invoices, an admin approves them, and investors fund them. It has a Next.js frontend, a FastAPI backend, a separate Python AI service (OCR, anomaly check, risk score) and four Solidity contracts. **Money never moves.** Funding, bidding, escrow and settlement are rows in PostgreSQL, and minting an NFT is the only action that touches a blockchain. The most important thing to know before changing code is that almost all behaviour hangs on the free-text `invoice.status` column, which is changed by many separate handlers in `backend/app/routers/invoice.py`, so read section 7 before adding or renaming a status. Do not put real users or documents on it before fixing the security problems in section 14, above all the two-factor bypass and the publicly served uploads.

## 1. What this system is
Invoice factoring lets a business sell an unpaid invoice at a discount to get cash early. This app models that process for three roles, defined at `backend/app/models.py:22`:

- **Seller** (also called SME): uploads invoices, corrects the OCR result, reports repayment.
- **Investor**: browses the marketplace, funds invoices, bids in auctions, watches a portfolio.
- **Admin**: approves KYC and invoices, reviews fraud flags, closes auctions, confirms settlements, manages users.

The README calls the project finished and no longer actively developed (`README.md:88`). It says plainly that funding, bidding and settlement are simulated (`README.md:90`), and the code agrees: funding returns "Funding simulated successfully" (`backend/app/routers/invoice.py:1696`).

## 2. Features
| Feature | Business purpose | Entry point | Main modules | Depends on |
|---|---|---|---|---|
| Accounts and sessions | Sign up, log in, stay logged in | `backend/app/routers/auth.py:68`, `backend/app/routers/auth.py:167` | `backend/app/services/auth_service.py`, `backend/app/auth/tokens.py` | PostgreSQL |
| Two-factor login (no UI) | Extra login step with a code app | `backend/app/routers/auth.py:269` | `backend/app/services/auth_service.py:181` | pyotp |
| Wallet link and login | Tie a wallet to an account | `backend/app/routers/wallet.py:48`, `backend/app/routers/wallet.py:101` | `backend/app/services/wallet_service.py` | MetaMask |
| KYC | Admin checks identity before trading | `backend/app/routers/kyc.py:35`, `backend/app/routers/kyc.py:116` | `backend/app/services/storage_s3.py:27` | S3 or local disk |
| Invoice upload and OCR | Turn a PDF or photo into fields | `backend/app/routers/invoice.py:239` | `backend/app/services/ai_client.py:11`, `ai/services/ocr.py:188` | AI service, storage |
| Duplicate and anomaly checks | Stop double financing and odd invoices | `backend/app/routers/invoice.py:373`, `backend/app/routers/invoice.py:84` | `backend/app/services/duplicate.py:92`, `ai/services/fraud_anomaly.py:104` | AI service |
| Invoice review | Admin gate before the marketplace | `backend/app/routers/invoice.py:907` | same file | |
| Marketplace and listings | Offer invoices at a fixed price, by share or by auction | `backend/app/routers/invoice.py:481`, `backend/app/routers/invoice.py:508` | same file | |
| Funding | Investor buys an invoice (simulated) | `backend/app/routers/invoice.py:1536` | same file | Approved KYC |
| Auctions | Price discovery by bidding (simulated) | `backend/app/routers/invoice.py:1761`, `backend/app/routers/invoice.py:1986` | same file | Approved KYC |
| Repayment and settlement | Close out a funded invoice (simulated) | `backend/app/routers/invoice.py:1395`, `backend/app/routers/invoice.py:745` | `backend/app/routers/invoice.py:1062` | Admin |
| NFT minting (API only) | Put the invoice hash on chain | `backend/app/routers/invoice.py:1482` | `backend/app/services/minting.py:101`, `backend/app/services/blockchain.py:137` | RPC node, minter key |
| Seller risk score | Rate sellers | `backend/app/routers/sme_dashboard.py:53`, `backend/app/routers/risk.py:248` | `backend/app/services/risk_scoring/risk_service.py:12`, `ai/services/risk_scoring/risk_service.py:42` | AI service |
| Fraud queue | Admin works through flags | `backend/app/routers/risk.py:434` | same file | |
| Investor portfolio | Returns, cash flow, holdings | `backend/app/routers/analytics.py:17` | `backend/app/services/portfolio_service.py:109` | |
| Platform statistics | Admin dashboards | `backend/app/routers/admin_stats.py:41` | `backend/app/services/platform_stats.py` | Redis (optional) |
| Live notifications | Update open pages | `backend/app/routers/notifications.py:10` | `backend/app/services/realtime.py:13` | |

## 3. Tech stack
| Part | Technology | Declared in |
|---|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Radix UI, Recharts, ethers 6, axios, Vitest | `frontend/package.json` |
| Backend | FastAPI 0.109, SQLAlchemy 2, Pydantic 2, python-jose, passlib/bcrypt, pyotp, web3.py 7, boto3, redis, rapidfuzz | `backend/requirements.txt` |
| AI service | FastAPI, pdfplumber, OpenCV, Tesseract, scikit-learn, XGBoost, Python 3.11 image | `ai/requirements.txt`, `ai/Dockerfile:1` |
| Contracts | Solidity 0.8.25, Hardhat 3, viem, OpenZeppelin 5, ERC-1155, Base Sepolia (chain 84532) | `blockchain/package.json`, `blockchain/hardhat.config.ts:31` |
| Data stores | PostgreSQL 15, Redis, MinIO | `docker-compose.yml:3` |

There is no CI, no migration tool and no monorepo tooling. Each folder installs separately.

## 4. Architecture
Source: `docs/diagrams/architecture.mmd`

```mermaid
flowchart LR
  browser["Browser + MetaMask"]
  next["Next.js app<br/>frontend/src/app"]
  mw["Route guard<br/>frontend/src/middleware.ts"]
  api["FastAPI backend<br/>backend/main.py"]
  svc["Services<br/>backend/app/services"]
  ws["WebSocket hub<br/>services/realtime.py"]
  ai["AI service<br/>ai/main.py"]
  pg[("PostgreSQL")]
  redis[("Redis<br/>stats cache")]
  s3[("MinIO or S3<br/>or local uploads/")]
  smtp["SMTP server"]
  nft["InvoiceNFT on Base Sepolia"]
  other["Marketplace, Auction, Escrow<br/>contracts (not connected)"]
  browser --> next
  next --> mw
  mw -->|"GET /auth/me"| api
  browser -->|"REST /api/v1 with cookies"| api
  browser <-->|"/ws/notifications"| ws
  api --> svc
  api --> ws
  svc --> pg
  svc --> redis
  svc --> s3
  svc --> smtp
  svc -->|"/ocr /anomaly /risk-score"| ai
  svc -->|"mint, event polling"| nft
  other -.->|"use the token"| nft
```

The browser calls the backend directly, not through Next.js. The backend address is `NEXT_PUBLIC_API_ORIGIN`, or port 8000 on the current host (`frontend/src/lib/backendOrigin.ts:1`). Login state lives in two HttpOnly cookies, so frontend and backend must share a host name.

The backend is one process with two shared in-memory objects: the WebSocket hub (`backend/app/services/realtime.py:109`) and the rate limiter (`backend/app/services/rate_limit.py:50`). Running more than one worker splits both. The AI service is stateless and has no authentication (`ai/main.py:28`).

Much of the business logic sits in the routers instead of the services. `backend/app/routers/invoice.py` holds review, listing, funding, bidding and settlement.

## 5. Repository map
| Path | What is there |
|---|---|
| `backend/main.py` | App creation, CORS, startup work, public `/uploads` mount |
| `backend/app/routers/` | HTTP handlers, joined together in `backend/app/routers/api.py:19` |
| `backend/app/services/` | Auth, wallet, AI client, storage, blockchain, statistics, portfolio |
| `backend/app/auth/` | Tokens, cookies, password hashing, role and KYC dependencies |
| `backend/app/schemas/` | Pydantic models. Invoice payloads are defined in the router instead (`backend/app/routers/invoice.py:173`) |
| `backend/app/models.py` | Every ORM table |
| `backend/app/database_init.py` | Startup schema changes, used in place of migrations |
| `backend/scripts/` | Create an admin, seed data. **One script deletes data** (section 13) |
| `backend/tests/` | Two test files on SQLite |
| `ai/services/` | `ocr.py`, `fraud_anomaly.py`, `risk_scoring/` (code and `model.json`) |
| `ai/ml/`, `ai/data/`, `ai/scripts/` | Trained anomaly models, training CSVs, training scripts |
| `blockchain/contracts/` | `InvoiceNFT.sol`, `Marketplace.sol`, `Auction.sol`, `Escrow.sol` |
| `blockchain/deployments/` | Generated addresses and ABIs, read by the backend as a fallback |
| `frontend/src/app/` | Pages, grouped as `(marketing)`, `(auth)` and `(dashboard)` |
| `frontend/src/lib/` | API functions, wallet and socket helpers |
| `frontend/src/context/` | Login state and wallet state |
| `frontend/src/components/` | Shared components, `ui/` for basic controls |
| `docs/ui-previews/` | Screenshots used by the README |
| `docs/diagrams/` | Sources of the diagrams in this document |

## 6. Entry points
### Processes
| Process | Start | Code |
|---|---|---|
| Backend | `uvicorn main:app` in `backend/` | `backend/main.py:49` runs schema maintenance and starts the chain sync thread |
| AI service | Docker command | `ai/Dockerfile:20` |
| Frontend | `npm run dev` | `frontend/src/app/layout.tsx:22` sets up providers |
| Chain sync thread | Started by the backend, off by default | `backend/app/services/blockchain_sync.py:279` |

### HTTP routes
All paths start with `/api/v1` (`backend/main.py:99`). "Login" means any signed-in user.

**Auth, `/auth`**

| Route | Access | Code |
|---|---|---|
| POST `/register` | Public, rate limited | `backend/app/routers/auth.py:68` |
| POST and GET `/verify-email` | Public | `backend/app/routers/auth.py:90`, `backend/app/routers/auth.py:101` |
| POST `/resend-verification-email` | Public | `backend/app/routers/auth.py:129` |
| GET `/verification-status` | Public | `backend/app/routers/auth.py:156` |
| POST `/login` | Public, rate limited | `backend/app/routers/auth.py:167` |
| POST `/login/2fa` | Public, needs challenge token | `backend/app/routers/auth.py:195` |
| POST `/refresh`, `/logout` | Refresh cookie | `backend/app/routers/auth.py:210`, `backend/app/routers/auth.py:225` |
| GET `/me` | Login | `backend/app/routers/auth.py:234` |
| POST `/forgot-password`, `/reset-password` | Public | `backend/app/routers/auth.py:243`, `backend/app/routers/auth.py:255` |
| POST `/2fa/setup`, `/2fa/enable`, `/2fa/disable` | Login | `backend/app/routers/auth.py:269`, `backend/app/routers/auth.py:282`, `backend/app/routers/auth.py:294` |

**Wallet, KYC and profile**

| Route | Access | Code |
|---|---|---|
| POST `/wallet/nonce` | Public | `backend/app/routers/wallet.py:36` |
| POST `/wallet/verify-signature` (log in) | Public | `backend/app/routers/wallet.py:48` |
| GET `/wallet/wallets`, POST `/wallet/link` | Login | `backend/app/routers/wallet.py:88`, `backend/app/routers/wallet.py:101` |
| POST `/wallet/ADDRESS/balance`, DELETE `/wallet/ADDRESS` | Wallet owner | `backend/app/routers/wallet.py:129`, `backend/app/routers/wallet.py:162` |
| POST `/kyc/submissions`, GET `/kyc/me` | Login | `backend/app/routers/kyc.py:35`, `backend/app/routers/kyc.py:80` |
| GET `/admin/kyc/submissions`, POST `…/ID/approve`, `…/ID/reject` | Admin | `backend/app/routers/kyc.py:91`, `backend/app/routers/kyc.py:116`, `backend/app/routers/kyc.py:135` |
| GET and PATCH `/profile/me` | Login | `backend/app/routers/profile.py:72`, `backend/app/routers/profile.py:84` |
| GET `/profile/risk-onboarding/status`, PUT `/profile/risk-onboarding` | Login, seller for PUT | `backend/app/routers/profile.py:109`, `backend/app/routers/profile.py:138` |

**Invoices, `/invoice`**

| Route | Access | Code |
|---|---|---|
| POST `/upload` | Seller + KYC, rate limited | `backend/app/routers/invoice.py:239` |
| GET `/` | Login, own invoices only unless admin | `backend/app/routers/invoice.py:454` |
| GET `/marketplace`, GET `/listings` | Login | `backend/app/routers/invoice.py:481`, `backend/app/routers/invoice.py:582` |
| POST `/listings` | Seller + KYC, owner | `backend/app/routers/invoice.py:508` |
| PUT and DELETE `/listings/ID` | Login + KYC | `backend/app/routers/invoice.py:622`, `backend/app/routers/invoice.py:669` |
| GET `/settlements/history` | Login | `backend/app/routers/invoice.py:697` |
| POST `/settlements/ID/confirm` | Admin | `backend/app/routers/invoice.py:745` |
| GET `/ID` | Owner or admin | `backend/app/routers/invoice.py:821` |
| PUT `/ID` | Seller, owner | `backend/app/routers/invoice.py:839` |
| PUT `/ID/review?action=approve` or `reject` | Admin | `backend/app/routers/invoice.py:907` |
| GET `/admin/pending-review`, `/admin/settlement-tracker`, `/admin/flagged` | Admin | `backend/app/routers/invoice.py:1168`, `backend/app/routers/invoice.py:1268`, `backend/app/routers/invoice.py:2144` |
| POST `/ID/repay` | Seller, owner | `backend/app/routers/invoice.py:1395` |
| POST `/ID/mint` | Admin or owner, no KYC check | `backend/app/routers/invoice.py:1482` |
| POST `/ID/fund` | Investor or admin + KYC | `backend/app/routers/invoice.py:1536` |
| GET `/ID/bids` | Login | `backend/app/routers/invoice.py:1711` |
| POST `/ID/bids` | Investor or admin + KYC | `backend/app/routers/invoice.py:1761` |
| POST `/ID/bids/cancel-my-active` | Login + KYC | `backend/app/routers/invoice.py:1892` |
| POST `/ID/auction/close` | Admin | `backend/app/routers/invoice.py:1986` |
| POST `/mint/validate-fractional` | Login | `backend/app/routers/invoice.py:2117` |

**Risk, `/risk`** (admin only for the whole router, `backend/app/routers/risk.py:16`)

| Route | Code |
|---|---|
| GET `/score/SELLER_ID`, `/sellers` | `backend/app/routers/risk.py:248`, `backend/app/routers/risk.py:287` |
| GET `/admin/risk-metrics`, `/admin/fraud-queue` | `backend/app/routers/risk.py:337`, `backend/app/routers/risk.py:434` |
| POST `/admin/manual-fraud-flag` | `backend/app/routers/risk.py:640` |
| GET `/admin/invoice-anomaly-explain/INVOICE_ID` | `backend/app/routers/risk.py:671` |
| POST `/admin/fraud-review/FLAG_ID`, DELETE `/admin/fraud-queue/FLAG_ID` | `backend/app/routers/risk.py:715`, `backend/app/routers/risk.py:764` |

**Dashboards and admin**

| Route | Access | Code |
|---|---|---|
| GET `/analytics/investor/summary`, `/cash-flow`, `/investments` | Investor | `backend/app/routers/analytics.py:17`, `backend/app/routers/analytics.py:28`, `backend/app/routers/analytics.py:37` |
| GET `/analytics/platform/concentration` | Admin | `backend/app/routers/analytics.py:46` |
| GET `/analytics/platform/summary` | Admin or investor | `backend/app/routers/analytics.py:56` |
| GET `/sme/dashboard/summary`, `/sme/dashboard/activity` | Seller | `backend/app/routers/sme_dashboard.py:53`, `backend/app/routers/sme_dashboard.py:116` |
| POST, GET `/admin/users/`; PATCH, DELETE `/admin/users/ID` | Admin | `backend/app/routers/admin_users.py:80`, `backend/app/routers/admin_users.py:112`, `backend/app/routers/admin_users.py:131`, `backend/app/routers/admin_users.py:173` |
| GET `/admin/stats/overview`, `/summary`, `/timeseries` | Admin | `backend/app/routers/admin_stats.py:41`, `backend/app/routers/admin_stats.py:164`, `backend/app/routers/admin_stats.py:191` |
| POST `/admin/stats/refresh` | Admin | `backend/app/routers/admin_stats.py:211` |
| GET `/admin/stats/health-metrics` | Admin or investor | `backend/app/routers/admin_stats.py:233` |
| GET `/admin/stats/blockchain-sync`, `/risk-heatmap` | Admin | `backend/app/routers/admin_stats.py:266`, `backend/app/routers/admin_stats.py:294` |

Outside `/api/v1`: `GET /` always answers "Healthy" without checking anything (`backend/main.py:93`), `/uploads` serves files publicly (`backend/main.py:88`), and WebSocket `/ws/notifications` needs the access cookie (`backend/app/routers/notifications.py:12`).

**AI service** (port 8001, no login): POST `/ocr` (`ai/main.py:28`), `/anomaly` (`ai/main.py:38`), `/risk-score` (`ai/main.py:47`).

### Pages
All under `frontend/src/app/`. The guard in `frontend/src/middleware.ts:22` requires a session for everything except the home, login, register, verify-email and reset-password paths.

- Public: `(marketing)/`, `(auth)/auth/login/`, `(auth)/auth/register/`, `(auth)/verify-email/`
- Any user: `(dashboard)/profile/`
- Seller: `(dashboard)/sme/` with `dashboard/`, `invoices/`, `upload/`
- Investor: `(dashboard)/investor/` with `marketplace/`, `portfolio/`
- Admin: `(dashboard)/admin/` with `dashboard/`, `pending-invoices/`, `kyc/`, `settlement-tracker/`, `risk-metrics/`, `fraud-queue/`, `sellers/` (and one page per seller), `investors/`, `users/`, `analytics/`

The guard restricts `/admin` by role (`frontend/src/middleware.ts:52`) but not the seller and investor areas. There, only the API enforces the role.

## 7. Key flows
### 7.1 Invoice from upload to settlement (main flow)
Source: `docs/diagrams/invoice-lifecycle-sequence.mmd`

```mermaid
sequenceDiagram
  actor Seller
  actor Admin
  actor Investor
  participant API as backend/app/routers/invoice.py
  participant AI as ai/main.py
  participant DB as PostgreSQL
  participant Hub as backend/app/services/realtime.py
  Seller->>API: POST /invoice/upload
  API->>AI: POST /ocr
  AI-->>API: fields and confidence
  API->>DB: insert invoice (pending_review)
  API->>DB: duplicate check matches the new row itself, set flagged
  API-->>Seller: OCR fields to correct
  Seller->>API: PUT /invoice/ID
  API->>AI: POST /anomaly
  API->>DB: save, back to pending_review
  Admin->>API: PUT /invoice/ID/review?action=approve
  API->>DB: approved, open flags resolved
  Note over Seller,DB: The marketplace already shows approved invoices
  opt No screen calls this
    Seller->>API: POST /invoice/listings
    API->>DB: listed, plus auction row if auction
  end
  Investor->>API: POST /invoice/ID/fund
  API->>DB: RepaymentSnapshot, funded, simulated reference
  API->>Hub: invoice_funded
  Seller->>API: POST /invoice/ID/repay
  API->>DB: repayment_processing, SettlementRecord
  Admin->>API: POST /invoice/settlements/ID/confirm
  API->>DB: settled, CreditEvent, credit score change
```

**Upload**

1. The form posts the file (`frontend/src/components/dashboard/InvoiceUpload.tsx:57`). The handler needs a seller with approved KYC (`backend/app/routers/invoice.py:244`, `backend/app/routers/invoice.py:245`).
2. It applies the rate limit (`backend/app/routers/invoice.py:247`), then checks extension (`backend/app/routers/invoice.py:254`), size up to 10 MB (`backend/app/routers/invoice.py:264`) and simple malware signatures (`backend/app/routers/invoice.py:270`).
3. It stores the file in S3 or on local disk (`backend/app/routers/invoice.py:289`).
4. It calls the AI service for OCR (`backend/app/routers/invoice.py:311`). A failure returns 422, but the stored file stays.
5. It hashes the normalised fields with keccak256 (`backend/app/routers/invoice.py:327`, `backend/app/services/hashing.py:79`) and saves the invoice as `pending_review` (`backend/app/routers/invoice.py:337`). The hash is unique (`backend/app/models.py:175`), so an identical invoice gets a 409 (`backend/app/routers/invoice.py:365`).
6. Duplicate detection runs **after** the save and finds the row it just saved (`backend/app/routers/invoice.py:373`, `backend/app/services/duplicate.py:13`). Every new invoice therefore becomes `flagged` (`backend/app/routers/invoice.py:385`), and the anomaly check in the `else` branch is not reached (`backend/app/routers/invoice.py:399`).

**Correct and review**

7. The seller saves the correction form (`frontend/src/components/dashboard/InvoiceCorrection.tsx:71`). The handler recomputes the hash (`backend/app/routers/invoice.py:886`), sets `pending_review` (`backend/app/routers/invoice.py:895`) and runs the anomaly check (`backend/app/routers/invoice.py:896`). This is what clears the false flag from step 6.
8. The admin approves (`backend/app/routers/invoice.py:907`). An unflagged invoice is checked for anomalies once more (`backend/app/routers/invoice.py:928`). Approving one that is already flagged is a manual override. Approval resolves its open flags (`backend/app/routers/invoice.py:938`). Rejection leaves them open (`backend/app/routers/invoice.py:950`).

**List and fund**

9. The marketplace shows `approved`, `listed` and `minted` invoices (`backend/app/routers/invoice.py:494`), so **an approved invoice is on sale without a listing**. Creating a listing (`backend/app/routers/invoice.py:508`) sets type, price and shares, but no screen calls it.
10. The investor checks out (`frontend/src/app/(dashboard)/investor/marketplace/page.tsx:467`). The handler works out what is left to fund (`backend/app/routers/invoice.py:1567`, `backend/app/routers/invoice.py:1571`). It requires whole shares for fractional invoices (`backend/app/routers/invoice.py:1582`) or the full amount otherwise (`backend/app/routers/invoice.py:1617`).
11. It adds a `RepaymentSnapshot`, which is the investor's position (`backend/app/routers/invoice.py:1626`). Status becomes `funded`, or `listed` if shares remain (`backend/app/routers/invoice.py:1637`). It invents an escrow reference (`backend/app/routers/invoice.py:1643`), commits, then writes a `sim_` transaction in a second commit (`backend/app/routers/invoice.py:1660`, `backend/app/routers/invoice.py:1674`).

**Repay and settle**

12. The seller reports repayment (`backend/app/routers/invoice.py:1395`). Status becomes `repayment_processing` and a `SettlementRecord` is added (`backend/app/routers/invoice.py:1430`, `backend/app/routers/invoice.py:1431`).
13. The admin confirms (`backend/app/routers/invoice.py:745`). `_complete_invoice_settlement` updates the latest position (`backend/app/routers/invoice.py:1074`), records a `CreditEvent` (`backend/app/routers/invoice.py:1083`), adjusts the seller's score by days late (`backend/app/routers/invoice.py:1102`) and sets `settled` (`backend/app/routers/invoice.py:1130`).

**Status changes**

Source: `docs/diagrams/invoice-status.mmd`

```mermaid
stateDiagram-v2
  [*] --> pending_review: upload
  pending_review --> flagged: duplicate or anomaly check
  flagged --> pending_review: seller edits
  pending_review --> approved: admin approves
  flagged --> approved: admin override
  pending_review --> rejected: admin rejects
  flagged --> rejected: admin rejects
  rejected --> pending_review: seller edits
  approved --> pending_review: seller edits
  listed --> pending_review: seller edits
  approved --> listed: create listing
  approved --> minted: mint
  minted --> listed: create listing
  listed --> approved: cancel listing
  approved --> funded: full funding or auction close
  listed --> funded: full funding or auction close
  minted --> funded: full funding or auction close
  approved --> listed: partial fractional funding
  funded --> repayment_processing: seller reports repayment
  repayment_processing --> settled: admin confirms
```

The chain sync thread can also set `minted` (`backend/app/services/blockchain_sync.py:83`) and `burned` (`backend/app/services/blockchain_sync.py:141`). Several queries test for `active` and `defaulted`, but nothing sets them.

### 7.2 Login and session
1. The login form calls the auth context (`frontend/src/context/AuthContext.tsx:90`), which posts to `/auth/login` (`backend/app/routers/auth.py:167`).
2. The password is checked (`backend/app/routers/auth.py:177`), then `heal_user_status` marks the account active and verified (`backend/app/routers/auth.py:181`, `backend/app/services/auth_service.py:280`).
3. If 2FA is on and no code was sent, the reply is a challenge token (`backend/app/routers/auth.py:183`). Otherwise a session is created (`backend/app/routers/auth.py:190`).
4. The access token lasts 15 minutes and the refresh token 7 days (`backend/app/auth/tokens.py:32`, `backend/app/auth/tokens.py:33`). A bcrypt hash of the refresh token is stored (`backend/app/services/auth_service.py:132`). Both tokens become HttpOnly cookies (`backend/app/auth/utils.py:9`).
5. Protected routes read the cookie, load the user and reject inactive accounts (`backend/app/auth/dependencies.py:15`, `backend/app/auth/dependencies.py:63`).
6. On a 401, the axios interceptor refreshes once and repeats the request (`frontend/src/lib/api.ts:41`, `frontend/src/lib/api.ts:75`). On page navigation the middleware instead deletes both cookies (`frontend/src/middleware.ts:43`), which defeats the refresh token.

### 7.3 Auction
1. An auction needs a listing of type `auction` (`backend/app/routers/invoice.py:556`), so today it starts with an API call.
2. A bid must reach the asking price, or the highest bid plus an increment that defaults to 100 (`backend/app/routers/invoice.py:1803`). Earlier bids become `outbid` (`backend/app/routers/invoice.py:1825`), and each bidder is notified before the commit (`backend/app/routers/invoice.py:1816`, `backend/app/routers/invoice.py:1858`).
3. An admin closes the auction through the API (`backend/app/routers/invoice.py:1986`). The best active bid wins (`backend/app/routers/invoice.py:2006`), the invoice becomes `funded` (`backend/app/routers/invoice.py:2025`) and a position is created (`backend/app/routers/invoice.py:2030`). There is no closing timer.

### 7.4 Minting an NFT (API only)
1. The owner or an admin posts a recipient address for an `approved` invoice (`backend/app/routers/invoice.py:1482`, `backend/app/routers/invoice.py:1501`).
2. `backend/app/services/minting.py:21` prepares the data. The due date must be an ISO date (`backend/app/services/minting.py:59`), and the rupee amount is converted as if it were ether (`backend/app/services/minting.py:83`).
3. `backend/app/services/blockchain.py:137` checks that the due date is in the future (`backend/app/services/blockchain.py:157`), signs and sends the transaction (`backend/app/services/blockchain.py:198`) and waits up to 60 seconds.
4. The contract refuses a repeated hash (`blockchain/contracts/InvoiceNFT.sol:101`), stores the metadata and mints `supply` shares (`blockchain/contracts/InvoiceNFT.sol:119`).
5. The backend saves the token ID and sets `minted` (`backend/app/services/minting.py:173`, `backend/app/services/minting.py:174`).

Only the hash, face value, due date, share count and URI go on chain. Everything else stays in PostgreSQL and file storage.

## 8. How features interact
- **KYC gates trading.** `require_kyc_approved` looks only at the latest submission (`backend/app/auth/dependencies.py:189`), so uploading a new document locks an approved user out until it is reviewed. Minting skips the check.
- **Editing sends an invoice back to review.** This applies to `approved` and `listed` invoices too (`backend/app/routers/invoice.py:45`, `backend/app/routers/invoice.py:895`), including a fractional invoice that already has investors.
- **Listing blocks minting.** Minting accepts `approved` but not `listed` (`backend/app/routers/invoice.py:1501`), so mint first, then list.
- **Listing rows are secondary.** The marketplace reads `invoice.status` (`backend/app/routers/invoice.py:494`), so changing only a listing's status does not hide the invoice.
- **Settlement feeds the risk score, but the score does not last.** Opening the seller dashboard recalculates and overwrites it (`backend/app/routers/sme_dashboard.py:74`, `backend/app/services/risk_scoring/risk_service.py:32`).
- **Closing a fraud flag does not touch the invoice.** Either outcome also adds the seller to a suppression table (`backend/app/routers/risk.py:740`, `backend/app/routers/risk.py:744`).
- **Notifications** come from invoice handlers through `broadcast_from_sync` (`backend/app/services/realtime.py:88`). When a message has an invoice ID, it reaches only that invoice's subscribers and the named users (`backend/app/services/realtime.py:54`). The `roles` argument does not add anyone.

## 9. Cross-cutting concerns
**Authentication and permissions.** FastAPI dependencies in `backend/app/auth/dependencies.py:135` onwards check role, KYC and wallet ownership. There is no global login check, so **a new route is public unless you add a dependency**. Public routes are the ones marked in section 6, plus `/`, `/uploads` and the AI service.

**Validation.** Pydantic models validate requests. Invoice payloads are at `backend/app/routers/invoice.py:173`. Middleware rejects null bytes in query strings (`backend/main.py:79`). Money is stored as floating point (`backend/app/models.py:151`) and due dates as text (`backend/app/models.py:154`).

**Errors.** Handlers raise `HTTPException`. There is no global error handler. Failures often become normal-looking results:
- The anomaly check answers "do not flag" when the AI service is down (`backend/app/services/ai_client.py:35`).
- The risk score becomes 50 (`backend/app/services/risk_scoring/risk_service.py:18`).
- Failed uploads to S3 go to local disk (`backend/app/services/storage_s3.py:76`).
- Admin statistics in the frontend become zeros (`frontend/src/lib/admin.ts:90`).

**Transactions.** One SQLAlchemy session per request (`backend/app/database.py:90`) with commits inside handlers, often more than one. There are no row locks.

**Caching.** Only platform statistics are cached, in Redis for one hour. The backend carries on without Redis (`backend/app/services/platform_stats.py:34`).

**Rate limiting.** In memory (`backend/app/services/rate_limit.py:7`), only on register, login and upload (`backend/app/routers/auth.py:72`, `backend/app/routers/auth.py:174`, `backend/app/routers/invoice.py:247`).

**Logging.** Standard `logging`, mixed with `print`. There are no request IDs, metrics or tracing.

**Generated files.** `blockchain/scripts/deploy.ts:167` writes `blockchain/deployments/baseSepolia.json` and `addresses.ts`. Do not edit them by hand. Both are tracked in git although `.gitignore` lists them.

**Interface style.** Colours, radii and fonts are tokens in `frontend/src/app/globals.css:3`, with shared classes such as `page-container` and `surface-card` at `frontend/src/app/globals.css:108`. The look follows an external Coinbase-style guide that was never committed. These rules from it match the shared components:
- Use the tokens, not hex values or raw Tailwind colours. Blue (`#0052ff`) is only for primary actions.
- Buttons are pills (`frontend/src/components/ui/button.tsx:8`) and cards have 24px corners (`frontend/src/app/globals.css:118`).
- The guide keeps green and red for text such as gains and losses, not button backgrounds. The destructive button breaks this rule.
- The KYC, pending-invoice and verify-email pages use raw slate and blue classes, so do not copy their styling.

## 10. Data model
Source: `docs/diagrams/data-model.mmd`

```mermaid
erDiagram
  USERS ||--o{ INVOICES : "sells"
  USERS ||--o| CREDIT_HISTORY : "has score"
  USERS ||--o{ KYC_SUBMISSIONS : "submits"
  USERS ||--o{ LINKED_WALLETS : "links"
  USERS ||--o{ REFRESH_TOKENS : "holds"
  INVOICES ||--o{ MARKETPLACE_LISTINGS : "listed as"
  INVOICES ||--o{ MARKETPLACE_AUCTIONS : "auctioned as"
  MARKETPLACE_LISTINGS |o--o{ MARKETPLACE_AUCTIONS : "opens"
  INVOICES ||--o{ AUCTION_BIDS : "receives"
  USERS ||--o{ AUCTION_BIDS : "places"
  INVOICES ||--o{ REPAYMENT_SNAPSHOTS : "funded by"
  USERS ||--o{ REPAYMENT_SNAPSHOTS : "invests"
  INVOICES ||--o{ MARKETPLACE_TRANSACTIONS : "logs"
  INVOICES ||--o{ SETTLEMENT_RECORDS : "repaid via"
  INVOICES ||--o{ CREDIT_EVENTS : "produces"
  INVOICES |o..o{ FRAUD_FLAGS : "no foreign key"
  INVOICES {
    int id PK
    int seller_id FK
    string canonical_hash UK
    string status
    float amount
    string due_date
    string token_id
    string escrow_status
  }
  REPAYMENT_SNAPSHOTS {
    int invoice_id FK
    int investor_id FK
    float funded_amount
    datetime repaid_at
  }
```

| Table | Model | Notes |
|---|---|---|
| `users` | `backend/app/models.py:30` | Role, password hash, 2FA secret, verification flags |
| `linked_wallets`, `wallet_nonces` | `backend/app/models.py:87`, `backend/app/models.py:123` | Nonces last 5 minutes |
| `invoices` | `backend/app/models.py:138` | Unique `canonical_hash`, free-text `status` and `escrow_status` |
| `credit_history` | `backend/app/models.py:198` | One row per seller: score and its inputs |
| `fraud_flags` | `backend/app/models.py:229` | `invoice_id` and `seller_id` have no foreign keys |
| `refresh_tokens`, `email_verification_tokens`, `password_reset_tokens` | `backend/app/models.py:245`, `backend/app/models.py:269`, `backend/app/models.py:283` | Hashed tokens |
| `kyc_submissions` | `backend/app/models.py:308` | PAN card is the only document type (`backend/app/models.py:298`) |
| `platform_stats` | `backend/app/models.py:337` | Saved statistics |
| `repayment_snapshots` | `backend/app/models.py:384` | **An investor's position**, despite the name |
| `credit_events` | `backend/app/models.py:418` | One per settlement |
| `auction_bids`, `marketplace_auctions` | `backend/app/models.py:440`, `backend/app/models.py:483` | |
| `marketplace_listings`, `marketplace_transactions` | `backend/app/models.py:456`, `backend/app/models.py:504` | Transactions are a log of simulated actions |
| `settlement_records` | `backend/app/models.py:526` | Repayment claim and confirmation |
| `blockchain_sync_state` | `backend/app/models.py:549` | Last block read |
| `fraud_queue_suppressions` | `backend/app/routers/risk.py:116` | No model, created with raw SQL when the module loads |

**Schema changes** happen at startup. `create_all` adds missing tables and `_add_columns_if_missing` adds columns (`backend/app/database_init.py:31`, `backend/app/database_init.py:9`). Neither changes or removes existing columns. A failed column change is only logged (`backend/app/database_init.py:26`), and startup continues even if maintenance fails (`backend/main.py:56`). `backend/app/routers/risk.py:22` also changes tables at import.

**On-chain data** in `InvoiceNFT`: hash, face value, due date, supply, amount burned and a settled flag per token (`blockchain/contracts/InvoiceNFT.sol:109`).

## 11. External services and APIs
| Service | Used for | Code | If it is unavailable |
|---|---|---|---|
| PostgreSQL | All data | `backend/app/database.py:84` | Backend cannot work |
| AI service | OCR, anomaly, risk | `backend/app/services/ai_client.py:9` | Upload returns 422. Anomaly and risk fall back silently |
| S3 or MinIO | Invoices and KYC files | `backend/app/services/storage_s3.py:14` | Falls back to local disk, but `S3_BUCKET` must still be set for KYC (`backend/app/services/storage_s3.py:34`) |
| Redis | Statistics cache | `backend/app/services/platform_stats.py:20` | Caching off |
| SMTP | Verification and reset mail | `backend/app/services/email.py:22` | Mail is not sent. Three tries |
| Ethereum RPC | Mint, sync, balances | `backend/app/services/blockchain.py:16`, `backend/app/routers/wallet.py:29` | Minting fails. The app still starts *(inferred: the tests point it at a dead address)* |
| MetaMask | Sign messages, switch network | `frontend/src/lib/web3.ts:168` | Wallet features off |

There are no payment, analytics or error-tracking services.

## 12. Configuration
The backend loads `backend/.env` (`backend/app/database.py:14`) and Hardhat loads `blockchain/.env`. "Example" says whether the key is in the committed example file. Names only, no values.

**Backend**

| Name | Read at | Purpose | Default | Required | Example |
|---|---|---|---|---|---|
| `INVOICE_NFT_CONTRACT_ADDRESS` | `backend/app/services/blockchain.py:17` | Contract to mint on | None | **Yes, the backend will not import without it** (`backend/app/services/blockchain.py:28`) | Yes |
| `JWT_SECRET` | `backend/app/auth/tokens.py:20` | Signs tokens | Random per start | In practice yes | Yes |
| `DATABASE_URL` | `backend/app/database.py:17` | Database | Built from `POSTGRES_*` | One or the other | Yes |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB` | `backend/app/database.py:21` | Fallback connection | `postgres`, empty, `127.0.0.1`, `5432`, `invoice_chain_db` | No | No |
| `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_POOL_RECYCLE_SECONDS`, `DB_POOL_TIMEOUT_SECONDS` | `backend/app/database.py:69` | Connection pool | 5, 10, 1800, 30 | No | No |
| `DB_KEEPALIVES_IDLE`, `DB_KEEPALIVES_INTERVAL`, `DB_KEEPALIVES_COUNT` | `backend/app/database.py:79` | Remote database keepalive | 30, 10, 5 | No | No |
| `ENVIRONMENT` | `backend/app/auth/utils.py:6` | `production` turns on secure cookies | `development` | In production | Yes |
| `FRONTEND_URL` | `backend/main.py:27`, `backend/app/routers/auth.py:109`, `backend/app/services/email.py:17` | CORS and links | `http://localhost:3000` | When deployed | Yes |
| `BACKEND_URL` | `backend/app/services/email.py:18` | Verification link | `http://localhost:8000` | When deployed | Yes |
| `CORS_EXTRA_ORIGINS` | `backend/main.py:39` | More allowed origins | Empty | No | No |
| `AI_SERVICE_URL` | `backend/app/services/ai_client.py:9`, `backend/app/services/risk_scoring/risk_service.py:13`, `backend/app/services/fraud_anomaly.py:13` | AI service | `http://localhost:8001` | No | Yes |
| `INVOICE_STORAGE_MODE` | `backend/app/routers/invoice.py:289` | `s3` or `local` storage | `local` | No | Yes |
| `S3_BUCKET` | `backend/app/services/storage_s3.py:21` | Bucket | None | For KYC and S3 mode | Yes |
| `S3_ENDPOINT_URL`, `S3_REGION` | `backend/app/services/storage_s3.py:15`, `backend/app/services/storage_s3.py:16` | MinIO or region | None | For MinIO | Yes |
| `AWS_ACCESS_KEY_ID` | `backend/app/services/storage_s3.py:39` | Placeholder check here. boto3 reads it as the credential *(inferred: boto3 default behaviour)* | None | For S3 | Yes |
| `MALWARE_SCAN_STRICT` | `backend/app/services/malware_scan.py:47` | Extra image check | `false` | No | No |
| `RL_UPLOAD_LIMIT`, `RL_UPLOAD_WINDOW_SECONDS` | `backend/app/routers/invoice.py:247` | Upload rate limit | 15 in 300 s | No | No |
| `BLOCKCHAIN_RPC_URL` | `backend/app/services/blockchain.py:16` | Chain node for minting | `http://127.0.0.1:8545` | For minting | Yes |
| `MINTER_PRIVATE_KEY` | `backend/app/services/blockchain.py:18` | Signs mints | None | For minting | Yes |
| `WEB3_PROVIDER_URL` or `WEB3_PROVIDER` | `backend/app/routers/wallet.py:29` | Wallet balances | `http://127.0.0.1:8545` | No | No |
| `BLOCKCHAIN_SYNC_ENABLED` | `backend/app/services/blockchain_sync.py:284` | Turn sync on | `false` | No | Yes |
| `BLOCKCHAIN_SYNC_INTERVAL_SECONDS` | `backend/app/services/blockchain_sync.py:291` | Sync interval | 30 | No | No |
| `BLOCKCHAIN_SYNC_START_BLOCK` | `backend/app/services/blockchain_sync.py:32` | First block | Latest | No | No |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SENDER_EMAIL` | `backend/app/services/email.py:12` | Mail | Gmail host, 587, none, none, a noreply address | For mail | Yes |

The Redis address and the token algorithm are not settings. They are fixed in code (`backend/app/services/platform_stats.py:20`, `backend/app/auth/tokens.py:31`).

**Frontend**

| Name | Read at | Purpose | Default | Required |
|---|---|---|---|---|
| `NEXT_PUBLIC_API_ORIGIN` | `frontend/src/lib/backendOrigin.ts:2` | Backend address | Port 8000 on this host | When deployed |
| `NEXT_PUBLIC_RPC_PROVIDER` | `frontend/src/lib/config.ts:4` | Chain node | Base Sepolia public node | No |
| `NEXT_PUBLIC_EXPECTED_CHAIN_ID` | `frontend/src/lib/config.ts:5` | Expected network | `84532` | No |
| `NEXT_PUBLIC_BLOCK_EXPLORER_BASE_URL` | `frontend/src/components/marketplace/CheckoutSidebar.tsx:98` | Explorer link | A Polygon explorer (wrong chain) | No |

**Contracts**

| Name | Read at | Purpose | Default | Required |
|---|---|---|---|---|
| `BASE_SEPOLIA_RPC_URL` | `blockchain/hardhat.config.ts:33` | Node for deploys | Base Sepolia public node | No |
| `DEPLOYER_PRIVATE_KEY` | `blockchain/hardhat.config.ts:34` | Deploys contracts | None | To deploy |
| `BASESCAN_API_KEY` | `blockchain/hardhat.config.ts:43` | Contract verification | Empty | To verify |
| `ROLE`, `ACCOUNT`, `INVOICE_NFT_CONTRACT_ADDRESS` | `blockchain/scripts/grantRole.ts:10` | Grant a role | See script | For that script |

## 13. Build, run and test
| Task | Folder | Command | Source |
|---|---|---|---|
| Start PostgreSQL, Redis, MinIO and AI | root | `docker-compose up -d --build` | `README.md:262` |
| Install frontend | `frontend/` | `npm install` | `README.md:194` |
| Install backend | `backend/` | `pip install -r requirements.txt` | `README.md:215` |
| Install contracts | `blockchain/` | `npm install` | `README.md:202` |
| Run backend | `backend/` | `uvicorn main:app --reload --host 0.0.0.0 --port 8000` | `README.md:307` |
| Create an admin | `backend/` | `python -m scripts.create_admin admin@example.com` | `README.md:313` |
| Run frontend | `frontend/` | `npm run dev` | `README.md:321` |
| Build or lint frontend | `frontend/` | `npm run build`, `npm run lint` | `frontend/package.json` |
| Backend tests | `backend/` | `python -m pytest tests` | `README.md:327` |
| Frontend tests | `frontend/` | `npx vitest run` | `README.md:328` |
| Contract tests | `blockchain/` | `npx hardhat test` | `README.md:329` |
| Compile contracts | `blockchain/` | `npx hardhat compile` | `README.md:285` |
| Deploy contracts | `blockchain/` | `npx hardhat run scripts/deploy.ts --network baseSepolia` | `README.md:292` |
| Lint Python | root | `flake8 backend ai` | Suggestion, uses the `.flake8` file |

**First run.** Set `INVOICE_NFT_CONTRACT_ADDRESS` before starting the backend, even if you will not mint. A well-formed dummy address is enough *(inferred: `backend/tests/conftest.py:11` does this)*.

**Seed scripts.** `backend/scripts/reset_and_seed_invoices.py:61` **deletes all invoices, positions, credit events and fraud flags**, and its default dataset path does not exist (`backend/scripts/reset_and_seed_invoices.py:171`). `seed_all.py` and `seed_risk_data.py` need pandas, which `backend/requirements.txt` lacks.

**What was run.** All 16 backend tests, the frontend test and the 70 contract tests pass, and the frontend production build succeeds. The backend was also started against a temporary PostgreSQL database, where registering, logging in, refreshing a session and the admin-only risk routes worked. The AI service has no tests and was not run, and nobody has clicked through the pages in a browser. flake8 gave 96 findings, and the ones that are real bugs are in section 14.

**Test coverage.** `backend/tests/test_invoice_review_and_access.py` covers review, editing, listing rules, admin access and refresh/logout. `backend/tests/test_auth_wallet_realtime_smoke.py:84` covers password reset, wallet and realtime. The frontend has one test file. There are contract tests for InvoiceNFT, Marketplace and Auction. Nothing tests upload, funding, bids, settlement, minting, 2FA, KYC, the AI service or Escrow.

## 14. Things you must know before changing code
### Security problems
| Problem | Evidence |
|---|---|
| **2FA can be bypassed.** The challenge appears only when no code is sent. Any made-up code skips it and logs in with just the password | `backend/app/routers/auth.py:183` |
| **2FA can be turned off without a code.** Calling setup disables the active secret. Wallet login skips 2FA | `backend/app/services/auth_service.py:210`, `backend/app/routers/wallet.py:76` |
| **Uploads are public.** Locally stored invoices, and KYC documents after an S3 failure, are served without login | `backend/main.py:88`, `backend/app/services/storage_s3.py:49` |
| **Deactivated users can return.** Password login marks the account active again | `backend/app/routers/auth.py:181`, `backend/app/services/auth_service.py:280` |
| **Reset links can be reused** until they expire after an hour, because the token is not marked used | `backend/app/routers/auth.py:255`, `backend/app/services/auth_service.py:216` |
| **Refresh tokens are not really distinguished.** bcrypt reads only 72 bytes, and one user's tokens share those bytes. Logout ends every session, and an old token works again after the next login *(inferred: from the token layout and bcrypt's limit)* | `backend/app/services/auth_service.py:100`, `backend/app/services/auth_service.py:134` |
| **The uploaded file name is not cleaned** before it goes into a local path. The S3 code does clean it | `backend/app/routers/invoice.py:305` |
| **Verification tokens and email addresses are printed** to the log | `backend/app/routers/auth.py:113`, `backend/app/routers/auth.py:119` |
| **Every logged-in user can read an invoice's bids** | `backend/app/routers/invoice.py:1711` |
| **Email addresses can be probed** through resend and verification status | `backend/app/routers/auth.py:144`, `backend/app/routers/auth.py:160` |
| **The AI service has no login** and Docker publishes its port | `ai/main.py:28`, `docker-compose.yml:43` |

No live keys were found in tracked files. Local default passwords for PostgreSQL and MinIO are committed at `docker-compose.yml:10`, `docker-compose.yml:33` and `README.md:276`. Change them if any shared machine ever used them. `ai/ml/invoice_iforest_meta.json` also contains a local Windows path with a person's name.

### Broken or misleading behaviour
1. **Every upload is flagged as a duplicate of itself** (section 7.1, step 6). To fix it, exclude the new invoice's ID in `backend/app/services/duplicate.py:13` and in the fuzzy check at `backend/app/services/duplicate.py:28`.
2. **Risk scores are almost always 50.** The backend sends an empty seller (`backend/app/services/risk_scoring/risk_service.py:15`) and the AI service answers 50 (`ai/services/risk_scoring/risk_service.py:48`). That also overwrites the saved payment history (`backend/app/services/risk_scoring/risk_service.py:33`).
3. **The risk model is upside down.** It was trained on `loan_status` (`ai/scripts/train_loan_approval_xgb.py:12`), where 1 means approved: those rows have better credit scores and no defaults. The code uses the output as the chance of default (`ai/services/risk_scoring/risk_service.py:427`). A 0-100 payment score is also used as a credit score (`ai/services/risk_scoring/risk_service.py:290`). Fixing item 2 alone would expose this.
4. **Linking a wallet from the profile page fails.** The browser signs "Sign this message to link your wallet: …" (`frontend/src/context/WalletContext.tsx:169`), but the backend checks "Sign in to InvoiceChain: …" (`backend/app/services/wallet_service.py:30`). Wallet login needs a linked wallet, so it is unusable too. The fix is to sign the `message` that the nonce route returns.
5. **Sessions end after 15 minutes on navigation** (section 7.2, step 6).
6. **Fractional invoices cannot be funded from the UI.** The correction form never sends a share count, the default is 1 (`backend/app/models.py:164`), and funding needs more than 1 (`backend/app/routers/invoice.py:1588`).
7. **Password reset has no page.** The mail links to `/reset-password` (`backend/app/services/email.py:145`), which does not exist.
8. **Some API features have no screen:** closing auctions, minting, managing listings, 2FA, risk onboarding and forgotten passwords.
9. **Admins approve KYC without seeing the document.** The page shows only the file name (`frontend/src/app/(dashboard)/admin/kyc/page.tsx:218`) and the API returns no link (`backend/app/schemas/kyc.py:7`).
10. **Verification status always fails.** The service returns `verified`, but the response model requires `email_verified` (`backend/app/schemas/auth.py:133`, `backend/app/services/auth_service.py:288`).
11. **Settlement repays one investor.** Only the latest position is updated (`backend/app/routers/invoice.py:1074`), so other shareholders of a fractional invoice stay unpaid. Their expected return is also the whole invoice amount (`backend/app/services/portfolio_service.py:349`).
12. **An invoice can be funded twice** if two requests arrive together, because nothing is locked between the sum and the insert (`backend/app/routers/invoice.py:1571`, `backend/app/routers/invoice.py:1626`).
13. **An auction invoice can be bought outright** through the fund route, which does not check the type (`backend/app/routers/invoice.py:1582`).
14. **Portfolio cash flow and default rate stay empty**, because they look for `active` and `defaulted` (`backend/app/services/portfolio_service.py:19`, `backend/app/services/platform_stats.py:135`).
15. **Deleting an admin or investor deletes history.** Rows pointing at the user are deleted unless the column is on a short list (`backend/app/routers/admin_users.py:33`). `confirmed_by` and `recorded_by` are missing from it, so settlement records and credit events go too (`backend/app/routers/admin_users.py:73`).
16. **Undefined name `xgb`** in the anomaly service (`ai/services/fraud_anomaly.py:62`, `ai/services/fraud_anomaly.py:96`, `ai/services/fraud_anomaly.py:181`). The supervised model never loads and the error is swallowed (`ai/services/fraud_anomaly.py:99`). The same file defines `_severity_from_score` twice (`ai/services/fraud_anomaly.py:403`, `ai/services/fraud_anomaly.py:410`).
17. **The anomaly check does nothing for most sellers.** It needs at least 20 other invoices from the seller in the last 180 days (`backend/app/routers/invoice.py:88`, `ai/services/fraud_anomaly.py:119`). Below that it never flags. Above it, one of the models used is close to random: its own metadata gives a ROC AUC of 0.50 (`ai/ml/invoice_iforest_meta.json`).
18. **The admin "explain anomaly" route always answers "insufficient history"**, because its separate client sends an empty history (`backend/app/routers/risk.py:678`, `backend/app/services/fraud_anomaly.py:15`).

### Misleading labels in the interface
- Marketplace "risk" is OCR confidence (`frontend/src/app/(dashboard)/investor/marketplace/page.tsx:115`), and "contract address" is a slice of the invoice hash (`frontend/src/app/(dashboard)/investor/marketplace/page.tsx:130`).
- Checkout shows a 0.5% fee that is never charged (`frontend/src/components/marketplace/CheckoutSidebar.tsx:64`) and says it is waiting for a wallet signature that is never requested (`frontend/src/components/marketplace/CheckoutSidebar.tsx:300`).
- Saving a correction says "finalized and listed", but the invoice goes to review (`frontend/src/components/dashboard/InvoiceCorrection.tsx:73`). The price label uses dollars (`frontend/src/components/dashboard/InvoiceCorrection.tsx:156`) while the app formats rupees.
- Balances say MATIC on a Base network (`frontend/src/components/layout/TopBar.tsx:109`).

### Hardcoded values
| Value | Where |
|---|---|
| Backend address `http://localhost:8000` | `frontend/src/app/(dashboard)/admin/pending-invoices/page.tsx:10`, `backend/app/services/storage_s3.py:105` |
| Redis address | `backend/app/services/platform_stats.py:20` |
| Duplicate similarity 90, last 500 invoices | `backend/app/services/duplicate.py:25`, `backend/app/services/duplicate.py:32` |
| Settlement score changes -2, +5, +10, +15 | `backend/app/routers/invoice.py:1102` |
| Seller discount rates 2.5, 3.4, 5.2 | `backend/app/routers/sme_dashboard.py:14` |
| Fees: 2% in statistics, 2.5% in contracts, 0.5% on screen | `backend/app/services/platform_stats.py:156`, `blockchain/contracts/Auction.sol:18`, checkout sidebar above |
| Risk bands: 70 and 40, compared differently in two places | `backend/app/services/platform_stats.py:231`, `backend/app/routers/risk.py:360` |

### Fragile and dead code
- Importing the backend creates folders, changes tables, tries Redis and builds the blockchain service (`backend/app/routers/invoice.py:39`, `backend/app/routers/invoice.py:47`, `backend/app/routers/risk.py:22`). Tests must set environment variables first (`backend/tests/conftest.py:4`).
- `GET /risk/admin/fraud-queue` writes to the database (`backend/app/routers/risk.py:462`).
- `broadcast_from_sync` swallows every error (`backend/app/services/realtime.py:105`). From an async handler such as upload it probably never sends *(inferred: it needs a worker thread)*.
- `Escrow.createEscrow` takes no money. It only records an amount, so the contract must be funded separately (`blockchain/contracts/Escrow.sol:119`, `blockchain/contracts/Escrow.sol:392`).
- Any token holder can burn their own shares, and burning everything marks the invoice settled without the settled event (`blockchain/contracts/InvoiceNFT.sol:164`).
- Unused: `verify_token_type` (`backend/app/auth/tokens.py:63`), `get_current_user_from_refresh_token` (`backend/app/auth/dependencies.py:78`), `cleanup_expired_nonces` (`backend/app/services/wallet_service.py:231`), `ai/tessdata/`, and an Auction ABI in `frontend/src/hooks/useAuth.ts:14`.

## 15. Change recipes
**Add an API endpoint** (example: bid cancellation, `backend/app/routers/invoice.py:1892`)
1. Add the handler to the matching router, with the payload model beside the others (`backend/app/routers/invoice.py:173`).
2. Add a role dependency from `backend/app/auth/dependencies.py:135`, and `require_kyc_approved` if it trades. Check ownership by hand, as at `backend/app/routers/invoice.py:1406`.
3. Commit once, then broadcast. Copy the order in funding (`backend/app/routers/invoice.py:1674`), not in bidding.
4. A new router also needs a line in `backend/app/routers/api.py:19`.
5. Add the client function to `frontend/src/lib/invoices.ts` (example at line 69), then a test like those in `backend/tests/test_invoice_review_and_access.py:97`.

**Add a page** (example: `frontend/src/app/(dashboard)/admin/kyc/page.tsx`)
1. Create `page.tsx` in the matching route group.
2. Use `page-container`, `surface-card` and the controls in `frontend/src/components/ui/`.
3. Fetch through `frontend/src/lib/`, never with a fixed backend address.
4. For an admin page, add it to the menu (`frontend/src/app/(dashboard)/admin/layout.tsx:3`).

**Add a database column**
1. Add it to `backend/app/models.py`.
2. Add the same column to the table's list in `backend/app/database_init.py:38`. Without this, existing databases break, because `create_all` does not alter tables.
3. Return it from `_invoice_to_dict` (`backend/app/routers/invoice.py:2158`) if the frontend needs it.
4. Renames, removals and type changes need hand-written SQL or a new migration tool.

**Add or change an invoice status**
1. Update the sets at `backend/app/routers/invoice.py:44`.
2. Search `backend` for the neighbouring status names. Marketplace, funding, auction, repayment, minting, sync, statistics and portfolio each keep their own list.
3. Update the badges in the seller and admin pages, and the activity text at `backend/app/routers/sme_dashboard.py:31`.

**Change what OCR extracts**
1. Edit `extract_fields` (`ai/services/ocr.py:92`).
2. Read the field in the upload handler (`backend/app/routers/invoice.py:336`) and show it in `InvoiceCorrection.tsx`.
3. Changing how hash inputs are normalised (`backend/app/services/hashing.py:40`) breaks duplicate matching with old invoices.

**Redeploy the contracts**
1. Compile, test and deploy with the commands in section 13.
2. Copy the new address to `INVOICE_NFT_CONTRACT_ADDRESS` in `backend/.env`. The deployment files update themselves.

**Connect Marketplace, Auction or Escrow for real.** This is a project, not a small change: the web app has no contract calls for buying, amounts are rupees while the contracts use wei, and settlement assumes one investor. Start by deciding which side is the source of truth, the database or the chain.

## 16. Key modules and functions
| Function | Where | Why it matters |
|---|---|---|
| `_run_pending_review_anomaly` | `backend/app/routers/invoice.py:84` | Shared anomaly step for upload, edit and approval |
| `_upsert_listing_for_invoice` | `backend/app/routers/invoice.py:111` | The only place that creates or updates listings |
| `_complete_invoice_settlement` | `backend/app/routers/invoice.py:1062` | Everything that happens on settlement |
| `_invoice_to_dict` | `backend/app/routers/invoice.py:2158` | Shape of an invoice in API replies |
| `run_duplicate_detection` | `backend/app/services/duplicate.py:92` | Exact and fuzzy duplicate rules |
| `generate_invoice_hash` | `backend/app/services/hashing.py:79` | Identity of an invoice in the database and on chain |
| `get_current_user`, `require_kyc_approved` | `backend/app/auth/dependencies.py:15`, `backend/app/auth/dependencies.py:189` | Access control |
| `AuthService` | `backend/app/services/auth_service.py:25` | Sessions, 2FA, resets |
| `mint_invoice`, `mint_invoice_nft` | `backend/app/services/minting.py:101`, `backend/app/services/blockchain.py:137` | Business rules, then the chain call |
| `NotificationHub` | `backend/app/services/realtime.py:13` | WebSocket delivery |
| `evaluate_invoice` | `ai/services/fraud_anomaly.py:104` | Anomaly decision |
| `responseInterceptor` | `frontend/src/lib/api.ts:41` | Token refresh in the browser |

## 17. Glossary
| Term | Meaning here |
|---|---|
| SME | Small or medium business. Same as seller (`backend/app/models.py:26`) |
| KYC | Identity check. One uploaded PAN card document |
| PAN | Indian tax identity card |
| Ask price | What the seller wants now. Falls back to the invoice amount |
| Face value | The full invoice amount |
| Fractional | Sold in shares. `supply` is the number of shares |
| Canonical hash | keccak256 of the normalised invoice fields |
| Repayment snapshot | One investor's position in one invoice |
| Settlement record | A repayment reported by the seller, confirmed by an admin |
| Escrow (in the app) | A status text and an invented reference, no funds |
| Composite score | Seller risk from 0 to 100. Late payment raises it, so higher means riskier |
| Minted, burned | NFT created or destroyed on chain |
| Base Sepolia | Test network for Base, with no real money |

## 18. Assumptions and open questions
**Assumptions**
- Apart from the checks listed in section 13, behaviour is described from code alone.
- The refresh-token and async-notification findings follow from library behaviour and need one test each.
- These pages were only skimmed for calls and status names: portfolio, analytics, admin dashboard, sellers, users, fraud queue, risk metrics, settlement tracker and the display part of the marketplace page.

**Open questions**
1. Are the contracts in `blockchain/deployments/baseSepolia.json` still live, and do they match the current source?
2. Should an approved invoice be sellable without a listing?
3. Should uploading a new KYC document suspend trading, as it does now?
4. Which platform fee is intended: 0.5%, 2% or 2.5%?
5. Is a composite score of 100 meant to be the worst? Settlement says yes. The portfolio's impact multiplier treats a high score as good (`backend/app/services/portfolio_service.py:352`).
6. Does settlement save changes to `risk_contributors`? The dictionary is edited in place (`backend/app/routers/invoice.py:1119`), which SQLAlchemy may not notice *(inferred: usual JSON column behaviour)*.

## 19. Where to start
1. `backend/app/routers/invoice.py`: most business rules. Read upload, review, fund and confirm first.
2. `backend/app/models.py`: the tables, especially `Invoice` and `RepaymentSnapshot`.
3. `backend/app/auth/dependencies.py`: who may do what.
4. `backend/tests/test_invoice_review_and_access.py`: the rules that are already protected, and a pattern for new tests.
5. `frontend/src/lib/api.ts`: how every page talks to the backend.
6. `frontend/src/app/(dashboard)/investor/marketplace/page.tsx`: the largest page and the investor's whole journey.
7. `ai/main.py`: three short routes that lead into all AI code.
