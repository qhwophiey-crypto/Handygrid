CREATE TABLE booking_locations (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    booking_id INT UNSIGNED NOT NULL UNIQUE,
    source_address_id BIGINT UNSIGNED NOT NULL,
    label VARCHAR(60) NULL,
    address_line_1 VARCHAR(255) NOT NULL,
    address_line_2 VARCHAR(255) NULL,
    area VARCHAR(120) NULL,
    city VARCHAR(120) NOT NULL,
    region VARCHAR(120) NOT NULL,
    country_code CHAR(2) NOT NULL,
    postal_code VARCHAR(20) NULL,
    latitude DECIMAL(10,7) NULL,
    longitude DECIMAL(10,7) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_booking_locations_booking
        FOREIGN KEY (booking_id) REFERENCES bookings(id)
);