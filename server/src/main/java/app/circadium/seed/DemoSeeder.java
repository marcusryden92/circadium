package app.circadium.seed;

import app.circadium.persistence.DbTime;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Run with {@code --circadium.seed.enabled=true}: upserts the predictable admin sign-in
 * (admin@circadium.app / "password"), then wholesale-replaces the demo calendar dataset. Engine-output
 * tables stay empty — the web regenerates them on first load. Deadlines and plan anchors are relative to
 * "now" so the demo calendar never ages into the past.
 */
@Component
@Profile("local")
@ConditionalOnProperty(name = "circadium.seed.enabled", havingValue = "true")
@RequiredArgsConstructor
@Slf4j
public class DemoSeeder implements CommandLineRunner {

    private static final String USER_ID = "1";
    private static final double SORT_STEP = 1024;
    private static final DateTimeFormatter ISO_MILLIS =
            DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'").withZone(ZoneOffset.UTC);
    private static final String[] WEEK_DAYS =
            {"sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"};
    private static final String WEEKLY = "{\"freq\":\"weekly\",\"interval\":1,\"until\":null}";
    private static final String[] CATCH_UP_TITLES = {"Call the dentist", "Return the library books",
        "Update the CV", "Back up the laptop", "Cancel the old subscription", "Fix the bike light"};
    private static final String DAILY = "{\"freq\":\"daily\",\"interval\":1,\"until\":null}";
    private static final DateTimeFormatter DAY_KEY =
            DateTimeFormatter.ofPattern("yyyy-MM-dd").withZone(ZoneOffset.UTC);

    private static final String HOME = "seed-location-home";
    private static final String WORK = "seed-location-work";
    private static final String GYM = "seed-location-gym";
    private static final String SCHOOL = "seed-location-school";

    private static final String PROFESSIONAL = "seed-category-professional";
    private static final String FAMILY = "seed-category-family";
    private static final String HEALTH = "seed-category-health";
    private static final String DEEP_WORK = "seed-category-deep-work";
    private static final String FITNESS = "seed-category-fitness";

    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;

    private int plannerRows;

    @Override
    @Transactional
    public void run(String... args) {
        Instant now = DbTime.now(clock);
        LocalDateTime dbNow = DbTime.toDb(now);

        upsertAdmin(dbNow);
        wipe();
        seedLocations(dbNow);
        seedTravelTimes(dbNow);
        seedCategories(dbNow);
        seedTemplates(dbNow);
        seedPlanners(now, dbNow);
        seedPlans(now, dbNow);
        seedLifecycleScenarios(now, dbNow);

        log.info("Seeding completed: admin@circadium.app (onboarded) + demo dataset: 4 locations, "
                + "8 travel times, 5 categories, 12 templates, lifecycle scenarios, {} planner rows", plannerRows);
    }

    /** The reseed never deletes the admin (the TS seed's upsert semantics), so sessions survive it. */
    private void upsertAdmin(LocalDateTime now) {
        jdbc.update("""
                INSERT INTO "users" ("id", "name", "email", "email_verified", "password", "role", "onboarded_at")
                VALUES (?, ?, ?, ?, ?, ?::"UserRole", ?)
                ON CONFLICT ("email") DO UPDATE SET "name" = EXCLUDED."name", "onboarded_at" = EXCLUDED."onboarded_at"
                """, USER_ID, "Jane Smith", "admin@circadium.app", now,
                passwordEncoder.encode("password"), "ADMIN", now);
    }

    /**
     * Whole tables, not per-user: this is the throwaway local database. Children before parents;
     * engine-output rows go too, since they rebuild on the next regen. Tables that only cascade on a
     * user delete (queues, habit buckets, chats) must be named or stale rows would survive the reseed.
     */
    private void wipe() {
        for (String table : List.of("CategoryEvents", "TravelEvents", "SimpleEvents", "EngineMessages",
                "PlannerDependencies", "QueueMembers", "Queues", "HabitItems", "Habits", "HabitBuckets",
                "HabitCompletions", "Planners", "EventTemplates", "CategoryTimeWindows", "Categories",
                "TravelTimes", "Locations", "DraftConversations")) {
            jdbc.update("DELETE FROM \"" + table + "\"");
        }
    }

    /** The retired TS seed's everyday radius: home, an office ~25 minutes away, a gym, the kids' school. */
    private void seedLocations(LocalDateTime now) {
        insertLocation(HOME, "Home", "Gillevägen 3, 131 33 Nacka, Sweden",
                "ChIJPUGkuDx5X0YRwDXn1hCYtSA", 59.3107, 18.1234, now);
        insertLocation(WORK, "Office", "Munkbrohamnen, 111 28 Stockholm, Sweden",
                "ChIJqyKCOwB3X0YRXKldXP9fc5w", 59.3233, 18.0689, now);
        insertLocation(GYM, "Gym", "Smedjegatan 14, 131 54 Nacka, Sweden",
                "ChIJ4ZnQW214X0YRGZckLga3iIw", 59.3067, 18.1567, now);
        insertLocation(SCHOOL, "School", "Griffelvägen 11, 131 40 Nacka, Sweden",
                "ChIJq3rNvGx4X0YR4bGGYEqrxRs", 59.3085, 18.1402, now);
    }

    private void insertLocation(String id, String name, String address, String placeId,
            double lat, double lng, LocalDateTime now) {
        jdbc.update("""
                INSERT INTO "Locations" ("id", "name", "address", "placeId", "lat", "lng", "userId",
                    "createdAt", "updatedAt")
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, id, name, address, placeId, lat, lng, USER_ID, now, now);
    }

    private void seedTravelTimes(LocalDateTime now) {
        travelPair(HOME, WORK, 35, 25, 20, now);
        travelPair(HOME, GYM, 12, 10, 8, now);
        travelPair(HOME, SCHOOL, 8, 6, 5, now);
        travelPair(WORK, GYM, 30, 22, 18, now);
    }

    private void travelPair(String a, String b, int rush, int regular, int night, LocalDateTime now) {
        insertTravelTime(a, b, rush, regular, night, now);
        insertTravelTime(b, a, rush, regular, night, now);
    }

    private void insertTravelTime(String from, String to, int rush, int regular, int night,
            LocalDateTime now) {
        jdbc.update("""
                INSERT INTO "TravelTimes" ("id", "fromLocationId", "toLocationId", "transportMode",
                    "googleRushHourMinutes", "googleRegularMinutes", "googleNightMinutes", "userId",
                    "createdAt", "updatedAt")
                VALUES (?, ?, ?, ?::"TransportMode", ?, ?, ?, ?, ?, ?)
                """, "seed-travel-" + from + "-" + to, from, to, "DRIVING", rush, regular, night,
                USER_ID, now, now);
    }

    /** Top-level categories are the user-facing roles; windows attach to the nested sub-categories. */
    private void seedCategories(LocalDateTime now) {
        insertCategory(PROFESSIONAL, "Professional", "#3B82F6", 0, false, null, null, now);
        insertCategory(FAMILY, "Family", "#DC2626", 1, false, null, null, now);
        insertCategory(HEALTH, "Health", "#16A34A", 2, false, null, null, now);
        insertCategory(DEEP_WORK, "Deep work", "#2563EB", 0, true, null, PROFESSIONAL, now);
        insertCategory(FITNESS, "Fitness", "#15803D", 0, true, GYM, HEALTH, now);

        for (int day = 1; day <= 5; day++) {
            insertWindow("seed-window-deep-work-" + day, day, "09:00", "12:00", DEEP_WORK);
        }
        for (int day : new int[] {1, 3, 5}) {
            insertWindow("seed-window-fitness-" + day, day, "17:30", "19:00", FITNESS);
        }
    }

    private void insertCategory(String id, String name, String color, int sortOrder,
            boolean useTimeWindows, String locationId, String parentId, LocalDateTime now) {
        jdbc.update("""
                INSERT INTO "Categories" ("id", "name", "color", "sortOrder", "useTimeWindows", "isStrict",
                    "confineToOwnWindows", "locationId", "parentId", "userId", "createdAt", "updatedAt")
                VALUES (?, ?, ?, ?, ?, false, false, ?, ?, ?, ?, ?)
                """, id, name, color, sortOrder, useTimeWindows, locationId, parentId, USER_ID, now, now);
    }

    private void insertWindow(String id, int day, String startTime, String endTime, String categoryId) {
        jdbc.update("""
                INSERT INTO "CategoryTimeWindows" ("id", "day", "startTime", "endTime", "categoryId", "userId")
                VALUES (?, ?, ?, ?, ?, ?)
                """, id, day, startTime, endTime, categoryId, USER_ID);
    }

    /** Sleep is one overnight block per day (the engine renders the midnight crossing itself). */
    private void seedTemplates(LocalDateTime now) {
        for (int day = 0; day <= 6; day++) {
            insertTemplate("seed-template-sleep-" + day, "Sleep", day, "23:00", 480, null, now);
        }
        for (int day = 1; day <= 5; day++) {
            insertTemplate("seed-template-morning-" + day, "Morning routine", day, "07:00", 45, HOME, now);
        }
    }

    private void insertTemplate(String id, String title, int day, String startTime, int duration,
            String locationId, LocalDateTime now) {
        jdbc.update("""
                INSERT INTO "EventTemplates" ("id", "title", "startDay", "startTime", "duration",
                    "locationId", "userId", "createdAt")
                VALUES (?, ?, ?::"WeekDayType", ?, ?, ?, ?, ?)
                """, id, title, WEEK_DAYS[day], startTime, duration, locationId, USER_ID, now);
    }

    private void seedPlanners(Instant now, LocalDateTime dbNow) {
        insertTree(Node.branch("Launch personal website",
                        Node.leaf("Choose a tech stack", 60),
                        Node.leaf("Design the layout", 90),
                        Node.branch("Build the landing page",
                                Node.leaf("Hero section", 60),
                                Node.leaf("Contact form", 45)),
                        Node.leaf("Deploy", 30)),
                "seed-goal-1", null, 0, "#60A5FA", PROFESSIONAL, deadline(now, 21), Lifecycle.ACTIVE, dbNow);
        insertTree(Node.branch("Spring garden overhaul",
                        Node.leaf("Clear the beds", 90),
                        Node.leaf("Buy soil and seeds", 45),
                        Node.leaf("Plant vegetables", 120)),
                "seed-goal-2", null, 0, "#F87171", FAMILY, deadline(now, 35), Lifecycle.ACTIVE, dbNow);

        insertPlanner("seed-recurring-1", "Weekly review", null, "task", 30, null, null, WEEKLY,
                "{\"days\":[0],\"ranges\":null}", 0, 5, "#60A5FA", null, false, PROFESSIONAL, dbNow);
        insertPlanner("seed-task-1", "Renew passport", null, "task", 60, deadline(now, 14), null, null,
                null, 0, 5, "#F59E0B", null, false, null, dbNow);
    }

    private void seedPlans(Instant now, LocalDateTime dbNow) {
        insertPlanner("seed-plan-1", "Dentist appointment", null, "plan", 60, null, starts(now, 3), null,
                null, 0, 4, "#F59E0B", null, false, null, dbNow);
        insertPlanner("seed-plan-2", "Team offsite", null, "plan", 240, null, starts(now, 10), null,
                null, 0, 4, "#60A5FA", WORK, false, PROFESSIONAL, dbNow);
        insertPlanner("seed-plan-3", "Family dinner", null, "plan", 120, null, starts(now, 2), WEEKLY,
                null, 0, 4, "#DC2626", null, false, FAMILY, dbNow);
    }

    /**
     * One item per lifecycle state and prompt, so a first sign-in shows every lifecycle feature. The titles
     * are ordinary ones: the app quotes them inside its own sentences, where a label reads as nonsense.
     * Every date is relative to the moment of seeding. The dashboard's bar says one thing
     * at a time: the six older unanswered placements ask for a catch-up first, then the postponed item asks to
     * be parked, then the paused item's reminder appears.
     */
    private void seedLifecycleScenarios(Instant now, LocalDateTime dbNow) {
        String ahead = deadline(now, 30);

        // The reminder day is today, so the bar offers Resume, remind later or Park it.
        // Only a goal that is under way can be paused, so one step is done and the other is still open.
        Lifecycle pausedWithReminder = Lifecycle.paused(iso(now.truncatedTo(ChronoUnit.DAYS)));
        String attic = "seed-lc-paused-reminder";
        Instant atticDoneStart = now.minus(3, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS);
        insertRow(attic + "-1", "Sort the old paperwork", attic, "task", 45, null, null, null, null, SORT_STEP,
                4, "#A78BFA", null, true, null, pausedWithReminder.forStep(), iso(atticDoneStart),
                iso(atticDoneStart.plus(45, ChronoUnit.MINUTES)), dbNow);
        insertRow(attic + "-2", "File the receipts", attic, "task", 30, null, null, null, null, 2 * SORT_STEP,
                4, "#A78BFA", null, true, null, pausedWithReminder.forStep(), null, null, dbNow);
        insertRow(attic, "Declutter the attic", null, "goal", 75, ahead, null, null, null, 0, 4, "#A78BFA",
                null, false, PROFESSIONAL, pausedWithReminder, null, null, dbNow);
        // A repeating item is the other thing that can be paused.
        insertRow("seed-lc-paused-plain", "Go for a morning run", null, "task", 40, null, null, DAILY, null,
                0, 4, "#A78BFA", null, false, null, Lifecycle.paused(null), null, null,
                DbTime.toDb(now.minus(10, ChronoUnit.DAYS)));

        insertTree(Node.branch("Learn Spanish",
                        Node.leaf("Collect ideas", 30),
                        Node.leaf("Pick a direction", 45)),
                "seed-lc-parked", null, 0, "#94A3B8", FAMILY, ahead, Lifecycle.parked(), dbNow);

        seedArchivedAsCompleted(now, dbNow, ahead);
        insertTree(Node.branch("Take the evening course",
                        Node.leaf("Research the course", 60),
                        Node.leaf("Sign up", 20)),
                "seed-lc-archived-let-go", null, 0, "#94A3B8", PROFESSIONAL, ahead,
                Lifecycle.archived("LET_GO"), dbNow);

        insertTree(Node.branch("Write the short story",
                        Node.leaf("Draft the outline", 45),
                        Node.leaf("Write the first page", 60)),
                "seed-lc-trash-goal", null, 0, "#F87171", PROFESSIONAL, ahead,
                Lifecycle.trashed(iso(now.minus(1, ChronoUnit.DAYS))), dbNow);

        insertTree(Node.branch("Repaint the hallway",
                        Node.leaf("Buy the paint", 45),
                        Node.leaf("Tape the edges", 30),
                        Node.leaf("Sand the door", 30)),
                "seed-lc-trash-step", null, 0, "#34D399", FAMILY, ahead, Lifecycle.ACTIVE, dbNow);
        jdbc.update("""
                UPDATE "Planners" SET "lifecycleState" = 'TRASHED', "trashedAt" = ? WHERE "id" = ?
                """, iso(now.minus(2, ChronoUnit.DAYS)), "seed-lc-trash-step-3");

        // Thirty days of retention minus one: the next load's purge still leaves it.
        insertRow("seed-lc-trash-expiring", "Old gym membership notes", null, "task", 30, null, null, null,
                null, 0, 4, "#F87171", null, false, null,
                Lifecycle.trashed(iso(now.minus(29, ChronoUnit.DAYS))), null, null, dbNow);

        insertRow("seed-lc-park-prompt", "Renew the passport", null, "task", 60, null, null,
                null, null, 0, 4, "#F59E0B", null, false, null, Lifecycle.postponed(3), null, null, dbNow);

        // A past placement of an uncompleted task is what the Agenda lists. The web regenerates the
        // engine output on its first load and keeps every past placement of such a task, so these rows
        // outlast it.
        String[] agenda = {"Reply to the landlord", "Book the car service", "Order the birthday gift"};
        Instant[] agendaEnds = {now.minus(2, ChronoUnit.HOURS), now.minus(1, ChronoUnit.DAYS),
                now.minus(2, ChronoUnit.DAYS)};
        for (int i = 0; i < agenda.length; i++) {
            String id = "seed-lc-agenda-" + (i + 1);
            insertRow(id, agenda[i], null, "task", 30, null, null, null, null, 0, 4, "#60A5FA", null, false,
                    null, Lifecycle.ACTIVE, null, null, dbNow);
            insertPlacement(id, agenda[i], "task", agendaEnds[i], 30, "#60A5FA", dbNow);
        }

        for (int i = 0; i < CATCH_UP_TITLES.length; i++) {
            String id = "seed-lc-catch-up-" + (i + 1);
            String title = CATCH_UP_TITLES[i];
            insertRow(id, title, null, "task", 30, null, null, null, null, 0, 4, "#60A5FA", null, false, null,
                    Lifecycle.ACTIVE, null, null, dbNow);
            insertPlacement(id, title, "task", now.minus(i + 5, ChronoUnit.DAYS), 30, "#60A5FA", dbNow);
        }

        seedRepeatingOccurrence(now, dbNow);
        seedColdLoadGuard(now, dbNow);
    }

    /**
     * A goal whose steps were all completed in the past, in the Archive as COMPLETED. The goal carries its
     * own completion (the coupling completes a goal from its steps), so neither the completion coupling nor
     * the load sweep has anything left to do with it. Its window is the last step's: the calendar draws a
     * completed goal as one block over that window, so one spanning both steps would cover a whole day.
     */
    private void seedArchivedAsCompleted(Instant now, LocalDateTime dbNow, String deadline) {
        Lifecycle archived = Lifecycle.archived("COMPLETED");
        Instant firstStart = now.minus(6, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS);
        Instant firstEnd = firstStart.plus(60, ChronoUnit.MINUTES);
        Instant secondStart = now.minus(5, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS);
        Instant secondEnd = secondStart.plus(30, ChronoUnit.MINUTES);
        String id = "seed-lc-archived-completed";
        insertRow(id + "-1", "Book the venue", id, "task", 60, null, null, null, null, SORT_STEP, 4, "#34D399",
                null, true, null, archived.forStep(), iso(firstStart), iso(firstEnd), dbNow);
        insertRow(id + "-2", "Send the invitations", id, "task", 30, null, null, null, null, 2 * SORT_STEP, 4,
                "#34D399", null, true, null, archived.forStep(), iso(secondStart), iso(secondEnd), dbNow);
        insertRow(id, "Plan the summer party", null, "goal", 90, deadline, null, null, null, 0, 4, "#34D399",
                null, false, PROFESSIONAL, archived, iso(secondStart), iso(secondEnd), dbNow);
    }

    /**
     * A daily item whose period yesterday ended without an answer: Drop skips that one period instead of
     * trashing the item. An occurrence is keyed by the local day it belongs to and the web regenerates the
     * engine output without a past occurrence, so this row lasts until the first regeneration the user
     * triggers by answering something.
     */
    private void seedRepeatingOccurrence(Instant now, LocalDateTime dbNow) {
        String id = "seed-lc-repeating";
        String title = "Stretch for ten minutes";
        insertRow(id, title, null, "task", 30, null, null, DAILY, null, 0, 4, "#2DD4BF", null, false, null,
                Lifecycle.ACTIVE, null, null, DbTime.toDb(now.minus(10, ChronoUnit.DAYS)));
        String key = DAY_KEY.format(now.minus(1, ChronoUnit.DAYS)) + "T00:00";
        insertPlacement(id + "|" + key, title, "task", now.minus(1, ChronoUnit.DAYS), 30, "#2DD4BF", dbNow);
    }

    /**
     * The web regenerates the engine output on a cold load only when it holds no category or travel events at
     * all. One future window occurrence keeps that first regeneration from running, so the repeating
     * occurrence above is still on the Agenda when the user first looks.
     */
    private void seedColdLoadGuard(Instant now, LocalDateTime dbNow) {
        Instant day = now.plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.DAYS);
        while (day.atOffset(ZoneOffset.UTC).getDayOfWeek().getValue() > 5) {
            day = day.plus(1, ChronoUnit.DAYS);
        }
        int weekday = day.atOffset(ZoneOffset.UTC).getDayOfWeek().getValue();
        jdbc.update("""
                INSERT INTO "CategoryEvents" ("id", "start", "end", "categoryTimeWindowId", "categoryId",
                    "userId", "createdAt", "updatedAt")
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, "seed-window-deep-work-" + weekday + "|" + DAY_KEY.format(day),
                iso(day.plus(9, ChronoUnit.HOURS)), iso(day.plus(12, ChronoUnit.HOURS)),
                "seed-window-deep-work-" + weekday, DEEP_WORK, USER_ID, dbNow, dbNow);
    }

    /** A scheduled block the engine placed and the user never answered, in the shape its output stores. */
    private void insertPlacement(String eventId, String title, String plannerType, Instant end,
            int minutes, String color, LocalDateTime dbNow) {
        jdbc.update("""
                INSERT INTO "SimpleEvents" ("id", "title", "start", "end", "userId", "backgroundColor",
                    "borderColor", "createdAt", "updatedAt")
                VALUES (?, ?, ?, ?, ?, ?, 'transparent', ?, ?)
                """, eventId, title, DbTime.toDb(end.minus(minutes, ChronoUnit.MINUTES)), DbTime.toDb(end),
                USER_ID, color, dbNow, dbNow);
        jdbc.update("""
                INSERT INTO "EventExtendedProps" ("id", "plannerType", "eventType", "eventId")
                VALUES (?, ?::"PlannerType", 'planner'::"EventType", ?)
                """, "seed-ext-" + eventId, plannerType, eventId);
    }

    private static String iso(Instant instant) {
        return ISO_MILLIS.format(instant);
    }

    private static String deadline(Instant now, int days) {
        return ISO_MILLIS.format(now.plus(days, ChronoUnit.DAYS));
    }

    /** A clean on-the-hour anchor, so demo plans do not start mid-minute. */
    private static String starts(Instant now, int days) {
        return ISO_MILLIS.format(now.plus(days, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS));
    }

    private record Node(String title, int duration, List<Node> children) {

        static Node leaf(String title, int duration) {
            return new Node(title, duration, List.of());
        }

        static Node branch(String title, Node... children) {
            return new Node(title, 0, List.of(children));
        }
    }

    /**
     * Children before their parent (parentId has no DB foreign key), each branch's duration the rolled-up
     * sum of its leaves — the retired TS generator's conventions. categoryId and a deadline ride the root
     * only; descendants inherit both by parent-chain walk. The lifecycle stamp follows a transition's own
     * rule: every row carries the state and the shared trashedAt, the root alone the reminder, the archive
     * reason and the postpone count.
     */
    private int insertTree(Node node, String id, String parentId, int siblingIndex, String color,
            String categoryId, String deadline, Lifecycle life, LocalDateTime now) {
        int childSum = 0;
        for (int i = 0; i < node.children().size(); i++) {
            childSum += insertTree(node.children().get(i), id + "-" + (i + 1), id, i, color, null, null,
                    life.forStep(), now);
        }
        boolean leaf = node.children().isEmpty();
        boolean root = parentId == null;
        int duration = leaf ? node.duration() : childSum;
        insertRow(id, node.title(), parentId, leaf ? "task" : "goal", duration, deadline, null, null, null,
                root ? 0 : (siblingIndex + 1) * SORT_STEP, 4, color, null, !root, categoryId, life, null, null,
                now);
        return duration;
    }

    private void insertPlanner(String id, String title, String parentId, String plannerType, int duration,
            String deadline, String starts, String recurrence, String allowedTimes, double sortOrder,
            int priority, String color, String locationId, boolean useParentLocation, String categoryId,
            LocalDateTime now) {
        insertRow(id, title, parentId, plannerType, duration, deadline, starts, recurrence, allowedTimes,
                sortOrder, priority, color, locationId, useParentLocation, categoryId, Lifecycle.ACTIVE, null,
                null, now);
    }

    private void insertRow(String id, String title, String parentId, String plannerType, int duration,
            String deadline, String starts, String recurrence, String allowedTimes, double sortOrder,
            int priority, String color, String locationId, boolean useParentLocation, String categoryId,
            Lifecycle life, String completedStart, String completedEnd, LocalDateTime createdAt) {
        plannerRows++;
        jdbc.update("""
                INSERT INTO "Planners" ("id", "title", "parentId", "plannerType", "isReady", "isTriaged",
                    "lifecycleState", "archivedReason", "pausedRemindAt", "trashedAt", "postponeCount",
                    "duration", "deadline", "starts", "recurrence", "allowedTimes", "sortOrder", "priority",
                    "userId", "color", "locationId", "useParentLocation", "categoryId", "completedStartTime",
                    "completedEndTime", "createdAt")
                VALUES (?, ?, ?, ?::"PlannerType", true, true, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                    ?, ?, ?)
                """, id, title, parentId, plannerType, life.state(), life.archivedReason(),
                life.pausedRemindAt(), life.trashedAt(), life.postponeCount(), duration, deadline, starts,
                recurrence, allowedTimes, sortOrder, priority, USER_ID, color, locationId, useParentLocation,
                categoryId, completedStart, completedEnd, createdAt);
    }

    /** The lifecycle columns of one row, as the transition that put it there would have stamped them. */
    private record Lifecycle(String state, String archivedReason, String pausedRemindAt, String trashedAt,
            int postponeCount) {

        static final Lifecycle ACTIVE = new Lifecycle("ACTIVE", null, null, null, 0);

        static Lifecycle paused(String remindAt) {
            return new Lifecycle("PAUSED", null, remindAt, null, 0);
        }

        static Lifecycle parked() {
            return new Lifecycle("PARKED", null, null, null, 0);
        }

        static Lifecycle archived(String reason) {
            return new Lifecycle("ARCHIVED", reason, null, null, 0);
        }

        static Lifecycle trashed(String trashedAt) {
            return new Lifecycle("TRASHED", null, null, trashedAt, 0);
        }

        static Lifecycle postponed(int count) {
            return new Lifecycle("ACTIVE", null, null, null, count);
        }

        /** A step carries the state and the Trash stamp, never the root-only fields. */
        Lifecycle forStep() {
            return new Lifecycle(state, null, null, trashedAt, 0);
        }
    }
}
