# Bookings API contract (`/api/v1`)

This adapter exposes the existing `BookingService` operations to the main
frontend under `/api/v1/bookings`.

Responses are raw DTOs without the legacy `ApiResponse` envelope. Errors use
the adapter shape:

```json
{
  "code": "VALIDATION_ERROR",
  "detail": "Human-readable message",
  "title": "Human-readable message",
  "errors": [
    { "field": "serviceAddress", "message": "serviceAddress is required" }
  ]
}
```

All endpoints require a Bearer JWT. Participant and state checks are also
enforced by `BookingService`.

## Endpoints

| Method | Path | Access |
|---|---|---|
| POST | `/api/v1/bookings` | `CUSTOMER` |
| GET | `/api/v1/bookings/me` | Authenticated user |
| GET | `/api/v1/bookings/{id}` | Booking participant |
| GET | `/api/v1/bookings/{id}/history` | Booking participant |
| POST | `/api/v1/bookings/{id}/accept` | `PROVIDER` |
| POST | `/api/v1/bookings/{id}/reject` | `PROVIDER` |
| POST | `/api/v1/bookings/{id}/cancel` | Booking participant |
| POST | `/api/v1/bookings/{id}/start` | `PROVIDER` |
| POST | `/api/v1/bookings/{id}/complete` | `PROVIDER` |
| POST | `/api/v1/bookings/{id}/confirm-completion` | `CUSTOMER` |

## Create a booking

`POST /api/v1/bookings`

Request:

```json
{
  "serviceId": 12,
  "pricingOptionId": 4,
  "bookingType": "REQUEST",
  "scheduledStart": "2026-12-23T10:00:00",
  "scheduledEnd": "2026-12-23T11:30:00",
  "serviceAddress": "12 Beach Road, Takoradi",
  "serviceArea": "Windy Ridge",
  "serviceCity": "Takoradi",
  "serviceLatitude": 4.8977,
  "serviceLongitude": -1.7460,
  "customerNotes": "Gate code 4321",
  "requestMessage": "Please bring your own supplies"
}
```

| Field | Required | Notes |
|---|---:|---|
| `serviceId` | Yes | Published service listing ID |
| `pricingOptionId` | No | Must belong to the service and be active |
| `bookingType` | Yes | `INSTANT` or `REQUEST` |
| `scheduledStart` | Yes | ISO local date-time; must be in the future |
| `scheduledEnd` | No | Derived server-side when omitted |
| `serviceAddress` | Yes | Maximum 2,000 characters |
| `serviceArea` | No | Maximum 120 characters |
| `serviceCity` | No | Maximum 120 characters |
| `serviceLatitude` | No | Service-location latitude |
| `serviceLongitude` | No | Service-location longitude |
| `customerNotes` | No | Maximum 2,000 characters |
| `requestMessage` | No | Used for `REQUEST` bookings; maximum 2,000 characters |

The client never supplies an amount. The server calculates
`quotedAmount` from the selected pricing option or the service base price
and snapshots it on the booking.

`INSTANT` bookings may be confirmed immediately when availability permits.
`REQUEST` bookings begin as `PENDING` until the provider responds.

Successful creation returns `201 Created` with a `BookingResponse`.

## Read bookings

### Current user's bookings

`GET /api/v1/bookings/me`

The service resolves the caller as follows:

1. If the caller has a provider profile, return that provider's bookings.
2. Otherwise, return bookings where the caller is the customer.

Bookings are returned newest first. Stale provider-pending requests are
expired before provider bookings are returned.

### Booking detail

`GET /api/v1/bookings/{id}`

Returns the booking when the caller is a participant. The service enforces
participant access.

### Booking history

`GET /api/v1/bookings/{id}/history`

Returns status-history entries in ascending creation order for a booking
participant.

## Booking transitions

### Accept

`POST /api/v1/bookings/{id}/accept`

- Role: `PROVIDER`
- No request body

### Reject

`POST /api/v1/bookings/{id}/reject`

- Role: `PROVIDER`
- Body: `{ "reason": "Supplier unavailable that day" }`
- `reason` is required and may not exceed 255 characters.

### Cancel

`POST /api/v1/bookings/{id}/cancel`

- Access: booking participant, subject to service state rules
- Body: `{ "reason": "Customer travelling" }`
- `reason` is required and may not exceed 255 characters.

### Start

`POST /api/v1/bookings/{id}/start`

- Role: `PROVIDER`
- No request body

### Complete

`POST /api/v1/bookings/{id}/complete`

- Role: `PROVIDER`
- No request body

### Confirm completion

`POST /api/v1/bookings/{id}/confirm-completion`

- Role: `CUSTOMER`
- No request body

Successful transitions return the updated `BookingResponse` with `200 OK`.

## BookingResponse shape

Important fields include:

```json
{
  "id": 42,
  "publicId": "BK-42",
  "bookingReference": "HG-TKD-123456",
  "customerId": 11,
  "customerName": "Ama Serwaa",
  "providerId": 7,
  "providerDisplayName": "Kwabena Repairs",
  "serviceId": 12,
  "serviceTitle": "Deep Home Cleaning",
  "pricingOptionId": 4,
  "pricingOptionName": "Standard 60 minutes",
  "bookingType": "INSTANT",
  "status": "CONFIRMED",
  "scheduledStart": "2026-12-23T10:00:00",
  "scheduledEnd": "2026-12-23T11:00:00",
  "serviceAddressSnapshot": "12 Beach Road, Takoradi",
  "serviceArea": "Windy Ridge",
  "serviceCity": "Takoradi",
  "quotedAmount": 120.00,
  "finalAmount": null,
  "currency": "GHS",
  "cancellationReason": null,
  "acceptedAt": null,
  "startedAt": null,
  "completedAt": null,
  "customerConfirmedAt": null,
  "cancelledAt": null,
  "createdAt": "2026-12-22T10:00:00",
  "updatedAt": "2026-12-22T10:00:00",
  "request": null
}
```

Notes:

- `providerId` is the **provider-profile ID**, not the provider user's ID.
- Public provider-review endpoints use provider **user IDs**. Do not
  conflate the two identifiers in frontend code.
- Phone numbers are deliberately not exposed in booking responses.
- Monetary values are numeric JSON values; `120.00` may serialize as
  `120.0`.

Booking statuses are:

```text
PENDING
CONFIRMED
REJECTED
CANCELLED
IN_PROGRESS
COMPLETED
DISPUTED
EXPIRED
```

## Errors

Common outcomes include:

| Status | Meaning |
|---:|---|
| `400` | Unreadable or malformed request |
| `401` | Missing or invalid authentication |
| `403` | Wrong role or caller is not allowed to perform the operation |
| `404` | Booking or referenced resource was not found |
| `409` | Booking state conflicts with the requested transition |
| `422` | Validation failed, including invalid request fields |

## Tests

- Legacy business behaviour: `BookingIntegrationTest`
- Adapter contract and security: `ApiV1BookingsControllerIT`
