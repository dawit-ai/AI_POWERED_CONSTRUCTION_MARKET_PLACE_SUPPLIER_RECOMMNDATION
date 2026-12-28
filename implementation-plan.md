# Implementation Plan

**Project:** AI-Powered Construction Material Marketplace and Supplier Recommendation System

**Status:** Plan-mode draft awaiting project-owner approval. This is not application code.

**Approved requirements source:** `/home/devaman/.opencode/plan/plan.md`

**Important note:** The project root `/home/devaman/Documents/AI_POWERD_CONSTRACTION_MARKET_PLACE` did not contain `plan.md` when this plan was prepared. The approved consolidated requirements in `/home/devaman/.opencode/plan/plan.md` were used as the source of truth.

**Fixed constraints:** Do not change the approved stack, recommendation weights, payment-after-acceptance rule, delivery-only model, or any approved business rule. Do not begin coding before approval.

---

## 1. Architecture overview

### 1.1 System shape

- Two deployable applications in one repository:
  - `client/`: React + TypeScript single-page application.
  - `server/`: Node.js + Express + TypeScript REST API.
- PostgreSQL is the single system of record.
- Drizzle ORM owns schema definitions and migrations.
- The browser talks only to the Express API. External services are called from the server.
- OpenStreetMap provides map display; the browser uses map tiles directly while the API owns business data.
- OpenRouteService is called server-side for road travel times. Haversine distance is calculated server-side.
- In production, Express can serve the built React files; during development, Vite runs separately and proxies `/api` to Express.

### 1.2 Main components

- **API layer:** Express routers, request validation, authentication middleware, role/scope checks, error handling.
- **Service layer:** business rules, eligibility, scoring, delivery estimation, order state machine, payment/stock transaction, refunds, reviews, disputes, suspension.
- **Repository/data-access layer:** Drizzle queries and transaction helpers.
- **Background jobs:** order expiry, payment expiry, 48-hour delivery-response outcome, notification purge, cleanup.
- **File storage:** private license files and public catalog images on local disk in v1; private files served only through an authenticated API route.
- **External adapters:** OpenRouteService client and fallback estimator; OpenStreetMap map component.
- **Audit:** append-only administrative audit records and order/payment/delivery history tables.

### 1.3 Key architecture rules

- All date/time calculations use UTC in storage; Ethiopia local time (UTC+3) is used for the 18:00 same-day cutoff and display.
- Preparation time, travel time, and buffers are stored as integer minutes to avoid floating-point errors.
- Money is stored as fixed-precision numeric values; quantities use fixed-precision numeric values so materials sold by ton, cubic metre, bag, or piece are supported.
- Access tokens are held only in memory on the client. Refresh tokens are HttpOnly cookies, hashed in the database, rotated on refresh, and revocable.
- Authorization checks happen on the server for every object, not only by role name.
- Payment success and stock deduction are one database transaction with row locks.
- No historical record is hard-deleted. Archiving, deactivation, and status fields are used instead.
- No Redis, WebSocket, SMTP, or paid AI API is introduced in v1.

---

## 2. Proposed folder structure

```text
project-root/
├── plan.md
├── implementation-plan.md
├── README.md
├── .env.example
├── client/
│   ├── src/
│   │   ├── app/                    # router, providers, app shell
│   │   ├── components/
│   │   │   ├── ui/                 # shadcn/ui generated components
│   │   │   ├── layout/             # headers, sidebars, role shells
│   │   │   └── common/             # empty/error/loading/confirm states
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── catalog/
│   │   │   ├── offers/
│   │   │   ├── addresses/
│   │   │   ├── recommendations/
│   │   │   ├── orders/
│   │   │   ├── payments/
│   │   │   ├── deliveries/
│   │   │   ├── reviews/
│   │   │   ├── disputes/
│   │   │   ├── notifications/
│   │   │   ├── supplier/
│   │   │   └── admin/
│   │   ├── lib/                    # api client, auth helpers, formatting
│   │   ├── hooks/
│   │   ├── routes/
│   │   ├── types/
│   │   └── styles/
│   ├── tests/
│   └── ...
├── server/
│   ├── src/
│   │   ├── app.ts                  # Express app assembly
│   │   ├── server.ts               # HTTP server + jobs startup
│   │   ├── config/                 # env validation, constants
│   │   ├── db/
│   │   │   ├── schema/             # Drizzle tables/enums/indexes
│   │   │   ├── migrations/
│   │   │   ├── seed.ts
│   │   │   └── client.ts
│   │   ├── middleware/             # auth, roles, validation, errors
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── users/
│   │   │   ├── buyers/
│   │   │   ├── suppliers/
│   │   │   ├── catalog/
│   │   │   ├── offers/
│   │   │   ├── addresses/
│   │   │   ├── delivery/
│   │   │   ├── recommendations/
│   │   │   ├── orders/
│   │   │   ├── payments/
│   │   │   ├── inventory/
│   │   │   ├── reviews/
│   │   │   ├── disputes/
│   │   │   ├── notifications/
│   │   │   └── admin/
│   │   ├── services/               # audit, scheduler, storage, email-demo
│   │   ├── utils/                  # haversine, scoring, time, references
│   │   ├── jobs/
│   │   ├── routes/
│   │   └── types/
│   ├── uploads/
│   │   ├── private/licenses/
│   │   └── public/catalog/
│   ├── tests/
│   └── ...
└── docs/
    ├── erd.md
    ├── api.md
    └── demo-script.md
```

### 2.1 Module convention

Each backend module should follow a consistent controller/service/repository split:

- **Route/controller:** HTTP parsing, authentication, status codes.
- **Service:** business rules, transaction boundaries, authorization decisions, audit calls.
- **Repository:** Drizzle queries only.
- **Validator:** request body/query/params validation.
- **Mapper:** database row to API response; never expose password hashes, private keys, or private file paths.

### 2.2 Supporting libraries to confirm

These are implementation libraries, not replacements for the approved stack:

- Validation: Zod or equivalent.
- Upload handling: Express-compatible multipart middleware such as Multer.
- OpenStreetMap rendering: Leaflet/React-Leaflet.
- Testing: Vitest, Supertest, React Testing Library.
- Date/time: a small utility using UTC+3; no timezone service is required for Ethiopia.

None introduces a new external service. Confirm before adding any library that changes the agreed stack materially.

---

## 3. Cross-cutting technical design

### 3.1 Roles and permission model

- `buyer`: active after simulated email verification.
- `supplier`: has approval status `pending`, `approved`, `rejected`; only approved and active suppliers are marketplace-visible.
- `admin`: seeded or promoted through a controlled seed/CLI; no public administrator registration.
- Account status: `active`, `suspended`, `deactivated`; supplier approval is separate from account status.
- `fulfillment` scope: a restricted session for a suspended supplier who has an active 7-day, renewable fulfillment grant. It is not a normal supplier session.

### 3.2 Order state machine

Allowed transitions:

- `Pending → Accepted`, `Rejected`, `Cancelled`, `Expired`
- `Accepted → Processing` only with successful payment; `Accepted → Cancelled`, `Expired` where applicable
- `Accepted + Paid → Processing`
- `Processing → Shipped`; administrator may cancel before Delivered with refund
- `Shipped → Delivered`; failed delivery attempts are recorded; a second failure moves to `Cancelled` with refund
- `Delivered → Cancelled` only through an upheld administrator dispute decision
- `Rejected`, `Cancelled`, `Expired` are terminal

Rules:

- No submitted order can be edited.
- No accepted price or quantity can be changed.
- `Delivered → Cancelled` retains both history events.
- Every transition writes `order_status_history`.

### 3.3 Payment state machine

- Payment statuses: `Pending`, `Paid`, `Failed`, `Refunded`.
- No payment record is created before supplier acceptance.
- On acceptance, a Pending payment record may be created; failed attempts are retained.
- A failed attempt does not deduct stock.
- On successful simulated payment, payment becomes `Paid` and stock is deducted in the same transaction.
- Refunds are separate records. Simulated refunds complete immediately.
- A Cancelled order may retain a Refunded payment status.

### 3.4 Atomic payment and stock transaction

The payment-success transaction must:

1. Lock the order row, payment row, and relevant offer rows.
2. Verify order is `Accepted` and payment is not expired.
3. Verify every order item has sufficient current stock.
4. Deduct stock for every item.
5. Insert stock-movement records.
6. Mark payment `Paid`; write payment attempt/reference.
7. Keep order status `Accepted`; supplier moves it to Processing later.
8. Commit once. Any failure rolls back all changes.

If any item is insufficient, do not charge; record the attempt as failed with `stock_unavailable`, cancel the order, and write the required history.

### 3.5 Inventory restoration

- Stock is never restored automatically merely because an order is cancelled before Shipped.
- Create a pending restoration record with restored and non-restored quantity fields.
- Not dispatched: supplier/admin confirms goods remain available and acceptable.
- Shipped: supplier/admin confirms goods were received and inspected.
- Record restored and non-restored quantities separately with reason/condition and actor.
- Only restored quantity is added back to offer stock; administrators can correct disputed records.

### 3.6 Supplier suspension and fulfillment-only access

- Suspension revokes normal login/refresh sessions and hides offers.
- Pending and Accepted-but-unpaid orders are automatically cancelled with reason `supplier_suspended`.
- Paid orders are preserved. Paid pre-Shipped orders go to an administrator decision queue.
- Administrator may grant, renew (default 7 days), or revoke fulfillment-only access.
- Fulfillment-only access allows only paid Processing/Shipped orders and explicitly released paid pre-Shipped orders; it permits status advancement, delivery attempts, Delivered marking, preparation updates before Shipped, and return confirmation.
- Every fulfillment action is audited.
- Fulfillment scope is rejected by all normal supplier endpoints.

### 3.7 Delivery estimation

- Normal: preparation minutes + OpenRouteService road travel minutes + 30-minute buffer.
- Fallback: preparation minutes + (Haversine distance / configured fallback speed) + 30-minute buffer.
- Fallback speed defaults to 25 km/h and is stored in `system_settings`.
- Today cutoff: 18:00 Ethiopia time (UTC+3).
- Specific date/window: must finish before window end.
- ASAP: no hard deadline restriction.
- Record estimate source: `openrouteservice` or `fallback`.
- Display: hours/minutes under 24 hours; days/hours at 24 hours or more; round up to nearest 15 minutes; exact timestamps stored.

### 3.8 Recommendation algorithm

- Eligibility filters first: approved/active supplier, active offer, stock, radius, hard deadline.
- Weights are constants: 30/20/20/15/15.
- Min-max for price, distance, delivery time among eligible suppliers.
- Availability: exact coverage = 50; 2× coverage or more = 100; linear between.
- Rating: average visible/non-excluded rating / 5 × 100; no reviews = 50 for calculation only.
- Ties: all tied eligible suppliers receive 100 for that factor.
- Price includes one delivery fee per supplier order and free-delivery threshold.
- Explanations return raw values, normalized values, weights, total score, and source labels.

### 3.9 Audit and history

- `admin_audit_logs` records administrator ID, action, affected record, reason, metadata, and timestamp.
- `order_status_history`, `stock_movements`, `payment_attempts`, `refunds`, `delivery_attempts`, `disputes`, and `reviews` provide separate operational history.
- No hard delete/cascade delete of historical records.

### 3.10 Background jobs

Run in the server process in v1, guarded by a PostgreSQL advisory lock so multiple instances do not duplicate work:

- Response-deadline expiry.
- Payment-deadline expiry.
- 48-hour buyer response outcome (`No response`).
- Notification purge after 90 days.
- Optional cleanup of expired verification/reset tokens.

All jobs are idempotent and log failures; no external queue is required.

---

## 4. Database implementation sequence and schema summary

### 4.1 Table creation order

1. `users`
2. `buyer_profiles`, `buyer_addresses`
3. `supplier_profiles`, `supplier_documents`, `fulfillment_access_grants`
4. `refresh_tokens`, `verification_tokens`, `password_reset_tokens`
5. `categories`, `materials`, `material_proposals`, `supplier_offers`
6. `orders`, `order_items`, `order_status_history`
7. `payments`, `payment_attempts`, `refunds`
8. `stock_movements`, `stock_restoration_records`
9. `deliveries`, `delivery_estimate_history`, `delivery_attempts`, `delivery_confirmations`
10. `disputes`, `reviews`
11. `notifications`, `admin_audit_logs`, `system_settings`

### 4.2 Key constraints and indexes

- `users.email` unique; role and status indexed.
- `buyer_addresses`: partial unique index for one default per buyer.
- `supplier_offers`: partial unique index on `(supplier_id, material_id)` where active = true.
- `reviews.order_id` unique.
- `supplier_offers.stock_quantity` must remain non-negative.
- `orders` indexed by buyer, supplier, status, response deadline, payment deadline.
- `notifications` indexed by user and created time.
- `admin_audit_logs` append-only; no update/delete endpoints.
- Money and quantity fields are numeric; coordinates are fixed precision.
- Snapshot columns on orders/items preserve historical address, material name, unit, unit price, and totals.

### 4.3 Entity summary

- Users and profiles: users, buyer_profiles, supplier_profiles, buyer_addresses, supplier_documents.
- Auth/security: refresh_tokens, verification_tokens, password_reset_tokens, fulfillment_access_grants.
- Catalog: categories, materials, material_proposals, supplier_offers.
- Orders/inventory: orders, order_items, order_status_history, stock_movements, stock_restoration_records.
- Payments: payments, payment_attempts, refunds.
- Delivery: deliveries, delivery_estimate_history, delivery_attempts, delivery_confirmations.
- Trust: disputes, reviews, admin_audit_logs.
- Platform: notifications, system_settings.

---

## 5. API development sequence

Base path: `/api/v1`.

1. Health and metadata.
2. Auth, verification, refresh, logout, password reset.
3. Profiles, supplier approval, license upload, account lifecycle, fulfillment grants, audit.
4. Catalog, proposals, offers, catalog images.
5. Addresses, supplier location, map data.
6. Delivery estimate endpoint/service.
7. Recommendation endpoint.
8. Orders and supplier response.
9. Simulated payments, retries, refunds.
10. Supplier processing, shipping, delivery, preparation updates, returns.
11. Notifications and polling.
12. Reviews, confirmations, disputes, admin resolution.
13. Admin dashboard and management endpoints.

---

## 6. Phase-by-phase plan

### Phase 1 — Project architecture and repository foundation

- **Objectives:** Establish the two-app repository, build tooling, environment conventions, and architecture boundaries.
- **Features:** None user-facing.
- **Backend tasks:** Initialize Express + TypeScript; environment validation; app/server split; health endpoint; logging and error conventions; CORS and cookie configuration skeleton.
- **Frontend tasks:** Initialize React + TypeScript + Vite; Tailwind; shadcn/ui baseline; router and role-neutral app shell; API client skeleton.
- **Database changes:** None.
- **Required API endpoints:** `GET /api/v1/health`.
- **Dependencies:** None.
- **Testing:** Type check, lint, production build, health smoke test.
- **Deliverables:** Buildable client and server, README, `.env.example`, folder structure, architecture notes.
- **Exit criteria:** Both apps start; health endpoint works; no business logic yet; no unapproved dependencies.

### Phase 2 — PostgreSQL database design and Drizzle ORM schema

- **Objectives:** Turn the approved entities into a complete PostgreSQL/Drizzle schema and migration baseline.
- **Features:** All Version 1 entities, constraints, indexes, enums, and seed skeleton.
- **Backend tasks:** Drizzle config; schema files; migration generation; database client; seed framework; snapshot fields; audit/history tables.
- **Frontend tasks:** None.
- **Database changes:** Create all tables in the order in section 4; enforce unique/default constraints; define foreign-key behavior that prevents historical deletion.
- **Required API endpoints:** None.
- **Dependencies:** Phase 1.
- **Testing:** Migration apply/rollback in a clean database; constraint tests for one default address, one active offer, one review per order; seed smoke test.
- **Deliverables:** Drizzle schema, initial migration, ERD, seed data plan.
- **Exit criteria:** Migrations run cleanly; constraints enforced; no destructive cascade for historical records.

### Phase 3 — Backend foundation and configuration

- **Objectives:** Provide reusable backend infrastructure before feature modules.
- **Features:** Error envelope, validation middleware, auth middleware scaffold, role/scope helpers, audit service, simulated-email service, storage service, scheduler scaffold, system settings.
- **Backend tasks:** Standard response/error format; request validation; request logging; rate-limit base; file-upload configuration; settings loader; scheduler with advisory lock; environment secrets.
- **Frontend tasks:** API client with error handling; auth context shell; loading/error boundary; design tokens.
- **Database changes:** `system_settings` seeded with buffer, fallback speed, cutoff, notification retention.
- **Required API endpoints:** Health; optionally read-only public settings.
- **Dependencies:** Phases 1–2.
- **Testing:** Error format, validation, settings, scheduler lock, storage path checks.
- **Deliverables:** Shared backend foundation and API contract conventions.
- **Exit criteria:** Feature modules can register routes without reimplementing common concerns.

### Phase 4 — Authentication, JWT, registration, and authorization

- **Objectives:** Implement secure account creation, verification, login, session refresh, logout, reset, and role checks.
- **Features:** Buyer registration with simulated verification; supplier registration as Pending; login; access/refresh tokens; logout/revocation; forgot/reset password; lockout; rate limits; protected routes.
- **Backend tasks:** Password hashing; JWT signing/verification; refresh-token hashing/rotation; email-demo token service; authorization middleware; account-status checks; seed admin.
- **Frontend tasks:** Register/login/verify/reset screens; simulated-email demo page; auth context; token refresh; protected route guards; role-aware navigation shell.
- **Database changes:** `users`, auth token tables, profiles baseline.
- **Required API endpoints:** `POST /auth/register/buyer`, `POST /auth/register/supplier`, `POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET /auth/me`, demo simulated-email endpoint.
- **Dependencies:** Phase 3.
- **Testing:** Buyer activation; supplier remains Pending; token expiry/refresh/revocation; lockout; reset flow; role denial; no token in localStorage.
- **Deliverables:** Working authentication and authorization foundation.
- **Exit criteria:** All roles can authenticate appropriately; protected endpoints reject unauthorized users; auth tests pass.

### Phase 5 — Buyer, supplier, and administrator profiles, approvals, and account lifecycle

- **Objectives:** Implement role profiles, supplier approval, business license upload, suspension/deactivation, fulfillment grants, and audit logging.
- **Features:** Buyer profile; supplier business profile and private license; approval/rejection/resubmission; suspend/reactivate/deactivate users; fulfillment-only grants; admin audit log viewer; buyer activation confirmed without admin approval.
- **Backend tasks:** Profile services; private file storage and authorized download; supplier approval workflow; audit service; grant/expiry logic; account-status middleware; order-suspension hooks deferred to Phase 10 where needed.
- **Frontend tasks:** Buyer profile; supplier onboarding/status/resubmission; admin supplier review with private license viewer; user suspension controls; audit-log table; fulfillment grant controls.
- **Database changes:** `supplier_profiles`, `supplier_documents`, `buyer_profiles`, `fulfillment_access_grants`, `admin_audit_logs`.
- **Required API endpoints:** `GET/PATCH /buyers/me`, `GET/PATCH /suppliers/me`, `POST /suppliers/me/license`, `POST /suppliers/me/resubmit`, admin supplier list/approve/reject/license, admin suspend/reactivate/deactivate, admin fulfillment grant/revoke, admin audit-list.
- **Dependencies:** Phase 4.
- **Testing:** Pending restrictions; rejection reason/resubmission; private license access; grant expiry; audit entries; no public license URL.
- **Deliverables:** Complete account/profile/approval lifecycle.
- **Exit criteria:** Supplier cannot publish offers or appear publicly before approval; admin actions are audited; suspension rules are ready for order integration.

### Phase 6 — Master material catalog and supplier offer management

- **Objectives:** Build the shared catalog, proposal workflow, archive behavior, and one-active-offer rule.
- **Features:** Admin categories/materials; archive/restore; optional catalog image; supplier material proposals; admin proposal decisions; supplier offer create/update/activate/deactivate; one active offer per material.
- **Backend tasks:** Catalog services; offer uniqueness handling; archive cascading to offer deactivation; proposal workflow; catalog image upload; public catalog queries; supplier offer validation.
- **Frontend tasks:** Admin catalog and proposals; supplier offer table/forms; buyer catalog browse/search baseline; archive/restore controls.
- **Database changes:** `categories`, `materials`, `material_proposals`, `supplier_offers`.
- **Required API endpoints:** Public categories/materials; admin category/material CRUD, archive/restore, image; supplier proposals; admin proposal decision; supplier offer CRUD and activation; public material offers.
- **Dependencies:** Phase 5.
- **Testing:** Unique active offer; archived material cannot receive offers; historical snapshots remain; permission checks; image validation.
- **Deliverables:** Manageable catalog and supplier offer module.
- **Exit criteria:** Approved supplier can manage offers; archived materials behave correctly; buy-side catalog browsing works.

### Phase 7 — Buyer address book and location integration

- **Objectives:** Implement saved addresses, authoritative delivery coordinates, and supplier base location/radius.
- **Features:** Buyer address book; one default; map pin; browser geolocation as convenience; supplier base coordinates and optional radius.
- **Backend tasks:** Address CRUD; default-address transaction; coordinate validation; supplier location update; Haversine utility; address snapshot helper for later orders.
- **Frontend tasks:** Address list/form; map picker; default toggle; supplier location/radius settings; responsive map component.
- **Database changes:** `buyer_addresses`; supplier coordinate/radius fields.
- **Required API endpoints:** Buyer address CRUD/default; supplier location/radius update; optional map metadata.
- **Dependencies:** Phase 5.
- **Testing:** One default per buyer; coordinate validation; haversine calculations; ownership checks.
- **Deliverables:** Address book, map pin, and location data.
- **Exit criteria:** Buyer can select a saved address; supplier has one base location; map data persists correctly.

### Phase 8 — Supplier eligibility filtering and recommendation algorithm

- **Objectives:** Implement the five-factor recommendation engine with eligibility first and explainable results.
- **Features:** Eligibility filter; min-max normalization; availability scale; rating fallback; tie handling; total-cost price; explanation objects.
- **Backend tasks:** Eligibility queries; scoring service; price/fee computation; rating average query excluding hidden/disputed/cancelled reviews; `DeliveryEstimator` interface; explanation builder; recommendation endpoint. Use a deterministic estimator stub until Phase 9 is complete.
- **Frontend tasks:** Recommendation results table/cards; factor breakdown; source labels; “No ratings yet” display; quantity/deadline/address controls.
- **Database changes:** No new tables; use existing offers, profiles, addresses, orders/reviews.
- **Required API endpoints:** `POST /recommendations` (enabled after Phase 9 integration), `GET /materials/:id/offers` for comparison.
- **Dependencies:** Phases 6, 7, and Phase 9’s estimator for final enablement.
- **Testing:** Eligibility exclusions; price using delivery fee; exact availability/tie formulas; rating fallback; no fabricated values; unit tests with deterministic data.
- **Deliverables:** Tested scoring engine and recommendation UI.
- **Exit criteria:** Scoring matches approved formulas exactly; explanation never displays fallback rating as a real rating; endpoint remains disabled until Phase 9 is complete.

### Phase 9 — Delivery estimation and OpenRouteService integration

- **Objectives:** Implement road travel time, fallback estimates, deadline eligibility, and source tracking.
- **Features:** ORS travel time; Haversine fallback at configured speed; 30-minute buffer; 18:00 cutoff; Today/date/window logic; approximate labeling; cache/timeout/retry.
- **Backend tasks:** ORS adapter (matrix or directions); timeout/retry; fallback calculator; timezone/cutoff utilities; estimator metadata; configurable speed; wiring into recommendation and later orders.
- **Frontend tasks:** Reusable estimate display and calculation panel; source badge; same-day unavailable state.
- **Database changes:** `system_settings` fallback speed; delivery estimates are stored later on orders/deliveries.
- **Required API endpoints:** `POST /delivery/estimate`; recommendation endpoint uses the same service.
- **Dependencies:** Phase 3; Phase 7 for coordinates.
- **Testing:** Mocked ORS success/failure; fallback speed; buffer; cutoff; date/window; source label; caching/rate-limit behavior.
- **Deliverables:** Delivery estimator and display component.
- **Exit criteria:** Recommendation delivery-time scoring/deadline filtering uses this service; fallback is clearly labeled; tests pass offline and with mocked ORS.

### Phase 10 — Order management and inventory transactions

- **Objectives:** Implement order creation, stock checks, supplier acceptance/rejection, cancellations, expiry, and suspension side effects before payment.
- **Features:** Create Pending order; stock check at submission; response deadline; accept/reject; stock revalidation; auto-expiry; buyer cancellation; no editing; suspension auto-cancel; audit history.
- **Backend tasks:** Order service/state machine; offer stock queries; order creation with snapshots; deadline jobs; rejection reasons; cancellation service; order-history writer; suspension service hooks; paid-order queue definition.
- **Frontend tasks:** Checkout/order submission; buyer order list/detail; supplier order inbox; accept/reject dialogs; cancellation flow; status badges.
- **Database changes:** `orders`, `order_items`, `order_status_history`, `stock_movements`.
- **Required API endpoints:** `POST /orders`; buyer/supplier order lists; order detail; accept; reject; buyer cancel; supplier cancel; admin cancellation hook; expiry job not HTTP.
- **Dependencies:** Phases 5, 6, 7, 9.
- **Testing:** Stock failure at submission/acceptance; transitions; no edit; deadline expiry; suspension auto-cancel; authorization; history records.
- **Deliverables:** Working pre-payment order lifecycle.
- **Exit criteria:** Orders can be created and accepted/rejected correctly; no unapproved transitions; stock is never negative.

### Phase 11 — Simulated payment and refund workflows

- **Objectives:** Implement payment after acceptance, retry, atomic stock deduction, cancellation refunds, and inventory restoration records.
- **Features:** Simulated success/failure choice; payment attempts; retry until deadline; atomic payment/stock; refunds; paid cancellation; stock restoration confirmation; payment/refund history.
- **Backend tasks:** Payment service; row-locked transaction; payment reference generator; failed attempt handling; refund creation; cancellation with refund; stock restoration record creation/confirmation; admin correction.
- **Frontend tasks:** Clearly labeled simulated payment screen; success/failure controls; retry; payment status; refund status; stock-restoration forms for supplier/admin.
- **Database changes:** `payments`, `payment_attempts`, `refunds`, `stock_restoration_records`.
- **Required API endpoints:** Payment initiation/retry, payment status, cancellation/refund actions, supplier/admin stock-restoration confirmation/correction.
- **Dependencies:** Phase 10.
- **Testing:** Atomicity under concurrent payment; insufficient stock at payment; failed attempt; expiry; refund; stock restoration only after confirmation; no automatic restock.
- **Deliverables:** Complete payment/refund/inventory transaction module.
- **Exit criteria:** No scenario double-deducts stock, charges after failure, or restores stock without confirmation.

### Phase 12 — Supplier dashboard and order processing

- **Objectives:** Let suppliers process paid orders and fulfill deliveries, including suspended suppliers with limited access.
- **Features:** Processing gate; ship; deliver; preparation-time updates; failed attempt/reschedule; return confirmation; fulfillment-only mode; late flags.
- **Backend tasks:** Supplier action endpoints; fulfillment scope middleware; prep-estimate history; ETA recalculation; delivery attempt service; return confirmation; notifications hooks; audit.
- **Frontend tasks:** Supplier dashboard; order queue/detail; Processing/Shipped/Delivered actions; prep update modal; failed-delivery/reschedule forms; return confirmation; restricted fulfillment UI.
- **Database changes:** `deliveries`, `delivery_estimate_history`, `delivery_attempts`, `delivery_confirmations`; stock-restoration updates.
- **Required API endpoints:** Supplier order list/detail, process, ship, deliver, prep estimate, delivery attempts, return confirmation; fulfillment-scope equivalents.
- **Dependencies:** Phases 10, 11, 5, 9.
- **Testing:** Processing blocked before payment; prep update/ETA recalculation; late flag; failed-delivery workflow; fulfillment-only denials; normal supplier endpoints blocked during suspension.
- **Deliverables:** Supplier fulfillment application flow.
- **Exit criteria:** Paid order can progress to Delivered through valid actions; suspended supplier cannot use normal features.

### Phase 13 — Notifications and periodic polling

- **Objectives:** Deliver database-backed in-app notifications with 30-second polling and 90-day cleanup.
- **Features:** Event notifications; unread count; read/unread; 90-day purge; configurable polling interval on client.
- **Backend tasks:** Notification service; notification creation hooks in auth/order/payment/delivery/dispute services; read endpoints; purge job; idempotent event creation.
- **Frontend tasks:** Notification bell/list; unread badge; polling hook; mark-read; navigation from notification.
- **Database changes:** `notifications`.
- **Required API endpoints:** `GET /notifications`, unread count, mark one read, mark all read.
- **Dependencies:** Phases 4, 10, 11, 12; hooks added to earlier services.
- **Testing:** Event creation; polling; read state; purge cutoff; cleanup does not touch audit/order/payment records.
- **Deliverables:** Notification center and background purge.
- **Exit criteria:** Required events notify correct users; 90-day purge works; no WebSocket/email added.

### Phase 14 — Reviews, ratings, disputes, and return management

- **Objectives:** Implement verified reviews, 48-hour delivery response, administrator dispute resolution, rating exclusions, and Delivered-to-Cancelled exception.
- **Features:** Review after Delivered; one per order; hide/restore; rating average; confirm/dispute; no-response job; dispute resolution; full refund; stock restoration after inspection; review exclusion.
- **Backend tasks:** Review service; rating aggregate query; confirmation/dispute service; no-response job; admin resolution; refund/stock integration; review exclusion flags; audit.
- **Frontend tasks:** Buyer review form; confirm/dispute controls; supplier review list/rating; admin dispute review/resolution; review moderation.
- **Database changes:** `reviews`, `delivery_confirmations`, `disputes`; review exclusion fields.
- **Required API endpoints:** Submit review; supplier reviews; confirm/dispute; admin dispute list/resolve; admin review hide/restore.
- **Dependencies:** Phases 11, 12, 13, 5.
- **Testing:** Review eligibility; no duplicate; rating exclusions during open dispute; resolution outcomes; no-response; Delivered→Cancelled; refund; stock restoration.
- **Deliverables:** Complete reviews/disputes workflow.
- **Exit criteria:** Supplier ratings match approved exclusion rules; dispute actions produce correct order/payment/stock records.

### Phase 15 — Administrator dashboard and management functions

- **Objectives:** Give administrators a complete operational console.
- **Features:** Dashboard metrics; approvals; user management; catalog/proposals; order cancellation; paid-order suspension queue; disputes; review moderation; audit logs; stock-restoration corrections.
- **Backend tasks:** Aggregate queries; admin-only endpoints; audit writes; cancellation/refund orchestration; suspension queue; correction workflows.
- **Frontend tasks:** Admin layout/sidebar; dashboard cards; tables/filters; review/approval/dispute screens; audit log viewer.
- **Database changes:** No new tables; indexes as needed for admin queries.
- **Required API endpoints:** Admin dashboard; users; suppliers; orders; orders cancel; suspension queue; disputes; reviews; audit logs; stock-restoration correction.
- **Dependencies:** Phases 5, 6, 10, 11, 14.
- **Testing:** Role enforcement; all admin actions audited; cancellation/refund/stock rules; no price/quantity editing.
- **Deliverables:** Functional administrator console.
- **Exit criteria:** Every approved admin capability is reachable and audited; no historical rewrite.

### Phase 16 — Frontend design and responsive UI implementation

- **Objectives:** Produce a coherent, professional construction-marketplace interface across all roles.
- **Features:** Visual system; responsive navigation; cards/tables; comparison views; forms/modals; loading/empty/error/success states; accessibility.
- **Backend tasks:** None beyond supporting pagination/filtering required by UI.
- **Frontend tasks:** Design tokens; role layouts; mobile sidebar; product/offer cards; recommendation explanation; order timeline; state components; consistent typography/colors; keyboard/focus checks.
- **Database changes:** None.
- **Required API endpoints:** Existing endpoints; pagination/filter query support where missing.
- **Dependencies:** All feature screens.
- **Testing:** Responsive viewport checks; component tests; accessibility basics; empty/error/loading states.
- **Deliverables:** Polished responsive UI.
- **Exit criteria:** Desktop, tablet, and mobile usable; no broken primary flows; consistent components.

### Phase 17 — Security, validation, and error handling hardening

- **Objectives:** Audit and harden the entire application before final testing.
- **Features:** Authorization, validation, rate limiting, secure cookies, private uploads, safe errors, audit completeness, demo-email gating.
- **Backend tasks:** Ownership checks; DTO validation; upload magic-byte validation; CORS; cookie flags; secret handling; injection/XSS review; token revocation; admin route audit; rate-limit verification; simulated email endpoint limited to demo mode.
- **Frontend tasks:** Safe rendering; no token storage; form errors; 401/403 handling; error boundaries.
- **Database changes:** Constraints/indexes; no destructive changes.
- **Required API endpoints:** No new feature endpoints; consistent error contract.
- **Dependencies:** Phases 4–16.
- **Testing:** Permission matrix; file upload attacks; rate limits; session revocation; private license access; demo-token exposure; dependency audit.
- **Deliverables:** Security hardening report and fixes.
- **Exit criteria:** No known critical authorization, upload, token, or transaction defects.

### Phase 18 — Testing, debugging, and final integration

- **Objectives:** Prove the full workflow and edge cases work together.
- **Features:** End-to-end flows, sample data, regression suite, bug fixes.
- **Backend tasks:** Integration tests; transaction/concurrency tests; job tests; seed data; logging checks.
- **Frontend tasks:** End-to-end manual/automated flows; responsiveness; error-state verification; demo data UI.
- **Database changes:** Seed data only; no unapproved schema changes.
- **Required API endpoints:** Full API regression.
- **Dependencies:** Phases 1–17.
- **Testing:** Auth, RBAC, approvals, catalog, offers, addresses, recommendation, delivery fallback, order lifecycle, payment atomicity, cancellation, refunds, suspension, fulfillment access, notifications, reviews, disputes, returns, admin audit, responsive UI.
- **Deliverables:** Tested release candidate and test report.
- **Exit criteria:** Approved critical-path tests pass; no open critical bugs; seed script works from clean database.

### Phase 19 — Deployment and demonstration preparation

- **Objectives:** Produce a reproducible deployment and a reliable demonstration flow.
- **Features:** Production build, environment configuration, migration, seed, health check, backup, demo script.
- **Backend tasks:** Serve built client; production env validation; cookie/cors settings; scheduler startup; ORS key; logs; health checks; migration/seed commands.
- **Frontend tasks:** Production build; API base URL; asset checks; demo reset instructions.
- **Database changes:** Apply migrations and demo seed only.
- **Required API endpoints:** Health and existing production API.
- **Dependencies:** Phase 18.
- **Testing:** Clean deploy, smoke tests, backup/restore, fallback simulation, demo run-through.
- **Deliverables:** Deployment guide, demo script, seeded dataset, backup/restore notes.
- **Exit criteria:** A clean environment can install, migrate, seed, start, and complete the primary demonstration flow.

---

## 7. Testing strategy

### 7.1 Test layers

- **Unit tests:** Haversine, min-max scoring, availability scale, rating fallback, state machines, time/cutoff utilities, token helpers.
- **Integration tests:** Auth flows, RBAC, approval/suspension, catalog constraints, recommendation endpoint, delivery estimator with mocked ORS, order transitions, payment transaction, refunds, stock restoration, disputes, notifications.
- **Concurrency tests:** Two buyers attempting payment for the final stock unit; only one succeeds; rejected transaction leaves no partial stock/payment state.
- **Frontend tests:** Form validation, role routes, recommendation explanation, order timeline, empty/loading/error states.
- **Manual end-to-end:** Buyer journey, supplier approval and fulfillment, administrator approval/dispute/cancellation, suspension and fulfillment-only access.
- **Resilience tests:** ORS unavailable, DB connection failure, scheduled job duplicate execution.

### 7.2 Required critical-path test scenarios

1. Buyer verification activates account without admin approval.
2. Supplier stays Pending and cannot publish offers until approved.
3. Recommendation excludes ineligible suppliers and applies exact weights.
4. Payment succeeds atomically with stock deduction.
5. Payment fails and retries; stock is unchanged until success.
6. Cancellation does not auto-restock; confirmation restores only accepted quantity.
7. Suspended supplier auto-cancels Pending/Accepted-unpaid orders and cannot use normal endpoints.
8. Fulfillment-only supplier can advance released paid orders only.
9. Delivered dispute upheld → Cancelled + Refunded + returned-goods stock handling.
10. Review exclusion while dispute is open and after cancellation/refund.
11. Notification 90-day purge leaves history intact.
12. ORS failure produces clearly labeled approximate estimate.

---

## 8. Phase dependencies

```text
1 → 2 → 3 → 4 → 5 → 6 → 7 → 9 → 8 (final enablement)
                         └→ 10 → 11 → 12 → 14
                                   └→ 13
5,6,10,11,14 → 15
all feature phases → 16 → 17 → 18 → 19
```

---

## 9. Risks and mitigation

| Risk | Mitigation |
|---|---|
| Payment/stock race | Row-locked transaction, conditional stock checks, concurrency tests, idempotency guards. |
| ORS quota or outage | Server-side timeout, small cache, matrix request where practical, configured fallback speed, visible approximate label. |
| OSM geocoding ambiguity | V1 uses map pin and browser geolocation only; address search/reverse geocoding requires a separately approved provider. |
| Suspended supplier bypass | Separate fulfillment scope, route-level checks, grant expiry/revocation, audit tests. |
| Refund/stock inconsistency | Separate refund and stock-restoration records; no auto-restock; explicit confirmation and admin correction. |
| Background job duplication | PostgreSQL advisory lock and idempotent jobs. |
| Simulated email token exposure | Demo-only endpoint, no production logs, single-use expiring tokens. |
| Upload abuse | Size/type/magic-byte checks, private license storage, authenticated download route. |
| Scope overrun | Phase gates, defer non-v1 features, keep admin/audit/dispute workflows narrow. |
| Data deletion accidents | Status/archive fields, restricted delete paths, no cascading delete of history. |
| UI inconsistency | Design system early, shared components, responsive review in Phase 16. |

---

## 10. Final implementation checklist

- [ ] Requirements source is available and unchanged.
- [ ] Approved stack and weights are untouched.
- [ ] Database migrations apply cleanly from empty state.
- [ ] One default address, one active offer, and one review per order constraints exist.
- [ ] Auth uses memory access token and HttpOnly refresh cookie; no localStorage tokens.
- [ ] Buyer activation and supplier approval workflows work.
- [ ] Supplier suspension and fulfillment-only access enforce least privilege.
- [ ] Recommendation eligibility, formulas, fallback, and explanations are exact.
- [ ] Payment-success and stock-deduction transaction is atomic.
- [ ] Inventory is never auto-restored without confirmation.
- [ ] Cancellation, refund, failed delivery, and Dispute flows produce correct audit records.
- [ ] ORS fallback works and is visibly labeled.
- [ ] Notifications poll and purge after 90 days without deleting history.
- [ ] Admin actions are audited and cannot rewrite prices/quantities.
- [ ] Responsive primary flows work on desktop, tablet, and mobile.
- [ ] Critical-path tests and demo script pass.
- [ ] No application code was written before plan approval.

---

## 11. Decisions to confirm before coding

1. Root-level `plan.md` is currently missing; confirm that `/home/devaman/.opencode/plan/plan.md` is the approved copy to use.
2. Confirm supporting libraries: Zod, Multer, Leaflet/React-Leaflet, Vitest, Supertest, React Testing Library.
3. Confirm v1 uses map pin + browser geolocation only, with no address-search/reverse-geocoding provider.
4. Confirm ORS Matrix API for travel times (or a directions endpoint if matrix quota is unsuitable).
5. Confirm local disk storage for private license files and catalog images in v1.
6. Confirm the in-process scheduler with PostgreSQL advisory lock, rather than an external queue.
7. Confirm deployment target later; the plan supports a single-server deployment and local demonstration.
