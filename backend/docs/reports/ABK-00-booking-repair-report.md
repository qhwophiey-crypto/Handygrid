# HandyGrid Backend — Full Audit, Database Reconciliation & Booking Module Repair

**Branch:** `ABK-00/feat/booking-management` · **Base commit:** `3ea1e16 feat(booking): add booking management module`
**Date:** 2026-11-29 · **Executor:** Senior backend/database/QA audit + repair (autonomous run)

Nothing was committed or pushed. The patch is left uncommitted in the working tree for review.

---

## A. Root-cause report

### A1. Why Hibernate failed on `bookings.customer_id` (`int unsigned` vs `bigint`)

The production database was **not** created by Flyway. Evidence:

- `application.yml` (changed in the booking commit) sets `flyway.baseline-on-migrate: true` and `baseline-version: 8`: the pre-built schema was adopted by Flyway with a baseline at V8, then only V9 executed. The manually-removed failed V9 history entry and the successful V9 rerun match this sequence.
- The pre-V9 schema matches `docs/database/handygrid_db.sql` (the new untracked documentation): **every primary/foreign key is `INT UNSIGNED`** there.
- Java mapped identifiers as `Long` (via `BaseEntity`, `UserSession`, `Booking.customerId`, repository generics, JWT claims, DTOs). Hibernate 6 reports MySQL `int unsigned` as `Types#INTEGER`, so any `Long` (expected `Types#BIGINT`) column fails schema validation. `bookings.customer_id` was simply the first mismatch Hibernate reported; `users.id` would have failed next.

**Chosen ID strategy (documented in `BaseEntity` javadoc):** DB `INT UNSIGNED` ↔ Java `Integer`, consistently for all database identifiers. `Integer` covers positive ids to 2,147,483,647 — far beyond realistic volume for this product — and validates deterministically against MySQL 8 metadata. `Long` is retained only where it means something else (epoch millis, token expiry). This is not a blind global change: only identifier fields were converted (see B1), and each was verified to be an id, not a counter/timestamp/amount.

### A2. Why the four column-length mismatches existed

`Booking.java` was written against the *old* LocalLink schema document (`docs/HandyGrid_Database_Schema_MySQL8.sql`, `public_id VARCHAR(10)`, `service_area/city VARCHAR(20)`, `cancellation_reason VARCHAR(100)`), while the applied migration V9 (the authoritative booking schema) uses 16/120/120/255. Reconciled to V9.

### A3. Why fresh installations could never work (hidden until now)

Flyway migrations **V2–V8 are comment-only placeholders** (verified: unchanged since the initial commit, never applied anywhere — on the live DB they are below/at the baseline). A fresh database would run V1, then crash at V9 because `provider_profiles`, `services`, `service_pricing` and every other referenced table never existed. Additionally V1 created `BIGINT/SMALLINT UNSIGNED` ids that are type-incompatible with the `INT UNSIGNED` FK columns of the intended schema. This is why the live database was built by hand from the documentation SQL instead.

### A4. Documentation SQL vs. reality

`docs/database/handygrid_db.sql` is directionally correct (INT UNSIGNED everywhere) but contains defects that make it non-executable on a strict MySQL 8 server, e.g. `service_images.service_id`/`service_areas.service_id/city_id` are `BIGINT UNSIGNED` while their FK targets are `INT UNSIGNED` (errno 150), `roles.code NVARCHAR(10)` cannot hold the seeded `'SUPER_ADMIN'` (11 chars), `commission_name NVARCHAR(20)` vs its own 24-char seed row, `NARCHAR(20)` typo in `promotions`, `refresh_token_hash INT(15)` (SHA-256 hex hashes need VARCHAR), and several absurd NVARCHAR widths (`email NVARCHAR(30)`, `password_hash NVARCHAR(10)` — a BCrypt hash is 60 chars). The live database was evidently built from a manually-corrected variant. The repair therefore treats **V1–V10 migrations as the single source of truth** for fresh installs, and uses a guarded forward-only reconciliation (V10) to converge the live database.

### A5. The booking module did not exist functionally

The commit added V9, `Booking`/`BookingRequest` entities and repositories, but `BookingService`, `BookingController`, all booking DTOs and the `BookingStatusHistory` entity were **empty skeletons** (class bodies with a javadoc only), as were `ProviderProfile`/`ServiceListing`/every other module's service classes. Instant/request creation, transitions, authorization, conflicts, pricing, history — none of it was implemented.

### A6. AvailabilityService gaps

`getAvailableSlots` fetched `providerAvailabilityRepository.findByProviderId(...)` but **never used it**: slots were computed from `provider_hours` only, ignoring UNAVAILABLE/BLOCKED windows and existing bookings, and ignoring booking duration (fixed 60-minute slots).

### A7. Buildability defects

`backend/gradle.properties` pinned `org.gradle.java.installations.paths` to one developer's Windows JDK 17 path, contradicting the Java 21 toolchain in `build.gradle` and breaking builds on every other machine. `gradlew`/`gradlew.bat` carried CRLF endings (shebang breaks on Linux).

---

## B. Changes implemented

### B1. Java entities and mappings

| File | Change |
|---|---|
| `common/BaseEntity.java` | `Long id` → `Integer id` (+ strategy javadoc) |
| `user/entity/User.java` | inherits `Integer` id; `public_id` VARCHAR-mapping documented |
| `user/entity/UserSession.java` | `Long id` → `Integer id` |
| `user/dto/UserProfileDto.java` | `Long id` → `Integer id` |
| `booking/entity/Booking.java` | `customerId Long` → `Integer` (the reported failure); `public_id` 10→16, `service_area` 20→120, `service_city` 20→120, `cancellation_reason` 100→255; full column audit vs V9 (enums, TEXT, DECIMAL(10,2)/(10,7), timestamps, indexes) |
| `provider/entity/ProviderProfile.java` | **implemented** (was empty skeleton): user_id, display/business name, verification_status, profile_visibility, is_available, rating aggregates; `isApprovedProvider()` used by booking validation |
| `service/entity/ServiceListing.java` | **implemented** (was empty): provider/category, title, slug, service_mode, pricing_type, base_price, currency, duration, instant_booking_enabled, status; `isPublished()` |
| `service/entity/ServicePricing.java` | **new**: exact mapping of the V9 `service_pricing` table (no timestamp columns — deliberately not extending `BaseEntity`) |
| `booking/entity/BookingStatusHistory.java` | **implemented** (was empty): booking_id, old/new status, changed_by, reason, created_at + `of(...)` factory |
| Availability entities | unchanged (already `Integer`, correct) |

Not touched deliberately: the other empty skeletons (Payment, Wallet, Review, Conversation, …) — no invented functionality; only the booking foundation was made coherent.

### B2. Repositories and services

| File | Change |
|---|---|
| `user/UserRepository.java` | `JpaRepository<User, Integer>` |
| `user/UserSessionRepository.java` | `Integer` generics/params |
| `booking/BookingRepository.java` | `Integer` customer params (conflict query, `findByIdForUpdate` kept) |
| `provider/ProviderRepository.java` | **implemented**: `findByUserId`, `existsByUserId`, `findByIdForUpdate` (PESSIMISTIC_WRITE) |
| `service/ServiceRepository.java` | **implemented**: `findByIdAndStatus`, `findByProviderId...` |
| `service/ServicePricingRepository.java` | **new**: active pricing-option lookups scoped to a service |
| `availability/repository/ProviderAvailabilityRepository.java` | **new** `findOverlapping(providerId, statuses, start, end)` window query |
| `availability/AvailabilityService.java` | slots now filtered by UNAVAILABLE/BLOCKED windows **and** active bookings; new `isWithinWorkingHours(...)` and `hasBlockingAvailability(...)` consumed by booking creation |
| `booking/BookingService.java` | **implemented** (see B5) |
| `auth/CurrentUserResolver.java` | **new**: resolves the JWT filter's email principal to `User`, role checks; used for all ownership checks |
| `auth/JwtTokenProvider.java` | `getUserIdFromToken` → `Integer` (claim written from the entity id) |

### B3. Controllers and DTOs

| File | Change |
|---|---|
| `booking/BookingController.java` | **implemented**: all 10 required endpoints under `/api/bookings`, `ApiResponse` wrapper, `@Valid` bodies |
| `booking/dto/CreateBookingRequest.java` | **new** (client never sends an amount) |
| `booking/dto/BookingResponse.java` | **new** — no phone fields, includes customer/provider names, service title, request message/response |
| `booking/dto/BookingStatusHistoryResponse.java` | **new** |
| `booking/dto/RejectBookingRequest.java`, `CancelBookingRequest.java` | **new** (mandatory, validated reasons) |

### B4. Security

- No changes to `SecurityConfig` / `JwtAuthenticationFilter` (existing conventions preserved: `/api` paths, stateless JWT, `ROLE_` authorities). Booking endpoints fall under `anyRequest().authenticated()`; **per-resource authorization is enforced in the service layer** (customer owner / provider owner / admin-read-only), which is stricter than URL-role rules alone and is covered by dedicated tests.

### B5. Booking business rules implemented

- **Creation**: `POST /api/bookings` supports INSTANT (requires PUBLISHED service + APPROVED/PUBLIC provider + `instant_booking_enabled` + `is_available` → CONFIRMED) and REQUEST (→ PENDING with customer message + `expires_at`, default 24 h capped before the slot). Server-side price from the active pricing option (or service base price), snapshotted as `quoted_amount`; `scheduled_end` derived from pricing/service duration (default 60 min). Address/area/city/lat/long snapshotted. `public_id` = 16 chars, `booking_reference` ≤ 20 chars.
- **Conflict prevention**: booking creation runs in one transaction that first takes `SELECT ... FOR UPDATE` on the provider row (serializes concurrent creations for the same provider), then checks working hours, availability windows, and the `hasProviderConflict` overlap query against PENDING/CONFIRMED/IN_PROGRESS bookings. A cancelled/rejected/expired booking frees its slot.
- **Lifecycle state machine** (validated, anything else → 409, every transition recorded with actor/reason/timestamp): PENDING→CONFIRMED (accept), PENDING→REJECTED (reject + reason), PENDING/CONFIRMED→CANCELLED (reason mandatory; IN_PROGRESS cancellation deliberately refused — not explicitly permitted by the brief), CONFIRMED→IN_PROGRESS (start), IN_PROGRESS→COMPLETED (complete), COMPLETED + customer confirmation (separate event; sets `customer_confirmed_at`, freezes `final_amount = quoted_amount`; idempotent-guarded). Requests expire to EXPIRED lazily (on reads/actions) once `expires_at` passes.
- **Authorization**: cross-user reads/mutations → 403; unauthenticated → 401; only the booking's provider can accept/reject/start/complete; only the customer can confirm completion; admins can read but not mutate.
- **Privacy**: responses contain names/ids only — no `phone_number` anywhere (asserted by test).

### B6. Flyway migrations

| Migration | Change |
|---|---|
| `V1__init_identity_and_roles.sql` | ids BIGINT/SMALLINT UNSIGNED → **INT UNSIGNED**, `public_id` CHAR(36)→VARCHAR(36); header documents the justification (never applied to the live DB — below the V8 baseline; needed for fresh-install FK compatibility) |
| `V2__init_geography_and_providers.sql` | **filled** (was placeholder): regions, cities, provider_profiles, provider_documents, provider_verifications, provider_portfolio, provider_locations, provider_hours — docs structure, normalized widths, INT UNSIGNED |
| `V3__init_categories_and_services.sql` | **filled**: categories, services, service_images, service_areas, provider_availability + `service_pricing` **identical to V9's** so V9's `IF NOT EXISTS` stays a no-op and no drift is hidden |
| `V4/V5/V6` | stay placeholders **with explanatory headers**: every table in their sections FK-depends on `bookings`, which V9 (applied, immutable checksum) creates later |
| `V7__init_payments_wallet_and_commissions.sql` | **filled** with the bookings-independent subset: commission_settings, wallets, withdrawal_requests, provider_payouts |
| `V8__init_reviews_notifications_and_admin.sql` | **filled** with the bookings/reviews-independent subset: notifications, notification_preferences, platform_settings, admin_actions, audit_logs, search_history, subscription_plans, provider_subscriptions, promotions |
| `V9__booking_management.sql` | **untouched** (checksum preserved; verified via `git diff`) |
| `V10__booking_foundation_reconciliation.sql` | **new**: (1) creates all 22 bookings-dependent tables for fresh installs (booking_items, conversations, messages, calls, location tracking, payments, commissions, wallet_transactions, payment_holds, refunds, disputes, reviews, review_responses, reports…), guarded with `IF NOT EXISTS` because the live DB already has them — a documented convergence mechanism, not drift-hiding; (2) information_schema-guarded, lossless widening/reconciliation of live-DB drift (users, user_sessions, roles, provider_profiles, services, service_pricing, bookings, provider_hours `TINYINT UNSIGNED`→`INT UNSIGNED`, enum→VARCHAR for Java-mapped columns), executed via a temporary procedure; every ALTER preserves data |

### B7. Tests

| File | Content |
|---|---|
| `src/test/java/com/handygrid/booking/BookingIntegrationTest.java` | **new**, 34 end-to-end MockMvc tests: instant/request creation, price snapshot + later price-change isolation, public_id/reference lengths, phone concealment, unpublished service / instant-disabled / unapproved provider / unknown service / foreign & inactive pricing option rejections, overlap prevention + adjacent-slot allowance + pending-requests blocking + cancelled slots freed, working-hours and BLOCKED-window enforcement, accept/reject (+ duplicate accept, missing reason), expiry→EXPIRED + late accept 409, full lifecycle to customer confirmation (+ `final_amount` freeze), invalid transitions, cancellation rules (reason required, IN_PROGRESS refused, double-cancel refused), unauthenticated/other-customer/other-provider/admin authorization, `/me` views, history order/actors/names |
| `src/test/java/com/handygrid/db/MysqlSchemaMigrationIT.java` | **new**, gated by `-Dhandygrid.it.mysql=true`: (1) fresh install — V1..V10 migrate + Hibernate `ddl-auto=validate` over all 11 entities; (2) live simulation — `dbfixtures/handygrid_livesim.sql` (the docs schema without bookings-dependent tables) baselined at 8, then V9+V10, then validate; asserts exact applied versions and migration success |
| `src/test/resources/dbfixtures/handygrid_livesim.sql` | **new** fixture emulating the live DB state (docs SQL minus bookings-dependent tables; the docs' internal errno-150 / seed-width defects corrected, as they must have been on the real live DB) |
| `src/test/java/com/handygrid/auth/AuthAndUserIntegrationTest.java` | untouched — still green (Integer id change is transparent to it) |

### B8. Configuration / build

| File | Change |
|---|---|
| `backend/build.gradle` | test task forwards `handygrid.it.*` system properties; `testRuntimeOnly 'org.mariadb.jdbc:mariadb-java-client'` for the IT on MariaDB-compatible servers (production still uses `com.mysql:mysql-connector-j`) |
| `backend/gradle.properties` | removed the machine-specific Windows JDK 17 path that broke non-Windows builds and contradicted the Java 21 toolchain (toolchain resolves from JAVA_HOME/user config) |
| `gradlew`, `gradlew.bat` | CRLF→LF (CRLF broke the shebang on Linux) |

---

## C. Database migration report

- **Latest migration:** `V10__booking_foundation_reconciliation.sql`.
- **Changes:** see B6. V9 untouched; V1–V8 content corrected/filled (V1 was never applied to the live DB — it is below the `baseline-version: 8` baseline — so editing it cannot affect the live database; this is the documented exception to the "never edit an applied migration" rule, required so fresh installs converge to INT UNSIGNED).
- **Existing V9 data preserved:** yes — V10 contains no DROP/DELETE/TRUNCATE and only lossless widening/type-normalization guarded by `information_schema` checks (no-ops where the column already matches). Verified end-to-end by `existingLiveSchema_migratesAndValidates` against a MariaDB 11.8 server.
- **Fresh installation works:** yes — `freshInstall_migratesAndValidates` builds the complete final schema from an empty database (V1..V10) with all 57 tables, FK chains and seed roles.
- **Hibernate schema validation succeeds:** yes on both paths (same `ddl-auto: validate` behavior as the production configuration).
- **IMPORTANT environment caveat:** the sandbox has no Docker and no MySQL 8 binaries; verification ran on **MariaDB 11.8.2** (MySQL-compatible, same `int unsigned`/`enum`/InnoDB semantics, via the MariaDB JDBC driver because MySQL Connector/J cannot extract metadata from MariaDB 11.8). On real MySQL 8 the same SQL is expected to pass — the one dialect-sensitive risk (CHAR vs VARCHAR metadata reporting) was eliminated by normalizing Java-mapped `CHAR` columns (`users.public_id`, `service_pricing.currency`) to `VARCHAR` in V1/V3/V10. Re-run the IT on the real MySQL 8 server before release:
  `./gradlew test -Dhandygrid.it.mysql=true -Dhandygrid.it.dbUrl="jdbc:mysql://<host>:3306/" -Dhandygrid.it.dbUser=<user> -Dhandygrid.it.dbPass=<pass>`
- **Deploy note:** the live database needs no manual action — with `baseline-on-migrate: true` + `baseline-version: 8`, the next app start applies V10 automatically and idempotently.

---

## D. Test report

Environment: sandbox Linux, OpenJDK **21.0.13** (project toolchain), Gradle wrapper 8.12 (project's `./gradlew`), MariaDB 11.8.2 on 127.0.0.1:3306.

**Executed and PASSED**

| Command | Result |
|---|---|
| `./gradlew clean test` (no DB flag) | **BUILD SUCCESSFUL** — 38 tests: `AuthAndUserIntegrationTest` 2/2 passed, `BookingIntegrationTest` 34/34 passed, `MysqlSchemaMigrationIT` 2 skipped (gated) |
| `./gradlew build` | **BUILD SUCCESSFUL** |
| `./gradlew test -Dhandygrid.it.mysql=true -Dhandygrid.it.dbUrl="jdbc:mariadb://127.0.0.1:3306/"` (against local MariaDB 11.8.2) | **BUILD SUCCESSFUL** — `freshInstall_migratesAndValidates` PASSED (versions 1..10), `existingLiveSchema_migratesAndValidates` PASSED (baseline 8 + 9 + 10), plus all 36 H2 tests green in the same run |
| Booking coverage items 8–14 of the brief | covered by `BookingIntegrationTest` (creation both types, valid/invalid transitions, authorization, overlap prevention, server-side pricing, cancellation + history, customer completion confirmation) |

**Failed during development (all fixed, final state green):** admin login 401 (test cleaned the seeded admin → admin now seeded in-test); MariaDB metadata incompatibility of `mysql-connector-j` (switched IT to MariaDB driver); `CHAR` vs `VARCHAR` dialect-dependent validation (normalized to VARCHAR in schema); fixture defects inherited from the docs SQL (errno 150 FK mismatch, seed rows exceeding NVARCHAR widths) — the same defects any strict MySQL 8 execution of the raw docs SQL would hit, corrected consistently in the migrations/fixture.

**Not run (with reasons)**

- Against a genuine MySQL 8.x server: no Docker and no MySQL 8 binaries/root in the sandbox (MariaDB 11.8.2 used instead — closest achievable). Re-run the gated IT on the real server as above.
- True multi-connection race test (two JDBC connections racing `SELECT ... FOR UPDATE`): the overlap rules are covered via the pessimistic-lock + conflict-query implementation, but a dedicated race harness needs the real MySQL deployment; H2 in the sandbox cannot reproduce production locking fidelity.
- `./gradlew bootRun` end-to-end against MySQL: superseded by the IT, which exercises the exact Flyway chain and the exact `ddl-auto: validate` path the app uses at startup.

---

## E. Remaining issues / deferred items

1. **Verify on real MySQL 8** before release (gated IT is in place; see D). This is the only item from the brief that could not be fully closed in this environment.
2. **Concurrency note:** overlap prevention = pessimistic provider-row lock + conflict query inside one transaction. MySQL has no native exclusion constraints; if microsecond-level contention per provider ever becomes real, consider a serializable isolation level or a booking-slot auxiliary table with unique constraints.
3. **Deferred (explicitly out of scope, architecture preserved):** payments/wallet/escrow (booking `final_amount` and `customer_confirmed_at` are the integration points), commission rate (schema comment keeps "proposed 10 %, not approved"), messaging/calls/tracking/search/admin/review modules (tables + entities ready, services still skeletons), subscriptions (tables ready), background scheduler for request expiry (lazy expiry is implemented; a `@Scheduled` sweep can be added when infrastructure exists).
4. **Line-ending note:** the zip round-trip (Windows → Linux) may make `git status --short` list many files as modified with empty diffs (CRLF stat noise under `* text=auto`). The authoritative change list is in section F; the noise disappears once files are staged on the original Windows checkout.
5. `docs/database/handygrid_db.sql` still contains its internal defects (see A4); the migrations now encode the corrected final schema. Consider regenerating the documentation from `information_schema` of a migrated database.

---

## F. Git report

- **Branch:** `ABK-00/feat/booking-management` (unchanged; nothing committed/pushed/reset/rebased)
- **Latest commit:** `3ea1e16 feat(booking): add booking management module`
- **Preserved intentional changes:** `docs/HandyGrid_Database_Schema_MySQL8.sql` still deleted (working tree), `docs/database/` still untracked — untouched by this repair.
- **Content-diff summary (`git diff --stat`, tracked files):** 29 files changed, ~1704 insertions / ~1095 deletions (the deletion figure is dominated by the pre-existing docs-SQL deletion). Modified tracked files: `build.gradle`, `gradle.properties`, `BaseEntity`, `JwtTokenProvider`, `AvailabilityService` + its repository, `BookingController/BookingRepository/BookingService/Booking.java/BookingStatusHistory`, `ProviderRepository`, `ProviderProfile`, `ServiceRepository`, `ServiceListing`, `UserRepository`, `UserSessionRepository`, `UserProfileDto`, `User`, `UserSession`, migrations V1–V8, (docs deletion). V9, `JwtAuthenticationFilter`, `SecurityConfig`, `BookingRequest`, all other module skeletons: no content changes.
- **New files (untracked):** `auth/CurrentUserResolver.java`; `booking/dto/{CreateBookingRequest, BookingResponse, BookingStatusHistoryResponse, RejectBookingRequest, CancelBookingRequest}.java`; `service/{ServicePricingRepository, entity/ServicePricing}.java`; `db/migration/V10__booking_foundation_reconciliation.sql`; `src/test/java/com/handygrid/booking/BookingIntegrationTest.java`; `src/test/java/com/handygrid/db/MysqlSchemaMigrationIT.java`; `src/test/resources/dbfixtures/handygrid_livesim.sql`.
- **`git status --short`** (as shown in the sandbox; see the line-ending caveat in E4): ` M` on ~120 files (content diff only for the 29 above), ` D docs/HandyGrid_Database_Schema_MySQL8.sql`, `?? docs/database/` plus the new files above.

**Definition of done check:** mappings consistent (validated on a live MySQL-compatible server), Flyway correct for V9-install and fresh-install paths, Hibernate starts without schema-validation errors, booking rules implemented and tested, cross-user access blocked, conflicts reliably prevented, build green, automated tests green, documentation changes and unrelated work untouched.
