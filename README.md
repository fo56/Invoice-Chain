# InvoiceChain - A Decentralized Marketplace for Fractionalized SME Receivables

## Table of Contents

- [Project Summary](#project-summary)
- [Problem Statement and Existing Challenges](#problem-statement-and-existing-challenges)
- [How InvoiceChain Does It](#how-invoicechain-does-it)
- [Project Status](#project-status)
- [Folder Structure](#folder-structure)
- [Technology Stack](#technology-stack)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Running the Application](#running-the-application)
- [Running the Tests](#running-the-tests)
- [UI Previews](#ui-previews)
- [Demo Video](#demo-video)

## Project summary

InvoiceChain is a demo of a decentralized marketplace where Small and Medium Enterprises (SMEs) sell their outstanding invoices to investors, whole or in fractional shares. Approved invoices can be minted as ERC-1155 tokens.

Traditional invoice factoring is slow and dominated by large financial intermediaries who charge high fees. InvoiceChain explores how that workflow could move on-chain. Only minting uses the blockchain today. Trading, settlement and escrow are simulated in the web app, and no real money moves. See [Project Status](#project-status).

## Problem statement and existing challenges

Invoice factoring - the practice of selling outstanding invoices at a discount in exchange for immediate cash has a huge market. Yet the process remains fundamentally broken for the businesses that need it most: small and medium enterprises.
The traditional invoice factoring process involves a financial intermediary (a 'factor') who purchases the invoice from the SME at a discount, advances cash immediately, and then collects the full amount from the buyer when it is due. On paper, this sounds ideal. In practice, it has a number of inefficiencies:

- SMEs apply to banks or factoring companies. This requires credit history, financial statements and audited accounts.
- Banks reject 50-55% of SME loan/factoring applications globally.
- In India, a very small percentage of MSMEs have access to formal credit.
- Even when SMEs do qualify, the cost is huge:
  - Factor fees: 1.5% to 5%
  - Processing fees, due diligence fees, legal fees can add another 1–3%.
  - For a razor-thin margin business, this can eliminate the entire profit from a transaction.
- Buyer pays the factor directly. This process is not transparent, SME has no visibility into collection status.
- Invoice fraud is a massive and growing problem in the factoring industry:
- Duplicate invoice fraud: the same invoice submitted to multiple lenders or factors simultaneously.
- Ghost invoice fraud: entirely fabricated invoices with no underlying transaction.
- A typical invoice factoring transaction involves:
  - Physical or scanned document submission
  - Manual data entry and verification by the factor's team
  - Legal review of invoice validity
  - Bank wire transfers
  - Manual reconciliation at settlement

  This entire process can take 7-21 days, defeating the purpose of 'fast liquidity'.

<p align="center">
  <img src="frontend/public/images/invoice_factoring_today.png" width="80%" />
</p>

## How InvoiceChain does it

- Sign-Up and KYC
  - Users register with an email and password, and can link a MetaMask wallet.
  - KYC is a document upload that an admin approves.
  - A KYC-approved SME can upload invoices. An admin must approve each invoice before it can be listed or minted.
- Invoice Reading (OCR)
  - The SME uploads a PDF or photo of the invoice.
  - Text is read directly from digital PDFs with pdfplumber. Scans and photos are cleaned up with OpenCV (black-and-white threshold and denoising) and read with Tesseract. Only the first page of a scanned PDF is read.
  - Text patterns pick out the invoice number, seller, client, amount, currency and dates.
  - The SME reviews and corrects the extracted fields. The confidence shown for each field is a fixed value for whether its pattern matched, not a measured accuracy.
- Duplicate Prevention (keccak256 Hash Registry)
  - The invoice fields are normalized and hashed with keccak256 to give each invoice a fingerprint.
  - The InvoiceNFT contract refuses to mint a hash it has already registered. This only covers invoices minted through the same contract.
- Marketplace and Risk Checks
  - Logged-in investors can browse approved invoices.
  - An anomaly check (Isolation Forest and rule-based checks) can flag unusual invoices for an admin to review.
  - An XGBoost model for scoring sellers from 0 to 100 is included, but the app does not pass it the seller's data, so most sellers get the default score of 50.
  - The risk figure shown on marketplace listings is based on how confidently the invoice was read, not on credit risk.
- Escrow
  - The web app records an escrow status and reference for each funded invoice. No funds are held.
  - An Escrow contract is included as a prototype. The app does not use it.
- Auction & Fractional Ownership
  - Investors can bid on auction invoices or buy fractional shares. Bids and purchases are database records.
  - The Auction and Marketplace contracts do the same on-chain and have tests, but the app does not use them.

<p align="center">
  <img src="frontend/public/images/InvoiceChain.png" width="80%" />
</p>

The diagram shows the intended design. In the current app the duplicate check runs against the database, minting is optional, and settlement moves no money.

## Project Status

This project is finished and no longer actively developed. Known limits:

- Funding, bidding and settlement in the web app are simulated in the database. Only invoice minting uses a smart contract. The Marketplace, Auction and Escrow contracts are not connected to the app.
- Minting is only available through the API. There is no screen for it.
- Seller risk scores are almost always the default of 50.
- The duplicate check matches each new upload against itself, so every upload is flagged and needs an admin to approve it.
- The Escrow contract has no tests, and creating an escrow records an amount without taking any funds.
- New accounts are verified automatically, without an email check.
- There are known security problems that have not been fixed, including a way around two-factor login and uploaded files that open without logging in. Do not deploy this app as it is or put real data in it.

[docs/CODEBASE_KNOWLEDGE.md](docs/CODEBASE_KNOWLEDGE.md) explains how the code works and lists every known bug and security problem.

## Folder Structure

```bash
Invoice-Chain/
├── ai/                        # AI & ML Microservice (FastAPI)
│   ├── data/                  # Datasets for ML training
│   ├── ml/                    # Serialized ML models (.joblib, XGBoost JSON)
│   ├── scripts/               # Data processing & training scripts
│   ├── services/              # Core ML logic (OCR, Risk, Anomaly)
│   ├── main.py                # Microservice entrypoint
│   └── Dockerfile             # Container configuration
│
├── backend/                   # Core FastAPI API (Python)
│   ├── app/                   # Core application code
│   │   ├── auth/              # JWT authentication & security
│   │   ├── routers/           # All API endpoints (combined in api.py)
│   │   ├── schemas/           # Pydantic schemas (data validation)
│   │   └── services/          # Business logic & ai_client
│   ├── scripts/               # DB seeding and admin creation scripts
│   └── tests/                 # Backend tests
│
├── blockchain/                # Smart Contracts (Hardhat + Solidity)
│   ├── contracts/             # Solidity contracts (NFT, Marketplace, Auction, Escrow)
│   ├── deployments/           # Deployment addresses & ABIs
│   ├── scripts/               # Deployment and role scripts
│   └── test/                  # Smart contract tests
│
├── docs/
│   ├── CODEBASE_KNOWLEDGE.md  # How the code works and its known problems
│   ├── diagrams/              # Sources of the diagrams in that document
│   └── ui-previews/           # Screenshots used in this README
│
├── frontend/                  # Next.js frontend
│   ├── __tests__/             # Frontend tests
│   ├── public/                # Static images
│   └── src/
│       ├── app/               # App routes (Admin, SME, Investor, Auth)
│       ├── components/        # Reusable UI components
│       ├── context/           # Global state (Auth, Wallet)
│       ├── hooks/             # Custom React hooks
│       └── lib/               # Utilities, API clients, Web3 helpers
│
├── docker-compose.yml         # Docker orchestration
└── README.md                  # Project documentation
```

## Technology Stack

### Frontend

- Framework: Next.js (App Router)
- Library: React
- Language: TypeScript
- Styling: Tailwind CSS

### Backend

- Framework: FastAPI (Python)
- Database: PostgreSQL (local Docker, or a hosted service such as Neon)
- Authentication: JWT (JSON Web Tokens)

### AI & Machine Learning

- Anomaly Detection: Scikit-Learn (Isolation Forest)
- Risk Scoring: XGBoost
- Document Processing: Tesseract OCR (Optical Character Recognition)

### Blockchain & Web3

- Smart Contracts: Solidity
- Development Environment: Hardhat
- Client Library: Ethers.js / Viem
- Network: Base Sepolia (Testnet)
- Token Standard: ERC-1155 (Invoice NFTs)

Git-based feature branch workflow was followed throughout the development lifecycle, with each member working on dedicated feature branches and merging via pull requests to the main branch. GitHub served as the central collaboration hub - GitHub Issues were used to track tasks and bugs, GitHub Project Boards were used for planning and progress tracking.

## Prerequisites

Install the following before setup:

- **Node.js** 22+ and npm
- **Python** 3.11+ (3.13 is also supported for most packages)
- **Docker Desktop** (for Redis/MinIO, Postgres, and AI)
- **PostgreSQL** 15+ (This is automatically provided by Docker, so no manual install is required!)
- **MetaMask** (for wallet-based features)

---

## Installation

### Front-End Setup

```bash
cd frontend && npm install
cd ..
```

### Blockchain Setup

```bash
cd blockchain
npm install
cd ..
```

### Back-End Setup

```bash
cd backend
python -m venv .venv
# Windows (Git Bash)
source .venv/Scripts/activate
# Windows (PowerShell)
# .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cd ..
```

---

## Configuration

### 1. Environment Variables

Copy the example files, then update the values for your environment:

- `backend/.env.example` -> `backend/.env`
- `blockchain/deployments/.env.example` -> `blockchain/.env`

#### 1. Backend Environment Variables (`backend/.env`)

1. Copy the example file: `cp backend/.env.example backend/.env`
2. Open `backend/.env` and populate the placeholders with your actual keys:
   - **`DATABASE_URL`**: Your PostgreSQL connection string. You can use a local database or a cloud provider like Neon.
   - **`JWT_SECRET`**: Generate one with `python -c "import secrets; print(secrets.token_hex(32))"`. If it is empty or a placeholder, the backend uses a random key and everyone is logged out on each restart.
   - **`INVOICE_NFT_CONTRACT_ADDRESS`**: Update this after deploying the smart contracts (see Blockchain Setup section below).
   - **`MINTER_PRIVATE_KEY`**: The private key of the wallet that mints invoice NFTs. You can generate a testing wallet with:
     ```bash
     python -c "from eth_account import Account; a = Account.create(); print(f'Address: {a.address}'); print(f'Private Key: {a.key.hex()}')"
     ```
   - **`AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`**: S3 or local MinIO credentials for file uploads.
   - **`SMTP_USERNAME` / `SMTP_PASSWORD`**: Your email configuration (e.g., Gmail with App Passwords) for sending verification emails.

#### 2. Blockchain Environment Variables (`blockchain/.env`)

1. Copy the example file: `cp blockchain/deployments/.env.example blockchain/.env`
2. Open `blockchain/.env` and configure accordingly:
   - **`DEPLOYER_PRIVATE_KEY`**: The wallet that deploys and owns the contracts. It gets the minter role, so it must be the backend's `MINTER_PRIVATE_KEY` wallet unless you grant that role to another one with `scripts/grantRole.ts`.
   - **`BASE_SEPOLIA_RPC_URL`**: The network node to deploy through. The public node is the default.
   - **`BASESCAN_API_KEY`**: Only needed to verify contracts.
   - **`INVOICE_NFT_CONTRACT_ADDRESS`**: Only needed by `scripts/grantRole.ts`. Use the address printed by the deploy script.

---

## Running the Application

### 1. Start Infrastructure (PostgreSQL + Redis + MinIO + AI)

From repository root:

```bash
docker-compose up -d --build
```

This starts:

- PostgreSQL on `localhost:5432`
- Redis on `localhost:6379`
- MinIO API on `localhost:9000`
- MinIO Console on `localhost:9001`
- AI Microservice on `localhost:8001`

Default MinIO credentials (from compose):

- User: `invoicechain`
- Password: `invoicechain123`

### 2. Blockchain Setup

#### Compile and test contracts

From `blockchain/`:

```bash
npx hardhat compile
npx hardhat test
```

#### Deploy to Base Sepolia

```bash
npx hardhat run scripts/deploy.ts --network baseSepolia
```

Deployment artifacts are written to:

- `blockchain/deployments/baseSepolia.json`
- `blockchain/deployments/addresses.ts`

Then set `INVOICE_NFT_CONTRACT_ADDRESS` in `backend/.env` to the new InvoiceNFT address. The backend reads the contract ABI from `blockchain/deployments/`, so no files need copying.

### 3. Run the Backend

From `backend/`:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Admin accounts can't be created from the sign-up page. After the first start, create one from `backend/`:

```bash
python -m scripts.create_admin admin@example.com
```

### 4. Run the Frontend

From `frontend/`:

```bash
npm run dev
```

## Running the Tests

```bash
cd backend && pip install pytest && python -m pytest tests
cd frontend && npx vitest run
cd blockchain && npx hardhat test
```

## UI Previews

### SME

#### Seller Dashboard

<p align="center">
  <img src="docs/ui-previews/seller_dashboard.png" width="80%" />
</p>

#### Current Invoices Status Page

<p align="center">
  <img src="docs/ui-previews/current_invoices_status.png" width="80%" />
</p>

#### Invoice Upload Gateway

<p align="center">
  <img src="docs/ui-previews/invoice_upload.png" width="80%" />
</p>

### Investor

#### Investor Marketplace
<p align="center">
  <img src="docs/ui-previews/investor_marketplace.png" width="80%" />
</p>

#### Investor Portfolio
<p align="center">
  <img src="docs/ui-previews/investor_portfolio.png" width="80%" />
</p>

#### Invoice Transaction
<p align="center">
  <img src="docs/ui-previews/invoice_transaction.png" width="80%" />
</p>


### Admin

#### Admin Dashboard

<p align="center">
  <img src="docs/ui-previews/admin_dashboard.png" width="80%" />
</p>

#### Fraud Review Queue

<p align="center">
  <img src="docs/ui-previews/fraud_review_queue.png" width="80%" />
</p>

#### Platform Statistics and Analytics

<p align="center">
  <img src="docs/ui-previews/platform_statistics.png" width="80%" />
</p>
<p align="center">
  <img src="docs/ui-previews/risk_analytics.png" width="80%" />
</p>

## Demo Video

Demo Video Link: [Demo-Video-Link](https://drive.google.com/file/d/11lgc0moWA1qBCOvyiAPPwhMyOb4uYrVc/view?usp=sharing)
