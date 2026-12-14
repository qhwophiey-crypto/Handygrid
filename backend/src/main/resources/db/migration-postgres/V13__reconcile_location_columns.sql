-- PostgreSQL port of V13__reconcile_location_columns.sql (see db/migration/).
-- The MySQL add-column procedure is unnecessary on a fresh PostgreSQL chain
-- (V2 already creates those columns); MODIFYs become ALTER COLUMN TYPE below.

-- Reconcile address/location columns with the JPA entities and the fresh-install
-- schema.
--
-- The live database was created from the documentation SQL, where several NVARCHAR
-- widths became shorter VARCHAR widths and country_code was created as CHAR. The
-- entities map these fields as String/VARCHAR for ISO 3166-1 alpha-3 country codes,
-- and Hibernate schema validation checks the JDBC type family: CHAR(3) is rejected
-- even though its width matches.
--
-- Every change here is lossless: strings are only widened and CHAR is replaced with
-- VARCHAR of the same (or larger) character capacity. Existing values are preserved.

-- Some schemas built from docs/database/handygrid_db.sql predate the provider_locations
-- columns the entity maps. Add only the missing ones; existing live databases are no-ops.

-- provider_locations already has address_line_1/address_line_2/country_code/
-- updated_at from V2 on a fresh chain, so the guarded ADD COLUMNs are omitted.
-- The MySQL MODIFYs become ALTER COLUMN TYPE (+ SET/DROP NOT NULL + SET DEFAULT).

ALTER TABLE user_addresses
    ALTER COLUMN recipient_name TYPE VARCHAR(160),
    ALTER COLUMN recipient_name DROP NOT NULL,
    ALTER COLUMN phone_number TYPE VARCHAR(30),
    ALTER COLUMN phone_number DROP NOT NULL,
    ALTER COLUMN address_line_1 TYPE VARCHAR(255),
    ALTER COLUMN address_line_1 SET NOT NULL,
    ALTER COLUMN address_line_2 TYPE VARCHAR(255),
    ALTER COLUMN address_line_2 DROP NOT NULL,
    ALTER COLUMN area TYPE VARCHAR(120),
    ALTER COLUMN area DROP NOT NULL,
    ALTER COLUMN city TYPE VARCHAR(120),
    ALTER COLUMN city SET NOT NULL,
    ALTER COLUMN region TYPE VARCHAR(120),
    ALTER COLUMN region SET NOT NULL,
    ALTER COLUMN country_code TYPE VARCHAR(3),
    ALTER COLUMN country_code SET NOT NULL,
    ALTER COLUMN country_code SET DEFAULT 'GH',
    ALTER COLUMN postal_code TYPE VARCHAR(20),
    ALTER COLUMN postal_code DROP NOT NULL;

ALTER TABLE provider_locations
    ALTER COLUMN country_code TYPE VARCHAR(3),
    ALTER COLUMN country_code SET NOT NULL,
    ALTER COLUMN country_code SET DEFAULT 'GH';

ALTER TABLE booking_locations
    ALTER COLUMN country_code TYPE VARCHAR(3),
    ALTER COLUMN country_code SET NOT NULL;
