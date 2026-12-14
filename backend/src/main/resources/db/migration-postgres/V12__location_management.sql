-- PostgreSQL port of V12__location_management.sql (see db/migration/).
-- INT UNSIGNED -> INTEGER; ADD INDEX -> CREATE INDEX.

-- Add geographical references to existing user addresses.
-- Regions and cities are already created by earlier migrations.

ALTER TABLE user_addresses
    ADD COLUMN region_id INTEGER NULL,
    ADD COLUMN city_id INTEGER NULL;

ALTER TABLE user_addresses
    ADD CONSTRAINT fk_user_addresses_region
        FOREIGN KEY (region_id) REFERENCES regions(id);

ALTER TABLE user_addresses
    ADD CONSTRAINT fk_user_addresses_city
        FOREIGN KEY (city_id) REFERENCES cities(id);

CREATE INDEX IF NOT EXISTS idx_user_addresses_city ON user_addresses (city_id);

ALTER TABLE user_addresses
    ADD CONSTRAINT chk_user_addresses_latitude
        CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90);

ALTER TABLE user_addresses
    ADD CONSTRAINT chk_user_addresses_longitude
        CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180);
