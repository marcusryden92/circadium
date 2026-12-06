package app.circadium.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import app.circadium.TestcontainersConfiguration;
import com.zaxxer.hikari.HikariDataSource;
import java.util.HashMap;
import java.util.Map;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/**
 * V3 against a database that still has BYOK rows. The test context's own schema is already migrated, so
 * this builds a scratch database in the same container up to V2, seeds it, and applies V3 alone.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class AiModeMigrationIntegrationTest {

    private static final String SCRATCH_DATABASE = "ai_mode_migration_check";

    @Autowired
    DataSource dataSource;

    @Autowired
    JdbcTemplate jdbcTemplate;

    @Test
    void byokAccountsKeepTheAssistantOnAndTheTypeLosesTheValue() throws Exception {
        HikariDataSource hikari = dataSource.unwrap(HikariDataSource.class);
        String scratchUrl = hikari.getJdbcUrl()
                .replaceFirst("^(jdbc:postgresql://[^/]+/)[^?]+", "$1" + SCRATCH_DATABASE);
        jdbcTemplate.execute("DROP DATABASE IF EXISTS " + SCRATCH_DATABASE);
        jdbcTemplate.execute("CREATE DATABASE " + SCRATCH_DATABASE);
        try {
            JdbcTemplate scratch = new JdbcTemplate(
                    new DriverManagerDataSource(scratchUrl, hikari.getUsername(), hikari.getPassword()));
            migrate(scratchUrl, hikari, "2");
            scratch.update("INSERT INTO \"users\" (\"id\", \"email\", \"ai_mode\", \"dataVersion\") VALUES"
                    + " ('byok', 'byok@example.test', 'BYOK', 4),"
                    + " ('managed', 'managed@example.test', 'MANAGED', 5),"
                    + " ('off', 'off@example.test', 'OFF', 6),"
                    + " ('undecided', 'undecided@example.test', NULL, 7)");

            migrate(scratchUrl, hikari, "3");

            Map<String, String> modes = new HashMap<>();
            scratch.query("SELECT \"id\", \"ai_mode\"::text AS \"mode\" FROM \"users\"",
                    (RowCallbackHandler) rs -> modes.put(rs.getString("id"), String.valueOf(rs.getString("mode"))));
            assertThat(modes).containsExactlyInAnyOrderEntriesOf(Map.of(
                    "byok", "MANAGED", "managed", "MANAGED", "off", "OFF", "undecided", "null"));
            assertThat(scratch.queryForObject("SELECT enum_range(NULL::\"AiMode\")::text", String.class))
                    .isEqualTo("{MANAGED,OFF}");
            assertThat(scratch.queryForObject("SELECT count(*) FROM pg_type WHERE typname = 'AiMode_old'",
                    Integer.class)).isZero();
            assertThat(scratch.queryForList("SELECT \"dataVersion\" FROM \"users\" ORDER BY \"dataVersion\"",
                    Integer.class)).containsExactly(4, 5, 6, 7);
        } finally {
            jdbcTemplate.execute("DROP DATABASE IF EXISTS " + SCRATCH_DATABASE + " WITH (FORCE)");
        }
    }

    private static void migrate(String url, HikariDataSource hikari, String target) {
        Flyway.configure()
                .dataSource(url, hikari.getUsername(), hikari.getPassword())
                .locations("classpath:db/migration")
                .target(target)
                .load()
                .migrate();
    }
}
