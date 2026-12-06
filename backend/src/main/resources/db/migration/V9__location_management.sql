CREATE TABLE regions (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 code VARCHAR(40) NOT NULL UNIQUE,
 name VARCHAR(120) NOT NULL UNIQUE,
 active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
CREATE TABLE cities (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 region_id BIGINT UNSIGNED NOT NULL,
 code VARCHAR(60) NOT NULL,
 name VARCHAR(120) NOT NULL,
 active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_cities_region FOREIGN KEY(region_id) REFERENCES regions(id),
 UNIQUE KEY uq_cities_region_name(region_id,name),
 INDEX idx_cities_region_active(region_id,active)
);
ALTER TABLE user_addresses ADD COLUMN region_id BIGINT UNSIGNED NULL;
ALTER TABLE user_addresses ADD COLUMN city_id BIGINT UNSIGNED NULL;
ALTER TABLE user_addresses
 ADD CONSTRAINT fk_user_addresses_region FOREIGN KEY(region_id) REFERENCES regions(id);
ALTER TABLE user_addresses
 ADD CONSTRAINT fk_user_addresses_city FOREIGN KEY(city_id) REFERENCES cities(id);
ALTER TABLE user_addresses
 ADD CONSTRAINT chk_user_addresses_latitude CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90);
ALTER TABLE user_addresses
 ADD CONSTRAINT chk_user_addresses_longitude CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180);
ALTER TABLE user_addresses ADD INDEX idx_user_addresses_city(city_id);
CREATE TABLE provider_locations (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 provider_id BIGINT UNSIGNED NOT NULL,
 label VARCHAR(60) NOT NULL,
 address_line_1 VARCHAR(255) NOT NULL,
 address_line_2 VARCHAR(255) NULL,
 area VARCHAR(120) NULL,
 city_id BIGINT UNSIGNED NOT NULL,
 country_code CHAR(2) NOT NULL DEFAULT 'GH',
 latitude DECIMAL(10,7) NOT NULL,
 longitude DECIMAL(10,7) NOT NULL,
 is_primary BOOLEAN NOT NULL DEFAULT FALSE,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_provider_locations_user FOREIGN KEY(provider_id) REFERENCES users(id),
 CONSTRAINT fk_provider_locations_city FOREIGN KEY(city_id) REFERENCES cities(id),
 CONSTRAINT chk_provider_locations_latitude CHECK (latitude BETWEEN -90 AND 90),
 CONSTRAINT chk_provider_locations_longitude CHECK (longitude BETWEEN -180 AND 180),
 INDEX idx_provider_locations_user(provider_id), INDEX idx_provider_locations_city(city_id)
);
CREATE TABLE service_areas (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 provider_id BIGINT UNSIGNED NOT NULL,
 city_id BIGINT UNSIGNED NOT NULL,
 area VARCHAR(120) NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_service_areas_user FOREIGN KEY(provider_id) REFERENCES users(id),
 CONSTRAINT fk_service_areas_city FOREIGN KEY(city_id) REFERENCES cities(id),
 INDEX idx_service_areas_provider_city(provider_id,city_id)
);
