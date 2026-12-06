package app.circadium.seed;

import static org.assertj.core.api.Assertions.assertThat;

import app.circadium.TestcontainersConfiguration;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * The lifecycle scenarios the local seed plants: one assertion per scenario, on the columns that define it and
 * with the dates the web's own rules (park prompt, Agenda window, catch-up threshold, Trash retention) judge.
 */
@SpringBootTest(properties = "circadium.seed.enabled=true")
@Import({TestcontainersConfiguration.class, DemoSeederIntegrationTest.FrozenClock.class})
class DemoSeederIntegrationTest {

    private static final Instant NOW = Instant.parse("2026-12-05T12:00:00Z");
    private static final LocalDateTime DB_NOW = LocalDateTime.ofInstant(NOW, ZoneOffset.UTC);
    private static final int AGENDA_WINDOW_DAYS = 3;
    private static final int CATCH_UP_MIN_OLDER_ITEMS = 5;
    private static final int TRASH_RETENTION_DAYS = 30;

    @TestConfiguration(proxyBeanMethods = false)
    static class FrozenClock {

        @Bean
        @Primary
        Clock frozenClock() {
            return Clock.fixed(NOW, ZoneOffset.UTC);
        }
    }

    @Autowired
    DemoSeeder seeder;

    @Autowired
    JdbcTemplate jdbc;

    @BeforeEach
    void seed() {
        seeder.run();
    }

    @AfterEach
    void clean() {
        for (String table : List.of("SimpleEvents", "CategoryEvents", "Planners", "CategoryTimeWindows",
                "Categories", "EventTemplates", "TravelTimes", "Locations")) {
            jdbc.update("DELETE FROM \"" + table + "\"");
        }
        jdbc.update("DELETE FROM \"users\" WHERE \"email\" = 'admin@circadium.app'");
    }

    @Test
    void pausedGoalWithADueReminderCarriesThePauseOnEveryRowAndTheReminderOnTheRoot() {
        Map<String, Object> root = planner("seed-lc-paused-reminder");
        assertThat(root).containsEntry("lifecycleState", "PAUSED").containsEntry("plannerType", "goal");
        // The bar lists a paused root whose reminder is before the end of today.
        assertThat(Instant.parse((String) root.get("pausedRemindAt"))).isBefore(NOW.plusSeconds(24 * 3600));
        assertThat(Instant.parse((String) root.get("pausedRemindAt")))
                .isAfter(NOW.minusSeconds(24 * 3600));
        assertThat(subtree("seed-lc-paused-reminder")).hasSize(3).allSatisfy(row -> {
            assertThat(row).containsEntry("lifecycleState", "PAUSED");
            if (row.get("parentId") != null) {
                assertThat(row.get("pausedRemindAt")).isNull();
            }
        });
    }

    @Test
    void pausedGoalIsStartedWithAnOpenStepLeft() {
        List<Map<String, Object>> steps = subtree("seed-lc-paused-reminder").stream()
                .filter(row -> row.get("parentId") != null).toList();
        assertThat(steps).anyMatch(row -> row.get("completedEndTime") != null);
        assertThat(steps).anyMatch(row -> row.get("completedEndTime") == null);
        assertThat(planner("seed-lc-paused-reminder")).containsEntry("completedEndTime", null);
    }

    @Test
    void pausedRepeatingTaskHasNoReminderDate() {
        assertThat(planner("seed-lc-paused-plain"))
                .containsEntry("lifecycleState", "PAUSED")
                .containsEntry("plannerType", "task")
                .containsEntry("title", "Go for a morning run")
                .containsEntry("pausedRemindAt", null);
        assertThat((String) planner("seed-lc-paused-plain").get("recurrence")).contains("\"daily\"");
    }

    @Test
    void parkedGoalIsParkedOnEveryRow() {
        assertThat(subtree("seed-lc-parked")).hasSize(3)
                .allSatisfy(row -> assertThat(row).containsEntry("lifecycleState", "PARKED"));
    }

    @Test
    void goalArchivedAsCompletedHasEveryStepAnsweredAndItsWorkInThePast() {
        Map<String, Object> root = planner("seed-lc-archived-completed");
        assertThat(root).containsEntry("lifecycleState", "ARCHIVED").containsEntry("archivedReason", "COMPLETED");
        assertThat(root.get("completedStartTime")).isNotNull();
        assertThat(root.get("completedEndTime")).isNotNull();
        List<Map<String, Object>> steps = subtree("seed-lc-archived-completed").stream()
                .filter(row -> row.get("parentId") != null).toList();
        assertThat(steps).hasSize(2).allSatisfy(step -> {
            assertThat(step).containsEntry("lifecycleState", "ARCHIVED").containsEntry("archivedReason", null);
            assertThat(step.get("completedStartTime")).isNotNull();
            assertThat(Instant.parse((String) step.get("completedEndTime"))).isBefore(NOW);
        });
    }

    @Test
    void goalArchivedAsLetGoKeepsItsOpenSteps() {
        assertThat(planner("seed-lc-archived-let-go"))
                .containsEntry("lifecycleState", "ARCHIVED")
                .containsEntry("archivedReason", "LET_GO")
                .containsEntry("completedEndTime", null);
        assertThat(subtree("seed-lc-archived-let-go")).hasSize(3).allSatisfy(row -> {
            assertThat(row).containsEntry("lifecycleState", "ARCHIVED").containsEntry("completedEndTime", null);
            if (row.get("parentId") != null) {
                assertThat(row.get("archivedReason")).isNull();
            }
        });
    }

    @Test
    void trashedGoalSharesOneTrashStampAcrossItsRows() {
        List<Map<String, Object>> rows = subtree("seed-lc-trash-goal");
        assertThat(rows).hasSize(3).allSatisfy(row -> assertThat(row).containsEntry("lifecycleState", "TRASHED"));
        assertThat(rows.stream().map(row -> row.get("trashedAt")).distinct()).hasSize(1)
                .doesNotContainNull();
    }

    @Test
    void singleTrashedStepKeepsItsGoalActiveAndReadyWithItsOwnStamp() {
        Map<String, Object> goal = planner("seed-lc-trash-step");
        assertThat(goal).containsEntry("lifecycleState", "ACTIVE").containsEntry("isReady", true);
        Map<String, Object> trashed = planner("seed-lc-trash-step-3");
        assertThat(trashed).containsEntry("lifecycleState", "TRASHED");
        assertThat(trashed.get("trashedAt")).isNotNull();
        assertThat(planner("seed-lc-trash-step-1")).containsEntry("lifecycleState", "ACTIVE")
                .containsEntry("trashedAt", null);
        assertThat(planner("seed-lc-trash-step-2")).containsEntry("lifecycleState", "ACTIVE");
    }

    @Test
    void trashedTaskIsOneDayShortOfTheThirtyDayPurge() {
        Map<String, Object> row = planner("seed-lc-trash-expiring");
        assertThat(row).containsEntry("lifecycleState", "TRASHED");
        Instant purgeAt = Instant.parse((String) row.get("trashedAt")).plusSeconds(TRASH_RETENTION_DAYS * 86400L);
        assertThat(purgeAt).isAfter(NOW).isBeforeOrEqualTo(NOW.plusSeconds(86400));
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM "Planners" WHERE "lifecycleState" = 'TRASHED' AND "trashedAt" < ?
                """, Integer.class, NOW.minusSeconds(TRASH_RETENTION_DAYS * 86400L).toString())).isZero();
    }

    @Test
    void activeRootPostponedThreeTimesIsDueForTheParkPrompt() {
        assertThat(planner("seed-lc-park-prompt"))
                .containsEntry("lifecycleState", "ACTIVE")
                .containsEntry("parentId", null)
                .containsEntry("postponeCount", 3)
                .containsEntry("parkPromptOptOut", false);
    }

    @Test
    void recentUnansweredPlacementsEndedInsideTheAgendaWindow() {
        List<Instant> ends = placementEnds("seed-lc-agenda-%");
        assertThat(ends).hasSize(3).allSatisfy(end -> {
            assertThat(end).isBefore(NOW);
            assertThat(end).isAfter(NOW.minusSeconds(AGENDA_WINDOW_DAYS * 86400L));
        });
        assertThat(openActivePlanners("seed-lc-agenda-%")).isEqualTo(3);
    }

    @Test
    void olderUnansweredPlacementsAreEnoughForTheCatchUpBar() {
        List<Instant> ends = placementEnds("seed-lc-catch-up-%");
        assertThat(ends).hasSizeGreaterThanOrEqualTo(CATCH_UP_MIN_OLDER_ITEMS)
                .allSatisfy(end -> assertThat(end).isBefore(NOW.minusSeconds((AGENDA_WINDOW_DAYS + 1) * 86400L)));
        assertThat(openActivePlanners("seed-lc-catch-up-%")).isEqualTo(ends.size());
    }

    @Test
    void repeatingItemHasAnUnansweredOccurrenceKeyedByItsPeriod() {
        Map<String, Object> root = planner("seed-lc-repeating");
        assertThat(root).containsEntry("lifecycleState", "ACTIVE").containsEntry("parentId", null);
        assertThat((String) root.get("recurrence")).contains("\"freq\":\"daily\"");
        List<Map<String, Object>> events = jdbc.queryForList("""
                SELECT e."id", e."end", p."eventType" FROM "SimpleEvents" e
                JOIN "EventExtendedProps" p ON p."eventId" = e."id" WHERE e."id" LIKE 'seed-lc-repeating|%'
                """);
        assertThat(events).hasSize(1);
        assertThat((String) events.get(0).get("id")).matches("seed-lc-repeating\\|\\d{4}-\\d{2}-\\d{2}T00:00");
        assertThat(events.get(0)).containsEntry("eventType", "planner");
        assertThat(((java.sql.Timestamp) events.get(0).get("end")).toLocalDateTime())
                .isBefore(DB_NOW).isAfter(DB_NOW.minusDays(AGENDA_WINDOW_DAYS));
        // A period the item already existed for: its first period starts before the occurrence's day.
        assertThat(jdbc.queryForObject("SELECT \"createdAt\" FROM \"Planners\" WHERE \"id\" = 'seed-lc-repeating'",
                java.sql.Timestamp.class).toLocalDateTime()).isBefore(DB_NOW.minusDays(2));
    }

    @Test
    void everyPlacementIsOnAnItemThatIsActiveAndNotCompleted() {
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM "SimpleEvents" e JOIN "Planners" p
                  ON p."id" = split_part(e."id", '|', 1)
                WHERE p."lifecycleState" <> 'ACTIVE' OR p."completedEndTime" IS NOT NULL
                """, Integer.class)).isZero();
    }

    @Test
    void reseedingReplacesTheScenariosInsteadOfDoublingThem() {
        int before = jdbc.queryForObject("SELECT count(*) FROM \"Planners\"", Integer.class);
        seeder.run();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM \"Planners\"", Integer.class)).isEqualTo(before);
    }

    private Map<String, Object> planner(String id) {
        return jdbc.queryForMap("SELECT * FROM \"Planners\" WHERE \"id\" = ?", id);
    }

    private List<Map<String, Object>> subtree(String rootId) {
        return jdbc.queryForList("""
                SELECT * FROM "Planners" WHERE "id" = ? OR "parentId" = ? ORDER BY "id"
                """, rootId, rootId);
    }

    private List<Instant> placementEnds(String idPattern) {
        return jdbc.queryForList("SELECT \"end\" FROM \"SimpleEvents\" WHERE \"id\" LIKE ?", java.sql.Timestamp.class,
                idPattern).stream().map(ts -> ts.toLocalDateTime().toInstant(ZoneOffset.UTC)).toList();
    }

    private int openActivePlanners(String idPattern) {
        return jdbc.queryForObject("""
                SELECT count(*) FROM "Planners" WHERE "id" LIKE ? AND "lifecycleState" = 'ACTIVE'
                  AND "completedEndTime" IS NULL
                """, Integer.class, idPattern);
    }
}
