# HandyGrid Database Design

> **Owner:** Member 10 / Member 11 (Database & Flyway Migrations)  
> **Status:** Placeholder — baseline SQL available in `docs/HandyGrid_Database_Schema_MySQL8.sql`.

## Migration Plan (`backend/src/main/resources/db/migration/`)

- `V1__init_identity_and_roles.sql` — Identity, roles, permissions, sessions, password resets
- `V2__init_geography_and_providers.sql` — Regions, cities, provider profiles, documents, verifications, portfolio, hours
- `V3__init_categories_and_services.sql` — Categories, services, images, pricing, service areas, availability
- `V4__init_bookings.sql` — Bookings, status history, booking requests, items
- `V5__init_messaging_and_calls.sql` — Conversations, participants, messages, attachments, calls, events
- `V6__init_tracking.sql` — Location sessions, location updates, booking progress events
- `V7__init_payments_wallet_and_commissions.sql` — Payments, transactions, commissions, wallets, holds, withdrawals, refunds, disputes, payouts
- `V8__init_reviews_notifications_and_admin.sql` — Reviews, responses, reports, notifications, platform settings, admin actions, audit logs

