package app.circadium.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.entry;

import app.circadium.TestcontainersConfiguration;
import com.zaxxer.hikari.HikariDataSource;
import java.util.List;
import java.util.Map;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/**
 * V5 against planner rows written before it. The test context's own schema is already migrated, so this builds a
 * scratch database in the same container up to V4, seeds it, and applies V5 alone.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class PlannerLifecycleMigrationIntegrationTest {

    private static final String SCRATCH_DATABASE = "planner_lifecycle_migration_check";

    @Autowired
    DataSource dataSource;

    @Autowired
    JdbcTemplate jdbcTemplate;

    @Test
    void existingPlannersComeOutActiveWithTheirOtherColumnsUntouched() throws Exception {
        HikariDataSource hikari = dataSource.unwrap(HikariDataSource.class);
        String scratchUrl = hikari.getJdbcUrl()
                .replaceFirst("^(jdbc:postgresql://[^/]+/)[^?]+", "$1" + SCRATCH_DATABASE);
        jdbcTemplate.execute("DROP DATABASE IF EXISTS " + SCRATCH_DATABASE);
        jdbcTemplate.execute("CREATE DATABASE " + SCRATCH_DATABASE);
        try {
            JdbcTemplate scratch = new JdbcTemplate(
                    new DriverManagerDataSource(scratchUrl, hikari.getUsername(), hikari.getPassword()));
            migrate(scratchUrl, hikari, "4");
            scratch.update("INSERT INTO \"users\" (\"id\", \"email\") VALUES ('owner', 'owner@example.test')");
            scratch.update("INSERT INTO \"Planners\" (\"id\", \"title\", \"parentId\", \"plannerType\", \"isReady\", "
                    + "\"isTriaged\", \"duration\", \"deadline\", \"completedStartTime\", \"completedEndTime\", "
                    + "\"priority\", \"userId\", \"createdAt\", \"updatedAt\") VALUES"
                    + " ('goal', 'Goal', NULL, 'goal', true, true, 0, '2026-02-01T10:00:00.000Z', NULL, NULL, 4,"
                    + " 'owner', '2026-01-02 03:04:05.678', '2026-01-03 03:04:05.678'),"
                    + " ('step', 'Step', 'goal', 'task', NULL, true, 30, NULL, '2026-01-05T09:00:00.000Z',"
                    + " '2026-01-05T09:30:00.000Z', 3, 'owner', '2026-01-02 03:04:05.678',"
                    + " '2026-01-04 03:04:05.678')");
            List<Map<String, Object>> before = scratch.queryForList(
                    "SELECT * FROM \"Planners\" ORDER BY \"id\" COLLATE \"C\"");

            migrate(scratchUrl, hikari, "5");

            assertThat(scratch.queryForList("SELECT \"lifecycleState\", \"archivedReason\", \"pausedRemindAt\", "
                    + "\"postponeCount\", \"parkPromptOptOut\", \"trashedAt\" FROM \"Planners\""))
                    .hasSize(2)
                    .allSatisfy(row -> assertThat(row).containsOnly(
                            entry("lifecycleState", "ACTIVE"), entry("archivedReason", null),
                            entry("pausedRemindAt", null), entry("postponeCount", 0),
                            entry("parkPromptOptOut", false), entry("trashedAt", null)));
            List<Map<String, Object>> after = scratch.queryForList(
                    "SELECT * FROM \"Planners\" ORDER BY \"id\" COLLATE \"C\"");
            for (int i = 0; i < before.size(); i++) {
                assertThat(after.get(i)).containsAllEntriesOf(before.get(i));
            }

            assertThatThrownBy(() -> scratch.update(
                    "UPDATE \"Planners\" SET \"lifecycleState\" = 'DOZING' WHERE \"id\" = 'goal'"))
                    .isInstanceOf(DataIntegrityViolationException.class);
            assertThatThrownBy(() -> scratch.update(
                    "UPDATE \"Planners\" SET \"archivedReason\" = 'BORED' WHERE \"id\" = 'goal'"))
                    .isInstanceOf(DataIntegrityViolationException.class);
            assertThatThrownBy(() -> scratch.update(
                    "UPDATE \"Planners\" SET \"lifecycleState\" = NULL WHERE \"id\" = 'goal'"))
                    .isInstanceOf(DataIntegrityViolationException.class);
            assertThat(scratch.update("UPDATE \"Planners\" SET \"lifecycleState\" = 'ARCHIVED', "
                    + "\"archivedReason\" = 'LET_GO' WHERE \"id\" = 'goal'")).isOne();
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
