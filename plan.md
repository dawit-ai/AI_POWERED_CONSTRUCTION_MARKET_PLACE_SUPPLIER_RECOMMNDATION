# AI-Powered Construction Material Marketplace and Supplier Recommendation System

**Working specification — interview draft**

- Status: Version 1 consolidated requirements — approved by the project owner. This is not an implementation plan.
- Last updated: 2026-12-23
- Codebase status: untouched.

## 1. Product overview

A centralized web marketplace connecting construction material buyers with suppliers. Buyers search for materials, compare supplier offers, receive explainable supplier recommendations, place orders, complete simulated payment after supplier acceptance, and track delivery. Suppliers manage offers, stock, orders, and deliveries. Administrators manage users, supplier approval, the master material catalog, reviews, and platform operations.

## 2. Roles

- **Buyer:** searches materials, compares and ranks supplier offers, places orders, pays after acceptance, tracks delivery, cancels where allowed, and reviews delivered orders.
- **Supplier:** registers for approval, manages offers and stock, receives and responds to orders, processes paid orders, arranges delivery, and records delivery outcomes.
- **Administrator:** approves or rejects suppliers, manages the master catalog and supplier catalog proposals, manages users, hides abusive reviews, and handles exceptions/disputes.

Supplier registration does not automatically mean approval.

## 3. Fixed technology stack

React + TypeScript, Tailwind CSS, shadcn/ui, Node.js + Express + TypeScript, PostgreSQL, Drizzle ORM, JWT authentication, OpenStreetMap, Haversine formula, and OpenRouteService.

## 4. Confirmed scope decisions

- Shared master material catalog managed by administrators. Suppliers create offers against approved catalog materials and may propose new entries for administrator approval.
- One order belongs to one supplier and may contain multiple products from that supplier. No multi-supplier checkout in v1.
- Delivery only in v1; no pickup.
- One base location per supplier. The buyer's selected delivery address is authoritative for distance and delivery estimation. Browser geolocation is only a convenience.
- Optional supplier-defined maximum delivery radius is a hard eligibility rule. If no radius is configured, no radius restriction applies.
- Minimum order quantity is deferred. Suppliers may reject orders that do not meet their preferred order size.
- Payment is simulated and occurs only after supplier acceptance. Payment status and order status remain separate.
- No temporary stock reservation. Stock is checked at submission, revalidated at acceptance, and checked again during payment. Final stock deduction occurs only after successful simulated payment and is atomic with payment success.
- Supplier response deadlines: 24 hours for standard orders and 2 hours for same-day orders.
- Payment deadlines: 24 hours after acceptance for standard orders and 2 hours after acceptance for same-day orders.
- Supplier cannot move an order to Processing until payment succeeds.
- Reviews are supplier-level, verified by delivered order, and one per order.
- Supplier accounts require administrator approval. Pending suppliers can log in but cannot publish offers, appear in recommendations, or receive orders. Rejected suppliers may correct and resubmit.
- One active offer per supplier per master catalog material; preparation time belongs to the offer.
- Email verification and password reset are simulated in v1. Notifications are database-backed in-app notifications refreshed by polling; no WebSockets or email notifications in v1.

## 5. Order statuses

- Pending
- Accepted
- Processing
- Shipped
- Delivered
- Rejected — supplier rejection only
- Cancelled — buyer, supplier, or administrator cancellation
- Expired — supplier response deadline or payment deadline exceeded

## 6. Payment statuses

Payment status is independent of order status. Payment statuses are:

- Pending
- Paid
- Failed
- Refunded

No payment record is required before supplier acceptance. A cancelled order with a successful refund retains its Cancelled order status and Refunded payment status.

Refund details are stored in a separate refund record containing amount, timestamp, reference, and status. Because payments and refunds are simulated, successful refunds are recorded as immediately completed.

Payment methods: Telebirr, CBE Birr, and Bank transfer, all simulated. Successful simulated payment generates a transaction reference.

Simulated payment testing:

- The payment interface must be clearly labeled as simulated.
- The tester/buyer can explicitly choose to simulate a successful payment or a failed payment.
- Random payment failures are not used.
- A failed attempt sets payment status to Failed, does not deduct stock, and allows retry before the payment deadline.
- Successful simulated payment and stock deduction occur atomically.

## 7. Core order workflow

1. Buyer searches for a material and requests a quantity and delivery requirement.
2. System evaluates eligible suppliers and ranks them using the weighted recommendation algorithm.
3. Buyer selects a supplier offer and submits an order. Stock is checked at submission.
4. Order is Pending. Supplier must respond within the response deadline.
5. Supplier accepts or rejects.
   - If stock is insufficient at acceptance, the supplier cannot accept; the order is Rejected with an insufficient-stock reason.
   - If the supplier rejects for another reason, the order is Rejected.
   - If the supplier does not respond by the deadline, the order Expires.
6. On acceptance, the order remains Accepted while payment is Pending.
7. Buyer completes simulated payment within the payment deadline.
   - Stock is rechecked. If insufficient, payment is blocked, no successful payment is recorded, and the order is Cancelled with reason `stock_unavailable`.
   - On success, payment and stock deduction occur atomically.
   - If payment is not completed by the deadline, the order Expires.
8. Only after successful payment may the supplier move the order to Processing.
9. Supplier moves the order to Shipped and then Delivered.
10. After Delivered, the buyer may submit one supplier review.

## 8. Order editing, cancellation, expiry, failed delivery, and disputes

### 8.1 Order editing

- Submitted orders cannot be edited.
- Buyers cannot change quantity, delivery address, or delivery requirement after submission.
- To correct an order, the buyer must cancel it under the cancellation rules and place a new order.
- Suppliers cannot change an accepted order's price or quantity. If an order cannot be fulfilled, the supplier must reject it before acceptance or follow the applicable cancellation procedure afterward.
- Existing cancellation rules remain in force.

### 8.2 Cancellation and refunds

- Before payment, the buyer may cancel freely.
- After payment but before Processing, the buyer may cancel and receive a full simulated refund. Stock is not restored automatically; the inventory-restoration check in section 8.4 applies.
- After Processing or Shipped, no automatic buyer cancellation. Exceptional cases are handled by the supplier or administrator.
- A supplier may cancel a paid order only before Processing, with a required reason and full simulated refund. Stock restoration follows the inventory-restoration check in section 8.4. After Processing, the supplier must request administrator intervention.
- An administrator may cancel an order before Delivered, with a required reason and full simulated refund. Stock restoration follows the inventory-restoration check in section 8.4.
- Supplier or administrator cancellation is represented by Cancelled. Cancellation reasons, refund status, and stock-restoration details must be recorded for audit purposes.
- Supplier response timeout and payment timeout produce Expired.
- Supplier rejection produces Rejected.

### 8.3 Failed delivery

- Suppliers can record a failed delivery attempt with a required reason.
- The buyer receives an in-app notification.
- One rescheduled delivery attempt is allowed.
- If the second attempt fails, the order is Cancelled and the buyer receives a full simulated refund.
- Stock is not automatically restored when delivery fails. Stock is restored only after the supplier confirms that the goods have been returned, including returned quantity and condition.
- Administrators can review or correct disputed return and stock-restoration records.
- Failed-delivery information is kept in delivery records; no additional order status is introduced.
- Failed-delivery and return records are text-only in v1. A failed delivery record requires a failure reason and allows an optional supplier note. Return confirmation records returned quantity and condition. Image uploads are not used for failed deliveries or returned goods.

### 8.4 Inventory restoration after cancellation or return

- Stock must not be restored automatically merely because an order is cancelled before Shipped.
- If goods have not been dispatched, stock may be restored only after confirming that the goods remain physically available and in acceptable condition.
- If goods have been shipped, stock may be restored only after the returned goods are received and inspected.
- Restored and non-restored quantities must be recorded separately, with reason/condition and the supplier or administrator who confirmed them.
- A non-restored quantity may include missing, damaged, unusable, or unreturned goods.
- Administrators may review or correct disputed return and stock-restoration records.

### 8.5 Delivery confirmation and disputes

- The supplier marks the order Delivered.
- The buyer is notified when the order is marked Delivered.
- The buyer may confirm receipt or raise a dispute within 48 hours.
- Administrators review disputes and determine the appropriate resolution.
- The buyer may submit a supplier-level review immediately after the order becomes Delivered; the buyer does not have to wait for the 48-hour dispute window to close.
- If a dispute is open, the associated review is excluded from the supplier's average rating until the dispute is resolved.
- If the buyer neither confirms nor disputes within 48 hours, the order remains Delivered and the buyer response outcome is recorded as "No response." No automatic cancellation or refund occurs.
- Dispute resolution review rules:
  - Dispute rejected or closed without changing the order: the review returns to the supplier average unless separately hidden by an administrator.
  - Dispute upheld and the order is cancelled or refunded: the review is permanently excluded from the supplier average.
  - Dispute upheld but the order remains Delivered: the review is included unless an administrator hides it.
- Delivery confirmation and dispute records are maintained.

## 9. Delivery requirements and deadline rules

Buyer selects:

- ASAP (default)
- Today
- Specific delivery date
- Optional delivery time window

Eligibility and deadline rules:

- Estimated delivery time = supplier preparation time + OpenRouteService road travel time + 30-minute safety buffer.
- The same 30-minute buffer and estimated delivery time are used for both delivery-time scoring and hard-deadline eligibility.
- If OpenRouteService is unavailable, use Haversine distance and a conservative average fallback speed, initially 25 km/h, plus preparation time and the 30-minute buffer.
- Fallback results must be clearly labeled as approximate estimates, not actual road-route ETAs. The fallback speed must be configurable.
- Record whether each estimate came from OpenRouteService or the fallback calculation.
- Today: estimated arrival must be before 18:00 Ethiopia local time (UTC+3).
- Specific date or time window: estimated arrival must be before the end of the requested window.
- ASAP: no additional deadline restriction; delivery time still affects the weighted score.
- If the buyer requests Today after the 18:00 cutoff, the interface must indicate that same-day delivery is unavailable.
- Suppliers that cannot meet a hard deadline are excluded from eligible recommendations.

## 10. Delivery fee

- Supplier configures one delivery fee per order.
- Optional free-delivery threshold based on order subtotal.
- Delivery fee is charged once per supplier order, not once per product.
- The estimated delivery fee is included in the recommendation price calculation.
- For a single-material recommendation: total cost = unit price × requested quantity + applicable delivery fee.
- If the buyer may add more products before checkout, the interface must label the delivery fee as an estimate.

## 11. Recommendation algorithm

Weights are fixed:

| Factor | Weight |
|---|---:|
| Price | 30% |
| Distance | 20% |
| Availability | 20% |
| Delivery time | 15% |
| Supplier rating | 15% |

### 11.1 Eligibility before scoring

A supplier must:

- Be approved and active.
- Have an active offer for the requested catalog material.
- Have enough stock for the requested quantity.
- Be able to deliver to the buyer's delivery address, including any supplier-defined maximum radius.
- Meet any hard delivery deadline.

### 11.2 Normalization

- **Price, distance, delivery time:** supplier-to-supplier min-max normalization among eligible suppliers. Best eligible value = 100; worst = 0.
- **Price input:** total estimated cost, including delivery fee.
- **Distance input:** Haversine straight-line distance between the buyer's selected delivery coordinates and the supplier's base coordinates.
- **Delivery-time input:** preparation time + road travel time + 30-minute buffer. When OpenRouteService is unavailable, use the conservative fallback estimate and mark it as approximate.
- **Availability:** fixed stock-coverage scale. Exactly enough stock = 50; twice the requested quantity or more = 100; linear in between.
- **Rating:** fixed scale. Average visible rating divided by 5, multiplied by 100.
- **No reviews:** neutral fallback score of 50 for calculations only. Interface displays "No ratings yet".
- **Ties:** if all eligible suppliers have the same value for a factor, all receive 100 for that factor.

### 11.3 Explainability

The system must explain why a supplier received a score, using actual database values and the five weighted factors. The explanation must clearly distinguish straight-line distance from road travel time and identify when a delivery estimate is an approximate fallback rather than an OpenRouteService road-route ETA. The neutral rating fallback must never be displayed as an actual customer rating.

### 11.4 Open algorithm details

- None for scoring inputs. The scoring inputs, normalization, buffer, distance source, and fallback rule are confirmed. Explanation layout and wording remain a UI/design decision.

## 12. Reviews and ratings

- Only the buyer who placed the order may review the supplier.
- Review is allowed only after the order is Delivered.
- The buyer may review immediately after Delivered; no wait for the 48-hour dispute window is required.
- One supplier-level review per order.
- 1–5 star rating and optional comment.
- Reviews cannot be edited after submission in v1.
- Administrators can hide abusive reviews. Hidden reviews are excluded from the supplier average.
- If a dispute is open, the associated review is excluded from the supplier average until the dispute is resolved.
- After resolution: a rejected or closed dispute without order change returns the review to the average unless hidden; an upheld dispute that cancels/refunds the order permanently excludes the review; an upheld dispute that leaves the order Delivered includes the review unless hidden.
- Product-level reviews are not in v1.
- Supplier rating is the average of visible verified reviews that are not excluded by an open dispute or a cancellation/refund resolution.

## 13. Accounts, supplier approval, and buyer addresses

### 13.1 Supplier registration and approval

- Supplier registration creates an account with **Pending approval** status.
- Pending suppliers can log in and view or update their profile and approval status.
- Pending suppliers cannot publish material offers, appear in buyer recommendations, or receive orders.
- Administrators can approve or reject supplier applications.
- Rejection must include a reason.
- Rejected suppliers can correct their information and resubmit for approval.
- Only approved suppliers become active marketplace suppliers.

Required supplier information:

- Owner name
- Business name
- Phone number
- Physical business address and map location
- TIN
- Business license number
- Business license image

National ID is not required in v1. Access to uploaded business license images is restricted to authorized administrators. File types and sizes must be validated, and private document URLs must not be exposed publicly.

### 13.2 Buyer delivery address book

- Buyers can manage multiple saved delivery addresses.
- Each address includes a label, recipient name, phone number, address description, latitude, longitude, and default-address indicator.
- Each buyer may have only one default address.
- At checkout, the buyer selects the delivery address for the order.
- The order stores a snapshot of the selected delivery address so later address changes do not modify historical orders.
- The selected delivery address is used for supplier distance calculations, delivery estimates, and eligibility checks.

## 14. Simulated email and notifications

### 14.1 Simulated email

- Version 1 uses simulated email for verification and password-reset links.
- No external SMTP provider is integrated in v1.
- Verification and password-reset links are displayed through a development/demo interface or logged securely on the server.
- The documentation must clearly state that email delivery is simulated.
- Sensitive reset tokens must not be exposed in production logs or public pages.
- The architecture should remain reasonably extendable so real SMTP delivery can be added later.

### 14.2 In-app notifications

- Notifications are stored in the database and displayed in the application.
- The interface refreshes notifications through polling approximately every 30 seconds.
- Notification events include new orders, order acceptance or rejection, payment reminders, payment success or failure, order expiration, and order status changes.
- Notifications support read and unread status.
- In-app notifications are retained for 90 days and automatically purged after that period.
- Notification cleanup must not affect order history, payment records, delivery records, reviews, stock movements, or administrative audit logs.
- WebSockets and email notifications are not implemented in v1.

## 15. Supplier offers and preparation time

- A supplier may have only one active offer for a given master catalog material.
- The one-active-offer-per-supplier-per-material rule is enforced at the database level.
- Each offer contains its material reference, unit price, available stock, preparation time, and active/inactive status.
- Preparation time belongs to the individual offer, not the supplier account.
- Inactive or historical offers remain stored.
- Catalog materials are archived, not hard-deleted. Archived materials disappear from buyer search and cannot receive new supplier offers. Existing offers for an archived material become inactive. Historical orders retain material snapshots.

## 16. Administration, security, uploads, and account lifecycle

### 16.1 Administrator permissions and audit

Administrators can:

- Approve or reject supplier applications.
- Suspend and reactivate buyer and supplier accounts.
- Hide and restore reviews.
- Cancel orders before Delivered, with a required reason.
- Review and correct returned-goods and stock-restoration records.
- View administrative audit logs.
- Manage the master catalog and supplier catalog proposals.

Administrators cannot directly edit accepted order prices or quantities or silently rewrite historical order records.

Every administrative action must be recorded with the administrator ID, action, affected record, reason, and timestamp.

### 16.2 Uploads

- Business license image is required for supplier approval.
- Accepted license formats: JPG, PNG, PDF. Maximum size: 5 MB.
- Catalog materials may have one optional administrator-managed image.
- Accepted catalog image formats: JPG, PNG, WebP. Maximum size: 2 MB.
- Supplier offer images and user profile images are not implemented in v1.
- Image uploads are not implemented for failed deliveries or returned goods.
- File types and sizes must be validated on the server.
- Private business license documents must be protected from unauthorized access.

### 16.3 Password and JWT security

- Minimum password length: 8 characters.
- Require at least one letter and one number.
- Temporarily lock login after 5 consecutive failed attempts for 15 minutes.
- Apply appropriate rate limits to authentication and password-reset endpoints.
- Access token expires after approximately 15 minutes and is stored in memory on the client.
- Refresh token expires after approximately 7 days and is stored in an HttpOnly cookie.
- Implement token refresh, logout, and refresh-token revocation.
- Configure Secure and appropriate SameSite cookie settings for production HTTPS deployments.
- Never store authentication tokens in localStorage.

### 16.4 Account suspension, deactivation, and deletion

- No self-service account deletion in v1.
- Buyers and suppliers may request account deactivation through an administrator.
- Administrators can suspend or deactivate accounts.
- Suspended or deactivated users cannot log in or perform new marketplace activities.
- Suspended suppliers disappear from recommendations and their offers are hidden.
- Pending unpaid orders for suspended suppliers must be cancelled or expired with a recorded reason.
- Paid orders already in Processing or Shipped continue toward delivery unless an administrator cancels them with a reason and processes the applicable simulated refund.
- Suspended buyers cannot place new orders or make new payments; existing paid orders continue toward delivery unless an administrator intervenes.
- Reactivating a supplier restores account access, but previously hidden offers remain inactive until the supplier manually reactivates them.
- Accounts and historical orders, payments, refunds, reviews, delivery records, stock movements, and audit records must not be hard-deleted or cascade-deleted.
- Historical records are preserved for consistency and auditing.

**Known contradiction requiring resolution:** if a suspended supplier cannot log in, that supplier cannot move a paid Processing order to Shipped or record delivery. Option A says such orders "continue toward delivery," but this is not operationally possible without either limited supplier fulfillment access or administrator cancellation. This must be resolved before implementation.

## 17. Preliminary data entities

This is a working list, not a finalized schema.

- **users:** authentication identity, role, account status (active, suspended, deactivated), email verification state, password hash, failed-login count, lockout timestamp.
- **buyer_profiles:** buyer details.
- **buyer_addresses:** label, recipient name, phone number, address description, latitude, longitude, default-address indicator; one default per buyer.
- **supplier_profiles:** business details, approval status, rejection reason, base coordinates, maximum delivery radius, delivery fee, free-delivery threshold.
- **supplier_documents:** business license image, file metadata, validation state; private access only.
- **categories:** master catalog categories.
- **materials:** admin-managed master material definitions, units, optional catalog image.
- **material_proposals:** supplier-proposed catalog entries awaiting administrator approval.
- **supplier_offers:** supplier, material, unit price, stock quantity, preparation time, active/inactive status; unique active offer per supplier/material.
- **orders:** buyer, supplier, status, delivery address snapshot, delivery coordinates snapshot, delivery requirement, subtotal, delivery fee, total, response deadline, payment deadline, cancellation reason and cancellation actor where applicable.
- **order_items:** order, offer/material snapshot, quantity, unit price, line total.
- **order_status_history:** status transitions, reasons, actor, and timestamps; includes cancellation and stock-restoration audit details (recommended).
- **stock_movements:** stock deduction, restoration, and correction records with reason, actor, quantity, and timestamp (recommended for audit).
- **payments:** order, method, status (Pending, Paid, Failed, Refunded), amount, transaction reference, timestamps, retry information.
- **refunds:** order, payment, amount, timestamp, reference, status (completed immediately because simulated).
- **deliveries:** preparation estimate, distance value, travel-time source (OpenRouteService or fallback), fallback indicator, road travel time, 30-minute buffer, estimated arrival, delivery status, delivered timestamp.
- **delivery_attempts:** attempt number, failure reason, rescheduled time, and return-confirmation details including returned quantity, condition, and confirming supplier/administrator.
- **delivery_confirmations:** order, buyer confirmation status, confirmation timestamp.
- **disputes:** order, buyer, reason, status, resolution, reviewing administrator, timestamps.
- **reviews:** order (unique), buyer, supplier, rating, comment, hidden flag; excluded from average while an associated dispute is open.
- **notifications:** user, type, payload, read/unread state, timestamps.
- **verification_tokens / password_reset_tokens:** simulated email tokens with expiry and single-use rules.
- **admin_audit_logs:** administrator ID, action, affected record, reason, and timestamp.

## 18. Resolved issues and remaining technical decisions

### 18.1 Resolved issues

The six originally flagged ambiguities are resolved in section 19:

- Suspended supplier fulfillment uses administrator-enabled, 7-day renewable fulfillment-only access.
- Pending and Accepted-but-unpaid orders are automatically cancelled on supplier suspension with reason `supplier_suspended`.
- Upheld Delivered disputes may transition Delivered → Cancelled with full refund and return-dependent stock restoration.
- Buyers activate through simulated email verification without administrator approval.
- Suppliers may update preparation estimates on accepted paid orders before Shipped.
- Delivery estimates are displayed in hours/days with an expandable calculation and source label.
- Inventory is never automatically restored merely because an order is cancelled before Shipped. Restoration requires physical availability/condition confirmation or returned-goods inspection, and restored/non-restored quantities are recorded separately.

### 18.2 Remaining technical decisions for the implementation plan

- OpenStreetMap geocoding/reverse-geocoding approach and compliance with tile/provider usage policies.
- OpenRouteService timeout, retry, caching, and rate-limit strategy.
- File-storage location and private document-serving mechanism.
- Background-job mechanism for order expiry, notification purge, and scheduled cleanup.
- Refresh-token revocation storage and logout behavior across devices.
- Password-reset/verification token expiry and demo-interface access restrictions.
- Exact rounding and display rules for normalized factor scores.
- Notification events for delivery failure, return confirmation, and disputes beyond the currently listed events.
- Admin audit-log retention and access rules.
- Payment-attempt modeling and transaction-reference format.
- Supplier preparation-estimate update field representation and audit history structure.

## 19. Final approved resolutions to the six remaining ambiguities

**Status: approved by the project owner, including the cross-cutting inventory restoration rule.**

### 19.1 Suspended supplier fulfillment

**Rule:** suspension blocks normal login and all normal marketplace activity. An administrator may explicitly enable a narrowly scoped **fulfillment-only access** mode for a suspended supplier. That mode permits the supplier to view and update only paid orders that are already Processing or Shipped (and, when the administrator chooses, paid orders that have not yet reached Shipped). The supplier may move Processing to Shipped, record delivery attempts, mark Delivered, and confirm returned goods. The supplier cannot view new orders, publish offers, change prices, access catalog management, or use any other normal marketplace feature. The administrator can revoke fulfillment access at any time. Every action is audited.

**Consequences:** this requires a restricted authorization scope in addition to the normal supplier role, explicit administrator enablement, route-level enforcement, and audit coverage. It preserves paid customer orders without restoring normal access. If fulfillment access is not enabled, the administrator must cancel/refund any affected paid order.

**Approved rule:** use an administrator-enabled “fulfillment-only” session rather than giving suspended suppliers normal login access. The default fulfillment-only grant lasts 7 days and may be renewed by an administrator when necessary.

### 19.2 Orders during supplier suspension

**Rule:** when a supplier is suspended, the system automatically cancels all Pending and Accepted-but-unpaid orders with reason `supplier_suspended`. No refund is required because no payment exists. Paid orders are preserved. For paid orders that have not reached Shipped, the administrator chooses either to enable fulfillment-only access so the order can continue, or to cancel the order with a full simulated refund. Stock is not restored merely because an order is cancelled. If goods were not dispatched, stock is restored only after confirming the goods remain physically available and acceptable; if goods were shipped, stock is restored only after returned goods are received and inspected. Restored and non-restored quantities are recorded separately.

**Consequences:** buyers and suppliers must be notified. The administrator needs a queue of affected paid orders. Pending and Accepted-unpaid orders no longer wait for timeout. Expired remains reserved for deadline expiry.

**Approved rule:** automatic cancellation is performed by the system with actor `system` and reason `supplier_suspended`; paid pre-Shipped orders require an explicit administrator decision. Any Pending payment record for an automatically cancelled accepted-but-unpaid order is closed as Failed with reason `order_cancelled_supplier_suspended`.

### 19.3 Delivered disputes and administrator cancellation

**Rule:** after an upheld dispute on a Delivered order, an administrator may transition the order from Delivered to Cancelled, record the dispute resolution and reason, and create a full simulated refund record. Payment status becomes Refunded. Stock is not restored automatically because the goods were delivered; restoration occurs only after the supplier confirms the returned goods were received and inspected. Restored and non-restored quantities are recorded separately, and an administrator may correct the return record. The associated review is permanently excluded from the supplier average. If no review exists yet, the buyer cannot submit a new review for the cancelled order. Partial refunds are not supported in v1.

**Consequences:** the order history must support the exception transition Delivered → Cancelled, and the order timeline must retain both the original delivery and the later cancellation. Buyer and supplier notifications are required. Refund and stock-restoration audit records are required.

**Approved rule:** only full refunds are supported; an upheld post-Delivered dispute is the only path for administrator cancellation after Delivered; no new review is allowed after that cancellation.

### 19.4 Buyer registration

**Rule:** a buyer registers with the required account details, receives a simulated email verification link, and remains `pending_verification` until the link is used. After successful verification, the buyer becomes `active` immediately without administrator approval. The buyer cannot place orders or use protected buyer features until verified.

**Consequences:** buyer activation depends on the simulated-email demo interface. No administrator approval queue is needed for buyers. The simulated-email limitation must be documented clearly.

**Approved rule:** buyers do not require administrator approval; simulated email verification alone activates the account. Verification token expiry is 24 hours.

### 19.5 Preparation-time updates

**Rule:** on an accepted, paid order, before Shipped, the supplier may update the preparation estimate. The supplier enters revised remaining preparation time or an estimated ready-for-dispatch time; the system records the old and new values, recalculates the estimated arrival using the same delivery rules, and notifies the buyer. Multiple updates may be recorded with a full history. Price and quantity remain unchanged. If the revised estimate misses the original requested deadline, the order is not automatically cancelled; it is flagged as late or at risk for the buyer and administrator. After Shipped, preparation estimates cannot be changed.

**Consequences:** the delivery estimate can change after acceptance; recommendation scores are not rewritten, but the order’s current ETA and explanations update. Buyer notification and audit history are required. A late update needs a visible status and administrator review path.

**Approved rules:** supplier updates use remaining preparation time from the update moment (or an equivalent ready time); multiple updates are allowed; late estimates do not auto-cancel.

### 19.6 Delivery estimate display

**Rule:** display a human-friendly estimate in hours and days, for example “1 day 4 hours” or “Today by 17:40.” The buyer can expand a calculation breakdown showing preparation time, travel time, 30-minute buffer, total, and the estimate source: “OpenRouteService road route” or “Approximate fallback estimate.” Fallback estimates must contain the word “approximate” and must not be labeled as road-route ETAs. Display rounds up to the nearest 15 minutes; stored timestamps remain exact.

**Consequences:** UI needs an expandable explanation panel and source badges. Display formatting must be consistent across search, recommendation, checkout, order tracking, and delivery records.

**Approved rule:** display rounds up to the nearest 15 minutes; exact timestamps remain stored.

## 20. Decision log summary

- **D-001–D-008:** master catalog; supplier proposals; single-supplier orders; delivery-only; supplier delivery fee; total-cost price factor; payment after acceptance; stock checks without reservation.
- **D-009–D-018:** atomic payment/stock; payment and response deadlines; Cancelled/Expired statuses; cancellation/refund; delivery requirements; hard deadlines; buyer address authority; optional radius; deferred minimum order quantity.
- **D-019–D-025:** 30-minute buffer and 18:00 cutoff; min-max normalization; availability scale; rating fallback; verified reviews; per-order delivery fee; processing gate after payment.
- **D-026–D-028:** fixed weights; fixed stack; simulated payment methods.
- **D-029–D-034:** supplier approval workflow; required business documents; buyer address book; simulated email; in-app polling notifications; one active offer per material with preparation time per offer.
- **D-035–D-040:** no order editing; failed-delivery workflow; supplier/admin cancellation; Haversine distance factor; OpenRouteService travel time; conservative routing fallback; consistent delivery buffer.
- **D-041–D-046:** administrator permissions and audit logs; upload rules; password/JWT security; payment/refund statuses; delivery confirmation and 48-hour disputes; no self-service account deletion.
- **D-047–D-052:** suspension effects; catalog archival; review treatment after disputes; explicit simulated-payment demo controls; text-only delivery evidence; 90-day notification retention.
- **D-053:** approved the six final resolutions and the cross-cutting inventory restoration rule. Fulfillment-only access defaults to 7 days and is renewable by an administrator. Inventory is never automatically restored merely because an order is cancelled before Shipped; restoration requires physical availability/condition confirmation or returned-goods inspection, with restored and non-restored quantities recorded separately.

## 21. Risks and dependencies

1. **Suspended-supplier fulfillment** requires careful authorization scoping; a bypass would restore normal supplier access.
2. **OpenRouteService availability and quotas** remain an external dependency; fallback behavior is defined but caching/rate-limit policy is not.
3. **OpenStreetMap geocoding/reverse geocoding** is unresolved and may require a provider or manual map pin.
4. **Stock concurrency** without reservation requires a correct atomic transaction at payment.
5. **Background jobs** are required for response expiry, payment expiry, notification purging, and cleanup.
6. **Security** depends on correct refresh-token revocation, cookie settings, rate limiting, private license access, and simulated-email token handling.
7. **Dispute and return workflows** add several exceptional state transitions and audit requirements.
8. **Scope and timeline risk** is significant because of admin audit, disputes, failed delivery, refunds, notifications, and evidence handling.
9. **No-hard-delete policy** requires archival and historical snapshot discipline across all entities.
10. **Test coverage** must include authorization, atomic stock/payment, fallback routing, expiry, suspension, dispute resolution, review exclusion, and notification cleanup.

## 22. Use cases

1. Register buyer, complete simulated email verification, and activate account.
2. Log in, refresh session, log out, and reset password through simulated email.
3. Register supplier and submit business license.
4. Administrator approves or rejects a supplier; supplier resubmits after rejection.
5. Supplier manages profile, base location, delivery radius, delivery fee, and free-delivery threshold.
6. Supplier creates, updates, deactivates, or reactivates an offer.
7. Supplier proposes a new catalog material.
8. Administrator approves, rejects, archives, or restores catalog materials.
9. Buyer manages delivery addresses and chooses a default.
10. Buyer searches materials and selects quantity and delivery requirement.
11. System evaluates eligible suppliers and ranks them.
12. Buyer views recommendation explanations and fallback labels.
13. Buyer submits an order; stock is checked.
14. Supplier accepts or rejects; stock is revalidated at acceptance.
15. Supplier response deadline expires and order becomes Expired.
16. Buyer completes, fails, or retries simulated payment.
17. Payment deadline expires and order becomes Expired.
18. Buyer cancels before payment or after payment before Processing.
19. Supplier or administrator cancels an order with reason, refund, and stock restoration.
20. Supplier updates a preparation estimate on an accepted paid order.
21. Supplier moves a paid order to Processing, then Shipped.
22. Supplier records a failed delivery and reschedules once.
23. Supplier confirms returned goods and restores stock after a failed delivery.
24. Supplier marks Delivered; buyer confirms, disputes, or does not respond.
25. Administrator resolves a Delivered dispute, including cancellation/refund when upheld.
26. Buyer submits a supplier review; administrator hides or restores a review.
27. System excludes reviews during open disputes and after cancellation/refund resolution.
28. Administrator suspends a supplier; system cancels Pending and unpaid Accepted orders; administrator handles paid orders.
29. Administrator enables or revokes fulfillment-only access for a suspended supplier.
30. Administrator suspends or deactivates a buyer or supplier account.
31. Administrator views audit logs and corrects a returned-goods or stock-restoration record.
32. System purges notifications older than 90 days.
33. System falls back to approximate delivery estimates when OpenRouteService is unavailable.
