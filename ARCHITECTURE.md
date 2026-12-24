# FranchiseFlow ERP — System Architecture & Engineering Blueprint

## 1. Product Identity
**FranchiseFlow ERP** is a multi-tenant, commercial-grade Franchise Management ERP platform built exclusively on the MERN stack (MongoDB, Express.js, React + Vite, Node.js).

- **Hierarchy:** `Brand Owner` → `Franchisee` (1..N) → `Store` (1..N) → `Employees / Inventory / Sales / Attendance`
- **Currency & Tax Default:** INR (`₹`) with configurable GST slabs per product (0%, 5%, 12%, 18%, 28%).
- **Strict Isolation:** Every operational document carries `franchiseeId`, `storeId`, and/or `userId` with compound indexes and server-side ownership verification on every protected route.

---

## 2. Database Schema & Relationships (25 Mongoose Models)

| # | Model | Key References & Purpose | Unique Indexes |
|---|---|---|---|
| 1 | `User` | Auth account (`BRAND_OWNER`, `FRANCHISEE_OWNER`, `EMPLOYEE`), bcrypt hash, status (`ACTIVE`/`PENDING`/`SUSPENDED`/`INACTIVE`), `franchiseeId`, `assignedStoreId`, reset token | `email` |
| 2 | `FranchiseApplication` | Public prospective franchisee intake, review status (`PENDING`/`APPROVED`/`REJECTED`), `rejectionReason`, `reviewedBy`, `applicantUserId` | `applicationNumber` |
| 3 | `Franchise` | Franchise entity owned by a `User`, `royaltyRate` (%), `status`, billing details, contact info | `franchiseCode` |
| 4 | `Store` | Outlet belonging to a `Franchise`, approval status (`PENDING`/`ACTIVE`/`SUSPENDED`/`REJECTED`), address, operating hours, GSTIN | `storeCode` |
| 5 | `ProductCategory` | Centralized product categories | `slug` |
| 6 | `Product` | Centralized catalog (SKU, price, costPrice, gstRate, unit, image, lowStockThreshold, isAvailable, archived) | `sku` |
| 7 | `Warehouse` | Central warehouse location(s) | `warehouseCode` |
| 8 | `WarehouseInventory` | Per-warehouse stock (`totalQty`, `availableQty`, `reservedQty`, `dispatchedQty`) linked to `Product` | `(warehouseId, productId)` |
| 9 | `StoreInventory` | Per-store stock (`availableQty`, `damagedQty`, `lowStockThreshold`) linked to `Franchise`, `Store`, `Product` | `(storeId, productId)` |
| 10 | `PurchaseOrder` | Franchisee PO to central warehouse; workflow statuses: `PENDING` → `APPROVED`/`REJECTED` → `PROCESSING` → `PARTIALLY_DISPATCHED`/`DISPATCHED` → `PARTIALLY_RECEIVED`/`RECEIVED`/`CANCELLED` | `orderNumber` |
| 11 | `PurchaseOrderItem` | Line items: `requestedQty`, `approvedQty`, `dispatchedQty`, `receivedQty`, `rejectedQty`, `unitPrice`, `gstRate` | `(purchaseOrderId, productId)` |
| 12 | `InventoryMovement` | Immutable stock ledger (`WAREHOUSE` or `STORE`), types: `RECEIVED`, `RESERVED`, `RELEASED`, `DISPATCHED`, `ACCEPTED`, `REJECTED`, `SOLD`, `RETURNED`, `DAMAGED`, `ADJUSTED` | `referenceCode` (sparse) |
| 13 | `Sale` | Completed/cancelled/refunded POS sale with server-calculated `subtotal`, `discountAmount`, `taxableAmount`, `gstAmount`, `totalAmount`, `paymentMethod`, `status` | `transactionId` |
| 14 | `SaleItem` | Line items snapshot (product, SKU, name, qty, unitPrice, gstRate, discountAmount, gstAmount, lineTotal, refundedQty) | — |
| 15 | `Invoice` | Immutable invoice linked 1:1 to `Sale` (with refund credit note support) | `invoiceNumber` |
| 16 | `RoyaltyRecord` | Immutable financial record per eligible sale/refund (`entryType`: `SALE`/`REFUND_ADJUSTMENT`), snapshot `royaltyRateUsed`, `eligibleNetSales`, `royaltyAmount`, `period` (`YYYY-MM`) | `(saleId, entryType)` |
| 17 | `RoyaltySettlement` | Manual royalty payment settlements against franchisee period (`amountPaid`, `paymentMethod`, `referenceNumber`, `recordedBy`) | `settlementNumber` |
| 18 | `Employee` | Store employee profile linked to `User`, `Franchise`, `Store`, designation, phone, salary, joiningDate, status | `employeeCode` |
| 19 | `Task` | Assigned employee task (`PENDING`/`IN_PROGRESS`/`COMPLETED`/`OVERDUE`), priority, dates, `completionRemarks` | — |
| 20 | `Attendance` | Daily employee attendance (`PRESENT`/`LATE`/`HALF_DAY`/`ABSENT`/`LEAVE`), `clockIn`, `clockOut`, `workMinutes`, date string `YYYY-MM-DD` | `(employeeId, date)` |
| 21 | `LeaveApplication` | Employee leave request (`PENDING`/`APPROVED`/`REJECTED`), `reviewedBy`, `reviewNotes` | — |
| 22 | `Shift` | Work shifts per store (`startTime`, `endTime`, `days`, assigned employees) | — |
| 23 | `Notification` | Persistent MongoDB notifications + Socket.IO real-time delivery | — |
| 24 | `Message` | Announcements (global/franchise/store) and direct messages between owner/franchisee/employee | — |
| 25 | `AuditLog` | Immutable security & business action audit trail (`actorId`, `role`, `action`, `resourceType`, `resourceId`, `metadata`, `ip`) | — |

---

## 3. Role-Based Access Control (RBAC) Matrix

| Resource / Action | BRAND_OWNER | FRANCHISEE_OWNER | EMPLOYEE |
|---|:---:|:---:|:---:|
| Franchise applications (review/approve/reject) | All | Submit (public) / View own | None |
| Franchises (CRUD / royalty rate / status) | All | View own | None |
| Stores (approve/suspend/view) | All | View own / Request new | View assigned store only |
| Product catalog & categories | Full CRUD | Read (available only) | Read (assigned store context) |
| Central warehouse & stock adjustments | Full CRUD | Read availability | None |
| Purchase orders (approve/dispatch) | Full | Create / View own / Confirm receipt / Cancel pending | None |
| POS sales & refunds | View all | Create / View / Refund (own stores) | Create / View (assigned store if permitted) |
| Royalties & settlements | Full / Record payment | View own statements | None |
| Employees | View all | Full CRUD (own stores) | View own profile only |
| Tasks | View all | Full CRUD (own stores) | View & update status of OWN tasks only |
| Attendance | View all | View own stores | Clock in/out & view OWN attendance only |
| Leave applications | View all | View & approve/reject (own stores) | Apply & view OWN leaves only (cannot self-approve) |
| Shifts | View all | Full CRUD (own stores) | View assigned shifts |
| Notifications & messages | Send global/direct | Send to own store/employees & brand owner | View own & message store owner |
| Reports & audit logs | Global + Audit logs | Own franchise/store reports | Own attendance/task/leave reports |

---

## 4. Core Business Workflows

1. **Franchise Onboarding:** Public registration → `FranchiseApplication(PENDING)` + `User(PENDING)` → Brand Owner reviews → Approve (`Franchise` created + `User` becomes `ACTIVE` + default notification) or Reject (`rejectionReason` saved).
2. **Purchase Order & Stock Synchronization (Transactional):**
   - `PENDING` PO created by Franchisee → no inventory change.
   - Brand Owner `APPROVES` (full or partial `approvedQty`) → warehouse `availableQty -= qty`, `reservedQty += qty`, `InventoryMovement(RESERVED)`.
   - Brand Owner `DISPATCHES` → warehouse `reservedQty -= qty`, `dispatchedQty += qty`, `totalQty -= qty`, `InventoryMovement(DISPATCHED)`. Store inventory is **NOT** increased yet.
   - Franchisee `RECEIVES` (full or partial `acceptedQty` / `rejectedQty`) → store `availableQty += acceptedQty`, `InventoryMovement(ACCEPTED)` (and `REJECTED` if any). Idempotency prevents receiving more than dispatched.
3. **POS Sale, Refund & Royalty Engine (Transactional):**
   - Server fetches authoritative product prices & GST rates (ignores client-sent totals).
   - Verifies store inventory availability atomically (`availableQty >= qty`).
   - Deducts store inventory (`InventoryMovement(SOLD)`), persists `Sale`, `SaleItem`, `Invoice`.
   - Calls `royaltyService.recordSaleRoyalty()`: `eligibleNetSales = subtotal - discountAmount` (GST excluded), `royaltyAmount = eligibleNetSales * (royaltyRate / 100)`. Unique index `(saleId, entryType)` guarantees zero duplicate royalties.
   - **Refund:** Restores stock if marked restockable (`InventoryMovement(RETURNED)`), marks sale `PARTIALLY_REFUNDED` or `REFUNDED`, and creates an immutable negative `REFUND_ADJUSTMENT` `RoyaltyRecord` using the **original** sale's stored `royaltyRateUsed`.
4. **Employee Operations:**
   - Attendance prevents duplicate clock-in per day and prevents clock-out without active clock-in.
   - Tasks enforce assignee check on employee updates; overdue detection runs automatically on query/status.
   - Leave applications forbid self-approval and check date overlaps.

---

## 5. REST API Modules

- `/api/auth` — login, register franchise applicant, me, refresh, logout, forgot/reset password, change password
- `/api/users` — admin user listing, status toggle (activate/suspend)
- `/api/franchise-applications` — public submit, brand owner review/approve/reject
- `/api/franchises` — list, detail, update, royalty rate, status
- `/api/stores` — list, request new, approve/reject/suspend, update, performance
- `/api/categories` — CRUD
- `/api/products` — CRUD, image upload (Multer), archive
- `/api/warehouse` — overview, inventory, stock adjustment, movements
- `/api/inventory` — store inventory, damaged stock, movements, low-stock alerts
- `/api/orders` — create, list, detail, approve, reject, dispatch, receive (partial/full), cancel
- `/api/sales` — POS checkout, list, detail, refund, cancel
- `/api/invoices` — list, detail by ID or invoice number
- `/api/royalties` — summary, records, statements, settlements, record payment, CSV export
- `/api/employees` — CRUD, performance summary
- `/api/tasks` — CRUD, status update with remarks
- `/api/attendance` — clock-in, clock-out, calendar, list, summary
- `/api/leaves` — apply, list, approve/reject
- `/api/shifts` — CRUD
- `/api/notifications` — list, mark read, mark all read
- `/api/messages` — announcements, direct threads, support requests
- `/api/reports` — dashboard KPIs (role-scoped), sales, franchise/store comparison, products, attendance, CSV exports
- `/api/audit-logs` — paginated immutable logs (BRAND_OWNER)
