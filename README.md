# FranchiseFlow ERP — Multi-Tenant Franchise Management ERP System

A commercial-grade, multi-tenant **MERN Stack** Franchise Management ERP platform with strict tenant isolation, transactional warehouse-to-store inventory synchronization, POS billing with GST invoicing, immutable royalty ledger & settlements, employee task/attendance/leave workflows, real-time Socket.IO notifications, analytics dashboards, and CSV exports.

> Architecture details: see [ARCHITECTURE.md](./ARCHITECTURE.md).

---

## Tech Stack (MERN Exclusively)

- **Frontend:** React 18, Vite 6, JavaScript, Tailwind CSS 3, React Router DOM 7, Axios, Recharts, Lucide React, React Hook Form, Socket.IO Client, Day.js
- **Backend:** Node.js, Express 4, REST APIs, JWT, bcryptjs, Zod validation, Multer (image upload), Nodemailer, Socket.IO, Helmet, Rate Limiting, Morgan, Compression
- **Database:** MongoDB 7 (single-node replica set via Docker Compose for multi-document transactions) + Mongoose 8 ODM
- **Testing:** Vitest + Supertest + `mongodb-memory-server` (replica set)

---

## Prerequisites

- **Node.js LTS** (v20+ / v26 installed)
- **Docker Desktop** (for running MongoDB 7 with replica set `rs0`), *or* a local MongoDB instance / Atlas cluster

---

## Quick Start (Local Development)

### 1. Start MongoDB (Replica Set enabled for Transactions)

Start **Docker Desktop**, then run from the project root:

```powershell
docker compose up -d
```

Wait ~5–10 seconds for the replica set healthcheck (`rs0`) to initialize. Verify with:

```powershell
docker ps
```

### 2. Install Dependencies

```powershell
# Backend
cd server
npm install

# Frontend
cd ../client
npm install
```

*(Note: `server/.env` and `client/.env` are pre-configured for local development. For production, copy `.env.example` and replace `JWT_SECRET`.)*

### 3. Seed Demonstration Data

From `server/`:

```powershell
npm run seed
```

This creates:
- 1 Brand Owner
- 2 Active Franchisees (8% and 10% royalty rates) + 1 Pending Franchise Application
- 4 Store Outlets (2 per franchisee)
- 4 Product Categories & 10 Sample Products
- Central Warehouse & Opening Inventory + Per-Store Inventories
- 8 Store Employees + Shifts
- 2 Sample Purchase Orders (`PENDING` and `RECEIVED`)
- 56 Historical POS Sales, Invoices & Immutable Royalty Records across 4 months
- 1 Sample Royalty Settlement
- Tasks, Attendance History, Pending Leave Application, Notifications, Announcement & Audit Log

To bootstrap a brand owner account securely without seeding:

```powershell
node src/scripts/createBrandOwner.js admin@yourbrand.com StrongPassword123 "Brand Admin"
```

### 4. Run Backend & Frontend

Open two terminals:

```powershell
# Terminal 1 — Express API + Socket.IO (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — React + Vite Frontend (http://localhost:5173)
cd client
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## Demo Login Credentials

| Role | Email | Password | Dashboard |
|---|---|---|---|
| **Brand Owner** | `admin@franchiseflow.erp` | `Admin@123` | `/brand` |
| **Franchisee A** (2 stores, 8% royalty) | `owner.a@franchiseflow.erp` | `Owner@123` | `/franchisee` |
| **Franchisee B** (2 stores, 10% royalty) | `owner.b@franchiseflow.erp` | `Owner@123` | `/franchisee` |
| **Employee (Store A1)** | `employee.a1@franchiseflow.erp` | `Employee@123` | `/employee` |

*(The login page also provides quick-fill buttons for demo roles.)*

---

## Running Automated Tests

The test suite runs against a real in-memory MongoDB replica set (`MongoMemoryReplSet`) and verifies all 10 critical business & security rules (tenant isolation, employee record isolation, stock deduction, cancelled sales, PO reservation/dispatch/partial receipt sync, duplicate royalty prevention, historical-rate refund adjustments, RBAC enforcement, and self-leave-approval prevention).

```powershell
cd server
npm test
```

---

## REST API Modules

| Base Route | Description |
|---|---|
| `/api/auth` | Login, public franchise registration, me, logout, forgot/reset/change password |
| `/api/users` | Admin user listing & account status toggles |
| `/api/franchise-applications` | Review, approve (creates Franchise + Flagship Store + activates User), or reject |
| `/api/franchises` | Franchise directory, metrics, royalty rate & status configuration |
| `/api/stores` | Multi-store listing, new outlet requests, approval/suspension |
| `/api/categories` | Centralized product categories |
| `/api/products` | Catalog CRUD, Multer image upload, availability & archiving |
| `/api/warehouse` | Central warehouse overview, stock adjustments, movement ledger |
| `/api/inventory` | Store inventory balances, low-stock alerts, damaged stock write-offs, ledger |
| `/api/orders` | Purchase order lifecycle: create → approve (reserve) → dispatch → receive (partial/full) |
| `/api/sales` | Transactional POS checkout, history, detail, partial/full refunds |
| `/api/invoices` | Tax invoices & credit status |
| `/api/royalties` | Summary, monthly statements, immutable transaction ledger, settlements, CSV export |
| `/api/employees` | Store-scoped employee accounts & performance metrics |
| `/api/tasks` | Task assignment, priority/deadline tracking, status updates with remarks |
| `/api/attendance` | Duplicate-safe clock-in/clock-out & monthly attendance logs |
| `/api/leaves` | Leave applications & approval workflow (self-approval blocked) |
| `/api/shifts` | Work shift scheduling |
| `/api/notifications` | Persistent MongoDB notifications + Socket.IO real-time push |
| `/api/messages` | Global announcements, direct messages, support tickets |
| `/api/reports` | Role-scoped dashboard aggregations, date filters & CSV exports |
| `/api/audit-logs` | Immutable admin audit trail |

---

## Troubleshooting

- **`docker compose up -d` fails to connect to daemon:** Launch **Docker Desktop** first and wait for the green engine status icon.
- **Standalone local MongoDB (without replica set):** Update `MONGO_URI` in `server/.env` to `mongodb://127.0.0.1:27017/franchise_erp`. The server automatically detects whether transactions are supported and falls back cleanly for standalone instances.
- **Node/npm not recognized in a terminal:** Reopen PowerShell after Node.js installation or add `C:\Program Files\nodejs` to your `PATH`.
- **Port already in use (`5000` or `5173`):** Change `PORT` in `server/.env` or stop the conflicting process.
