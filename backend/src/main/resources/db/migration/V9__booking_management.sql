
-- HandyGrid: Booking management
-- Creates pricing options if missing and implements the booking lifecycle.

CREATE TABLE IF NOT EXISTS service_pricing (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    service_id INT UNSIGNED NOT NULL,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(100) NULL,
    price DECIMAL(10,2) NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'GHS',
    unit_label VARCHAR(15) NULL,
    estimated_duration_minutes INT UNSIGNED NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT fk_service_pricing_service
        FOREIGN KEY (service_id) REFERENCES services(id),
    INDEX idx_service_pricing_service (service_id, is_active)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS  bookings (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    public_id VARCHAR(16) NOT NULL UNIQUE,
    booking_reference VARCHAR(20) NOT NULL UNIQUE,

    customer_id INT UNSIGNED NOT NULL,
    provider_id INT UNSIGNED NOT NULL,
    service_id INT UNSIGNED NOT NULL,
    pricing_option_id INT UNSIGNED NULL,

    booking_type ENUM('INSTANT','REQUEST')
        NOT NULL DEFAULT 'REQUEST',

    status ENUM(
        'PENDING',
        'CONFIRMED',
        'REJECTED',
        'CANCELLED',
        'IN_PROGRESS',
        'COMPLETED',
        'DISPUTED',
        'EXPIRED'
    ) NOT NULL DEFAULT 'PENDING',

    scheduled_start DATETIME NOT NULL,
    scheduled_end DATETIME NULL,

    service_address_snapshot TEXT NOT NULL,
    service_area VARCHAR(120) NULL,
    service_city VARCHAR(120) NULL,
    service_latitude DECIMAL(10,7) NULL,
    service_longitude DECIMAL(10,7) NULL,

    customer_notes TEXT NULL,

    quoted_amount DECIMAL(10,2) NOT NULL,
    final_amount DECIMAL(10,2) NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'GHS',

    cancellation_reason VARCHAR(255) NULL,

    accepted_at DATETIME NULL,
    started_at DATETIME NULL,
    completed_at DATETIME NULL,
    customer_confirmed_at DATETIME NULL,
    cancelled_at DATETIME NULL,

    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_bookings_customer
        FOREIGN KEY (customer_id) REFERENCES users(id),

    CONSTRAINT fk_bookings_provider
        FOREIGN KEY (provider_id) REFERENCES provider_profiles(id),

    CONSTRAINT fk_bookings_service
        FOREIGN KEY (service_id) REFERENCES services(id),

    CONSTRAINT fk_bookings_pricing
        FOREIGN KEY (pricing_option_id) REFERENCES service_pricing(id),

    INDEX idx_bookings_customer (customer_id, created_at),
    INDEX idx_bookings_provider (provider_id, scheduled_start),
    INDEX idx_bookings_status (status, scheduled_start),
    INDEX idx_bookings_service (service_id, scheduled_start)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS booking_status_history (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    booking_id INT UNSIGNED NOT NULL,
    old_status VARCHAR(30) NULL,
    new_status VARCHAR(30) NOT NULL,
    changed_by INT UNSIGNED NULL,
    reason VARCHAR(255) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_booking_history_booking
        FOREIGN KEY (booking_id) REFERENCES bookings(id),

    CONSTRAINT fk_booking_history_user
        FOREIGN KEY (changed_by) REFERENCES users(id),

    INDEX idx_booking_history_booking (booking_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS booking_requests (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    booking_id INT UNSIGNED NOT NULL UNIQUE,
    customer_message TEXT NULL,
    provider_response TEXT NULL,
    responded_at DATETIME NULL,
    expires_at DATETIME NULL,

    CONSTRAINT fk_booking_requests_booking
        FOREIGN KEY (booking_id) REFERENCES bookings(id)
) ENGINE=InnoDB;
