# Reviews API contract (`/api/v1`)

Implements the Phase 1 reviews slice (backend). Base URL: `/api/v1`.
Errors use the adapter shape `{code, detail, title, errors[{field,message}]}`.
One review per booking (immutable); provider counters are recomputed from
VISIBLE reviews on every create/moderation change.

## Endpoints

### Submit a review
`POST /bookings/{bookingId}/reviews` — role `CUSTOMER`, must be the booking's customer.

Request: `{ "rating": 1..5, "reviewText": "…" }` (text optional, ≤2000 chars)

- `201` → review view (see shape below)
- `403 FORBIDDEN` — not your booking
- `422 VALIDATION_ERROR` — rating missing/out of range, or booking not COMPLETED (`field: booking`)
- `409 ALREADY_REVIEWED` — booking already has a review
- `404 NOT_FOUND` — booking (or its provider profile) not found

### Fetch my review for a booking
`GET /bookings/{bookingId}/review` — booking customer or provider.
`200` review view · `403` non-participant · `404` no review / no booking.

### List provider reviews (public)
`GET /providers/{providerUserId}/reviews?page=0&pageSize=20` (pageSize clamped 1–50)
→ `{ items: [reviewView…], total, page, pageSize }` — VISIBLE only, newest first.
`404` if no provider profile exists for that user id.

### Rating summary (public)
`GET /providers/{providerUserId}/rating-summary`
→ `{ "averageRating": 4.50 | null, "totalReviews": 2 }`
(`averageRating` is null when there are no visible reviews.)

### Provider response
`POST /providers/{providerUserId}/reviews/{reviewId}/response` — role `PROVIDER`, owner only.
Request: `{ "responseText": "…" }` (≤2000). Creates or replaces the single response.
`200` → `{ id, reviewId, responseText, createdAt }` · `403` not your review · `404` review not found.

### Admin moderation
`PATCH /admin/reviews/{reviewId}/visibility` — roles `ADMIN`, `SUPER_ADMIN`.
Request: `{ "visibility": "VISIBLE | HIDDEN | UNDER_REVIEW" }` → `200` review view.
Aggregates recompute on hide/unhide. `422` unknown visibility · `404` review not found.

## Review view shape

```json
{
  "id": 1,
  "bookingId": 5,
  "rating": 5,
  "reviewText": "Great work",
  "comment": "Great work",
  "visibility": "VISIBLE",
  "authorName": "Ama Serwaa",
  "locality": "Takoradi",
  "createdAt": "2026-12-20T10:00:00",
  "response": { "responseText": "Thank you!", "createdAt": "…" }
}
```

`comment` mirrors `reviewText` for compatibility with the existing demo UI
shape; `response` is present only when the provider has replied.
IDs in URLs are **user ids** (availability convention); storage uses
`provider_profiles.id` per the schema FK (V10).
