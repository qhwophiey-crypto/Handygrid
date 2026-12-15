package com.handygrid.db;

import static org.assertj.core.api.Assertions.assertThat;

import com.handygrid.admin.entity.AdminUser;
import com.handygrid.availability.entity.ProviderAvailability;
import com.handygrid.availability.entity.ProviderHours;
import com.handygrid.booking.entity.Booking;
import com.handygrid.booking.entity.BookingRequest;
import com.handygrid.booking.entity.BookingStatusHistory;
import com.handygrid.provider.entity.ProviderProfile;
import com.handygrid.service.entity.ServiceListing;
import com.handygrid.service.entity.ServicePricing;
import com.handygrid.user.entity.Role;
import com.handygrid.user.entity.User;
import com.handygrid.user.entity.UserSession;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.flywaydb.core.Flyway;
import org.hibernate.SessionFactory;
import org.hibernate.boot.MetadataSources;
import org.hibernate.boot.registry.StandardServiceRegistry;
import org.hibernate.boot.registry.StandardServiceRegistryBuilder;
import org.hibernate.cfg.AvailableSettings;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;

/**
 * Owner: Member 8
 * Purpose: Verify the full Flyway migration chain (V1..V13) and Hibernate schema
 * validation (the same ddl-auto=validate behavior the production configuration uses)
 * on a real MySQL-compatible server.
 *
 * Two paths are covered, mirroring the two real-world installation states:
 * 1. freshInstall_migratesAndValidates: empty database, V1..V13 applied in order.
 * 2. existingLiveSchema_migratesAndValidates: the live-database simulation fixture
 *    (docs/database/handygrid_db.sql without the booking tables), Flyway-baselined at
 *    version 8 exactly like the production database (spring.flyway.baseline-version:
 *    8), then V9..V13 applied on top.
 *
 * HOW TO RUN: requires a reachable MySQL (or MySQL-compatible) server:
 *   ./gradlew test -Dhandygrid.it.mysql=true \
 *       -Dhandygrid.it.dbUrl=jdbc:mysql://127.0.0.1:3306 \
 *       -Dhandygrid.it.dbUser=root -Dhandygrid.it.dbPass=secret
 * Without -Dhandygrid.it.mysql=true the test is skipped so normal builds stay green
 * on machines without a database server.
 */
@EnabledIfSystemProperty(named = "handygrid.it.mysql", matches = "true")
class MysqlSchemaMigrationIT {

    // Base URL WITHOUT query parameters; the database name is inserted between the
    // path and the query string: BASE_URL + db + PARAMS.
    private static final String BASE_URL = System.getProperty("handygrid.it.dbUrl",
            "jdbc:mysql://127.0.0.1:3306/");
    private static final String PARAMS = "?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC";
    private static final String DB_USER = System.getProperty("handygrid.it.dbUser", "root");
    private static final String DB_PASS = System.getProperty("handygrid.it.dbPass", "");

    /** Every @Entity in the application; keep in sync when entities are added. */
    private static final List<Class<?>> ENTITY_CLASSES = List.of(
            User.class, Role.class, UserSession.class, AdminUser.class,
            ProviderProfile.class,
            ServiceListing.class, ServicePricing.class,
            Booking.class, BookingRequest.class, BookingStatusHistory.class,
            ProviderHours.class, ProviderAvailability.class);

    @Test
    void freshInstall_migratesAndValidates() throws Exception {
        String db = "handygrid_it_fresh_" + System.currentTimeMillis();
        try {
            executeUpdate("CREATE DATABASE IF NOT EXISTS `" + db + "`");
            applyFlyway(db, false);
            assertMigrationHistory(db, "1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 20");
            validateSchema(db);
        } finally {
            executeUpdate("DROP DATABASE IF EXISTS `" + db + "`");
        }
    }

    @Test
    void existingLiveSchema_migratesAndValidates() throws Exception {
        String db = "handygrid_it_live_" + System.currentTimeMillis();
        try {
            executeUpdate("CREATE DATABASE IF NOT EXISTS `" + db + "`");
            runScript(db, "/dbfixtures/handygrid_livesim.sql");
            applyFlyway(db, true); // baseline at 8 like the live database, then V9..V13
            // The live database baselined at V8, so only 8(baseline) and V9..V20 are recorded.
            assertMigrationHistory(db, "8 9 10 11 12 13 14 15 16 17 20");
            validateSchema(db);
        } finally {
            executeUpdate("DROP DATABASE IF EXISTS `" + db + "`");
        }
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private void applyFlyway(String db, boolean simulateLiveBaseline) {
        Flyway.configure()
                .dataSource(BASE_URL + db + PARAMS, DB_USER, DB_PASS)
                .locations("classpath:db/migration")
                .baselineOnMigrate(simulateLiveBaseline)
                .baselineVersion(simulateLiveBaseline ? "8" : "0")
                .load()
                .migrate();
    }

    private void assertMigrationHistory(String db, String expectedVersions) throws Exception {
        try (Connection connection = DriverManager.getConnection(BASE_URL + db + PARAMS, DB_USER, DB_PASS);
             Statement statement = connection.createStatement();
             ResultSet rs = statement.executeQuery(
                     "SELECT version, success FROM flyway_schema_history WHERE version IS NOT NULL ORDER BY installed_rank")) {
            StringBuilder applied = new StringBuilder();
            while (rs.next()) {
                assertThat(rs.getBoolean("success")).as("migration %s success", rs.getString("version")).isTrue();
                applied.append(rs.getString("version")).append(" ");
            }
            assertThat(applied.toString().trim())
                    .as("applied migration versions")
                    .isEqualTo(expectedVersions);
        }
    }

    /**
     * Builds a Hibernate SessionFactory for all entities against the migrated database
     * with hbm2ddl.auto=validate. Schema validation runs during factory creation; any
     * entity/schema mismatch throws before this method returns.
     */
    private void validateSchema(String db) {
        Map<String, Object> settings = new HashMap<>();
        // Pass a real DataSource (mysql-connector-j is a runtimeOnly dependency, so a
        // small DriverManager-backed DataSource avoids compile-time coupling). This
        // bypasses connection-setting key translation between JPA and native bootstrap.
        settings.put(AvailableSettings.DATASOURCE, (javax.sql.DataSource) new DriverManagerDataSource(
                BASE_URL + db + PARAMS, DB_USER, DB_PASS));
        settings.put(AvailableSettings.HBM2DDL_AUTO, "validate");
        // Dialect is resolved from server metadata, exactly like production.

        StandardServiceRegistry registry = new StandardServiceRegistryBuilder()
                .applySettings(settings)
                .build();
        try {
            MetadataSources sources = new MetadataSources(registry);
            ENTITY_CLASSES.forEach(sources::addAnnotatedClass);
            SessionFactory factory = sources.buildMetadata().buildSessionFactory();
            try {
                assertThat(factory.isOpen()).isTrue();
            } finally {
                factory.close();
            }
        } finally {
            StandardServiceRegistryBuilder.destroy(registry);
        }
    }

    private void runScript(String db, String resource) throws Exception {
        String sql = new String(getClass().getResourceAsStream(resource).readAllBytes());
        try (Connection connection = DriverManager.getConnection(BASE_URL + db + PARAMS, DB_USER, DB_PASS);
             Statement statement = connection.createStatement()) {
            // Strip comment-only lines, then split on statement-terminating semicolons
            // followed by a newline (no DELIMITER-based routines in the fixture).
            StringBuilder cleaned = new StringBuilder();
            for (String line : sql.split("\r?\n")) {
                if (!line.strip().startsWith("--")) {
                    cleaned.append(line).append('\n');
                }
            }
            for (String part : cleaned.toString().split(";\\s*(?:\r?\n)+")) {
                String trimmed = part.strip();
                if (!trimmed.isEmpty()) {
                    statement.execute(trimmed);
                }
            }
        }
    }

    private void executeUpdate(String sql) throws Exception {
        try (Connection connection = DriverManager.getConnection(BASE_URL, DB_USER, DB_PASS);
             Statement statement = connection.createStatement()) {
            statement.executeUpdate(sql);
        }
    }
}

/** Minimal DriverManager-backed DataSource for the schema validation bootstrap. */
class DriverManagerDataSource implements javax.sql.DataSource {

    private final String url;
    private final String user;
    private final String password;

    DriverManagerDataSource(String url, String user, String password) {
        this.url = url;
        this.user = user;
        this.password = password;
    }

    @Override
    public Connection getConnection() throws java.sql.SQLException {
        return DriverManager.getConnection(url, user, password);
    }

    @Override
    public Connection getConnection(String username, String pass) throws java.sql.SQLException {
        return DriverManager.getConnection(url, username, pass);
    }

    @Override public java.io.PrintWriter getLogWriter() { return null; }
    @Override public void setLogWriter(java.io.PrintWriter out) { }
    @Override public void setLoginTimeout(int seconds) { DriverManager.setLoginTimeout(seconds); }
    @Override public int getLoginTimeout() { return DriverManager.getLoginTimeout(); }
    @Override public java.util.logging.Logger getParentLogger() { return java.util.logging.Logger.getLogger("handygrid-it"); }
    @Override public <T> T unwrap(Class<T> iface) { throw new UnsupportedOperationException(); }
    @Override public boolean isWrapperFor(Class<?> iface) { return false; }
}
