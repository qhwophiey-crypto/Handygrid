# Service discovery API needs

The public service directory needs a backend contract for categories, searchable
service listings, and listing details. The frontend client and MSW fixtures use
the routes below until the production API is available.

## Required endpoints

### `GET /api/v1/categories`

Returns an array of public categories. Each item needs an `id`, `slug`, `name`,
`description`, `examples`, `shortName`, `icon`, `image`, and `imageAlt` so the
directory and category filters can be rendered without client-owned catalog
records.

### `GET /api/v1/search/services`

Returns a paginated, filtered list of published services. Supported query
parameters:

| Parameter | Meaning |
| --- | --- |
| `q` | Search across service title, summary, provider name, and category terms |
| `location` | City, locality, or area |
| `category` | Category slug |
| `type` | Provider type (`INDIVIDUAL` or `BUSINESS`) |
| `pricing` | Pricing type (`FIXED`, `STARTING_FROM`, `HOURLY`, `PRICE_RANGE`, or `QUOTE_REQUIRED`) |
| `booking` | Booking mode (`INSTANT` or `REQUEST`) |
| `sort` | `recommended`, `rating`, `price-asc`, or `price-desc` |
| `page` | One-based page number; defaults to `1` |
| `pageSize` | Number of results; defaults to `12` and should be capped by the API |

Expected response:

```json
{
  "items": [
    {
      "id": "service-id",
      "slug": "event-photography-coverage",
      "categorySlug": "photography-videography",
      "title": "Event photography coverage",
      "providerName": "Provider name",
      "providerType": "BUSINESS",
      "location": "Takoradi",
      "area": "Anaji",
      "summary": "Service summary",
      "pricing": { "type": "STARTING_FROM", "amount": 1500 },
      "bookingType": "REQUEST",
      "rating": 4.9,
      "reviewCount": 41,
      "rank": 1
    }
  ],
  "total": 1,
  "page": 1,
  "pageSize": 12
}
```

The API should apply publication and provider-approval rules before returning
results, use stable ordering when scores tie, and return a consistent validation
error for unsupported filter values. Search text matching and sorting should be
server-side so paging applies to the complete result set.

### `GET /api/v1/services/{slug}`

Returns one published listing using the same listing shape as search, with the
detail fields required by the service page (full description, inclusions, and
provider information). Return `404` when the slug does not identify a public
listing.

## Open contract decisions

- Confirm whether the public directory is backed by `/search/services` or a
  category-scoped `/services` endpoint before Swagger is finalized.
- Define the canonical category identifier and whether legacy display category
  names are supported as search values.
- Specify rating and price behavior for listings without reviews or with
  quote-only pricing.
- Confirm maximum page size, pagination metadata, and the standard error
  envelope for invalid queries.
- Define which provider verification and availability fields are public and
  stable enough for listing cards.

The mock handlers use bundled sample listings and categories only for local
development and tests. They are illustrative content, not production catalog
data or an authorization boundary.
