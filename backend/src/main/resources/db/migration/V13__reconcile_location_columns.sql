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
DROP PROCEDURE IF EXISTS hg_add_location_column;

DELIMITER $$

CREATE PROCEDURE hg_add_location_column(
    IN p_table VARCHAR(64),
    IN p_column VARCHAR(64),
    IN p_definition VARCHAR(255)
)
BEGIN
  IF NOT EXISTS (
      SELECT 1
        FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = p_table
         AND COLUMN_NAME = p_column
  ) THEN
    SET @ddl = CONCAT('ALTER TABLE `', p_table, '` ADD COLUMN `', p_column, '` ', p_definition);
    PREPARE stmt FROM @ddl;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$

DELIMITER ;

CALL hg_add_location_column('provider_locations', 'address_line_1', 'VARCHAR(255) NULL');
CALL hg_add_location_column('provider_locations', 'address_line_2', 'VARCHAR(255) NULL');
CALL hg_add_location_column('provider_locations', 'country_code', 'VARCHAR(3) NOT NULL DEFAULT ''GH''');
CALL hg_add_location_column('provider_locations', 'updated_at', 'DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP');

DROP PROCEDURE IF EXISTS hg_add_location_column;

ALTER TABLE user_addresses
    MODIFY COLUMN recipient_name VARCHAR(160) NULL,
    MODIFY COLUMN phone_number VARCHAR(30) NULL,
    MODIFY COLUMN address_line_1 VARCHAR(255) NOT NULL,
    MODIFY COLUMN address_line_2 VARCHAR(255) NULL,
    MODIFY COLUMN area VARCHAR(120) NULL,
    MODIFY COLUMN city VARCHAR(120) NOT NULL,
    MODIFY COLUMN region VARCHAR(120) NOT NULL,
    MODIFY COLUMN country_code VARCHAR(3) NOT NULL DEFAULT 'GH',
    MODIFY COLUMN postal_code VARCHAR(20) NULL;

ALTER TABLE provider_locations
    MODIFY COLUMN country_code VARCHAR(3) NOT NULL DEFAULT 'GH';

ALTER TABLE booking_locations
    MODIFY COLUMN country_code VARCHAR(3) NOT NULL;
