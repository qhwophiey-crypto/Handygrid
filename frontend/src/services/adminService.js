/**
 * Owner: Member 5 & Member 1
 * Purpose: API client functions for admin dashboard, provider queue, users, disputes, and commission settings.
 *
 * No demo fixtures live in this file. Every read returns an empty or zero
 * shape (pages render their empty states) and every mutation throws until
 * the Java team's endpoints exist. Each function names its intended
 * endpoint in a TODO — wiring the real API means replacing the stub body,
 * never touching page code.
 */
import { adminApiClient } from './adminAuthService.js';

/* ---------- Dashboard ---------- */

/**
 * Dashboard KPI grid — 14 raw numbers. Returns zeros until the API lands;
 * format money at the UI with formatCedis().
 */
export async function fetchDashboardStats() {
  // GET /admin/metrics on the admin client (admin token only, no customer
  // refresh). Keys match the backend metrics payload exactly.
  const { data } = await adminApiClient.get('/admin/metrics');
  return {
    totalCustomers: 0,
    totalProviders: 0,
    verifiedProviders: 0,
    pendingProviders: 0,
    rejectedProviders: 0,

    totalBookings: 0,
    pendingBookings: 0,
    activeBookings: 0,
    completedBookings: 0,
    cancelledBookings: 0,

    totalRevenue: 0,
    totalCommission: 0,
    pendingPayouts: 0,

    openDisputes: 0,
    ...data,
  };
}

/* ---------- Providers & verification queue ---------- */

/**
 * Provider directory with optional status filter.
 * @param {'ALL'|'PENDING'|'VERIFIED'|'REJECTED'|'SUSPENDED'} [status]
 */
export async function fetchProviders(status = 'ALL') {
  // TODO(Member 1): GET /admin/providers?status=PENDING (JWT required)
  void status;
  return [];
}

/** Verification queue = providers awaiting a decision. */
export async function fetchVerificationQueue() {
  return fetchProviders('PENDING');
}

/**
 * Record a verification decision. Admin rules enforced here once connected:
 * cannot approve without at least one submitted document; a rejection
 * requires a reason.
 * @param {string} providerId
 * @param {'APPROVED'|'REJECTED'} decision
 * @param {string} [reason] - required when decision is REJECTED
 */
export async function decideVerification(providerId, decision, reason = '') {
  // TODO(Member 1): POST /admin/providers/:id/verification (JWT required)
  void providerId;
  void decision;
  void reason;
  throw new Error('Admin API not connected');
}

/* ---------- Customers ---------- */

/**
 * Customer directory with optional status filter.
 * @param {'ALL'|'ACTIVE'|'SUSPENDED'} [status]
 */
export async function fetchCustomers(status = 'ALL') {
  // TODO(Member 1): GET /admin/customers?status=ACTIVE (JWT required)
  void status;
  return [];
}

/**
 * Suspend or reactivate a customer account. Once connected: a suspension
 * requires a reason (recorded on the account and in the audit trail).
 * @param {string} customerId
 * @param {'SUSPENDED'|'ACTIVE'} nextStatus
 * @param {string} [reason] - required when suspending
 * @param {string} actor    - admin email performing the action
 */
export async function setCustomerStatus(customerId, nextStatus, reason = '', actor = 'unknown') {
  // TODO(Member 1): PATCH /admin/customers/:id/status (JWT required)
  void customerId;
  void nextStatus;
  void reason;
  void actor;
  throw new Error('Admin API not connected');
}

/* ---------- Bookings ---------- */

// Spec rule: administrators do NOT casually modify bookings. The admin
// surface is read-only plus one audited action — escalate to dispute.
// No status overrides, no date edits, no amount edits.
export const BOOKING_STATUSES = ['ALL', 'PENDING', 'ACTIVE', 'COMPLETED', 'CANCELLED', 'DISPUTED'];

/**
 * Booking directory with optional status filter.
 * @param {'ALL'|'PENDING'|'ACTIVE'|'COMPLETED'|'CANCELLED'|'DISPUTED'} [status]
 */
export async function fetchBookings(status = 'ALL') {
  // TODO(Member 1): GET /admin/bookings?status=ACTIVE (JWT required)
  void status;
  return [];
}

/**
 * Escalate a booking into dispute resolution — the ONLY mutating admin
 * action on bookings (spec: no casual modification). Requires a reason;
 * appends to the booking's status history and the audit trail.
 * @param {string} bookingId
 * @param {string} reason
 * @param {string} actor - admin email performing the action
 */
export async function escalateBookingToDispute(bookingId, reason, actor = 'unknown') {
  // TODO(Member 1): POST /admin/bookings/:id/escalate (JWT required)
  void bookingId;
  void reason;
  void actor;
  throw new Error('Admin API not connected');
}

/* ---------- Audit log ---------- */

// In-memory audit trail for this session. Read-only for ordinary admins;
// sensitive-data reveals and status changes append here. Once the API
// exists, fetchAuditLog reads from it and recordAuditEvent posts to it.
const auditLog = [];

/**
 * Append an administrator action to the audit trail.
 * @param {string} actor   - admin email performing the action
 * @param {string} action  - e.g. 'REVEAL', 'REVEAL_DENIED', 'CUSTOMER_SUSPENDED'
 * @param {string} detail  - what was accessed, without the sensitive value
 */
export function recordAuditEvent(actor, action, detail) {
  auditLog.unshift({
    id: `AUD-${Date.now()}-${auditLog.length}`,
    at: new Date().toISOString(),
    actor,
    action,
    detail,
  });
}

/** Read-only copy of the audit trail, newest first. */
export async function fetchAuditLog() {
  // TODO(Member 1): GET /admin/audit-logs (JWT required, ADMIN)
  return auditLog.map((e) => ({ ...e }));
}

/* ---------- Concealment helpers ---------- */

/** '+233240001111' -> '+233 •• ••• 1111' */
export function maskPhone(phone) {
  const tail = phone.slice(-4);
  return `${phone.slice(0, 8)}••• ${tail}`;
}

/** 'Takoradi — Anaji' -> 'Takoradi •••' */
export function maskLocation(location) {
  const town = location.split(/[—-]/)[0].trim();
  return `${town} •••`;
}

/* ---------- Categories & services ---------- */

import { categories as catalogCategories } from '../data/categories.js';

/**
 * Service category directory — reads the REAL catalog shared with the
 * customer-facing app (data/categories.js, which becomes GET /api/v1/categories).
 * @param {string} [query] - case-insensitive filter on name/slug
 */
export async function fetchCategories(query = '') {
  // TODO(Member 1): GET /admin/categories (JWT required)
  const q = query.trim().toLowerCase();
  const rows = catalogCategories.filter(
    (c) => !q || c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q),
  );
  return rows.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    examples: [...c.examples],
  }));
}

/**
 * Create a category. Name, slug and display order required.
 * @param {{ name: string, slug: string, description: string, displayOrder: number }} input
 */
export async function createCategory(input) {
  // TODO(Member 1): POST /admin/categories (JWT required, ADMIN)
  void input;
  throw new Error('Admin API not connected');
}

/**
 * Update an existing category.
 * @param {string|number} categoryId
 * @param {{ name?: string, description?: string, displayOrder?: number }} patch
 */
export async function updateCategory(categoryId, patch) {
  // TODO(Member 1): PATCH /admin/categories/:id (JWT required, ADMIN)
  void categoryId;
  void patch;
  throw new Error('Admin API not connected');
}

/**
 * Archive a category — hides it from new bookings without deleting history.
 * @param {string|number} categoryId
 */
export async function archiveCategory(categoryId) {
  // TODO(Member 1): POST /admin/categories/:id/archive (JWT required, ADMIN)
  void categoryId;
  throw new Error('Admin API not connected');
}

/* ---------- Transactions ---------- */

// Money states stay distinct per spec: collected (held in escrow), released
// to provider, commission owed, and refunded. Refunds are an authorized,
// audited action — never a casual edit.
export const TRANSACTION_STATUSES = ['ALL', 'HELD', 'RELEASED', 'COMMISSION', 'REFUNDED', 'FAILED'];

/**
 * Transaction directory with optional status filter.
 * @param {'ALL'|'HELD'|'RELEASED'|'COMMISSION'|'REFUNDED'|'FAILED'} [status]
 */
export async function fetchTransactions(status = 'ALL') {
  // TODO(Member 1): GET /admin/transactions?status=HELD (JWT required)
  void status;
  return [];
}

/**
 * Issue an authorized refund against a transaction. Requires a reason;
 * recorded in the audit trail. Spec: refunds are deliberate admin actions
 * with justification, not silent corrections.
 * @param {string} transactionId
 * @param {string} reason
 * @param {string} actor - admin email performing the action
 */
export async function refundTransaction(transactionId, reason, actor = 'unknown') {
  // TODO(Member 1): POST /admin/transactions/:id/refund (JWT required)
  void transactionId;
  void reason;
  void actor;
  throw new Error('Admin API not connected');
}

/* ---------- Disputes ---------- */

export const DISPUTE_STATUSES = ['ALL', 'OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED'];

/**
 * Dispute directory with optional status filter.
 * @param {'ALL'|'OPEN'|'UNDER_REVIEW'|'RESOLVED'|'DISMISSED'} [status]
 */
export async function fetchDisputes(status = 'ALL') {
  // TODO(Member 1): GET /admin/disputes?status=OPEN (JWT required)
  void status;
  return [];
}

/**
 * Record a dispute resolution decision. Requires an outcome and a note —
 * the note is the audit record of WHY, per spec (every financial or
 * enforcement decision carries justification).
 * @param {string} disputeId
 * @param {'RESOLVED'|'DISMISSED'} outcome
 * @param {string} note - required decision rationale
 * @param {string} actor - admin email performing the action
 */
export async function decideDispute(disputeId, outcome, note, actor = 'unknown') {
  // TODO(Member 1): POST /admin/disputes/:id/decide (JWT required)
  void disputeId;
  void outcome;
  void note;
  void actor;
  throw new Error('Admin API not connected');
}

/**
 * Move a dispute back into active review.
 * @param {string} disputeId
 * @param {string} actor
 */
export async function reopenDispute(disputeId, actor = 'unknown') {
  // TODO(Member 1): POST /admin/disputes/:id/reopen (JWT required)
  void disputeId;
  void actor;
  throw new Error('Admin API not connected');
}

/* ---------- Reviews & ratings ---------- */

export const REVIEW_STATUSES = ['ALL', 'PUBLISHED', 'FLAGGED', 'HIDDEN'];

/**
 * Review moderation queue with optional status filter.
 * @param {'ALL'|'PUBLISHED'|'FLAGGED'|'HIDDEN'} [status]
 */
export async function fetchReviews(status = 'ALL') {
  // TODO(Member 1): GET /admin/reviews?status=FLAGGED (JWT required)
  void status;
  return [];
}

/**
 * Hide or restore a review. Hiding requires a reason (spec: moderation
 * actions are justified and audited); restoring clears it.
 * @param {string} reviewId
 * @param {'HIDDEN'|'PUBLISHED'} nextStatus
 * @param {string} [reason] - required when hiding
 * @param {string} actor    - admin email performing the action
 */
export async function setReviewStatus(reviewId, nextStatus, reason = '', actor = 'unknown') {
  // TODO(Member 1): PATCH /admin/reviews/:id/status (JWT required)
  void reviewId;
  void nextStatus;
  void reason;
  void actor;
  throw new Error('Admin API not connected');
}

/* ---------- Administrator profile ---------- */

/**
 * Change the signed-in administrator's password. Requires the current
 * password; once connected the backend also invalidates other sessions.
 * @param {string} currentPassword
 * @param {string} newPassword
 */
export async function changePassword(currentPassword, newPassword) {
  // TODO(Member 1): POST /admin/profile/change-password (JWT required)
  void currentPassword;
  void newPassword;
  throw new Error('Admin API not connected');
}
