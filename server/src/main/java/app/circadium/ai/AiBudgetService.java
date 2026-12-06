package app.circadium.ai;

import app.circadium.persistence.DbTime;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * The per-user daily budget and the app-wide monthly ceiling, both in {@link TokenUsage} units over UTC
 * days and months. The check runs before a stream and the record after it, each a single statement, so no
 * database connection is held while a stream is open. A request is refused once a budget is spent, which
 * lets the last request before the line overshoot it; the per-user stream cap bounds by how much.
 */
@Slf4j
@Service
@RequiredArgsConstructor
class AiBudgetService {

    private final JdbcTemplate jdbcTemplate;
    private final AiProperties properties;
    private final Clock clock;

    /**
     * The monthly ceiling is checked first: when both are spent, midnight would not bring the assistant
     * back, so "unavailable" is the truthful answer.
     */
    void check(String userId, Instant startedAt) {
        LocalDate day = utcDay(startedAt);
        Spend spend = jdbcTemplate.queryForObject(
                "SELECT (SELECT \"units\" FROM \"ai_usage_monthly\" WHERE \"month\" = ?) AS \"monthly\","
                        + " (SELECT \"units\" FROM \"ai_usage_daily\" WHERE \"userId\" = ? AND \"day\" = ?)"
                        + " AS \"daily\"",
                (rs, rowNum) -> new Spend(rs.getLong("monthly"), rs.getLong("daily")),
                day.withDayOfMonth(1), userId, day);
        if (spend.monthly() >= properties.globalMonthlyUnits()) {
            throw AiRefusal.globalBudget();
        }
        if (spend.daily() >= properties.userDailyUnits()) {
            throw AiRefusal.userBudget(day.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant());
        }
    }

    /**
     * Adds one stream's usage to the day it started on and to that month. Two statements, the monthly one
     * first: if the account was deleted mid-stream its daily row cannot be written, and the app-wide total
     * must count the spend regardless. A failure here is logged, never raised, since the response is
     * already sent.
     */
    void record(String userId, Instant startedAt, TokenUsage usage, long units) {
        LocalDate day = utcDay(startedAt);
        Instant now = DbTime.now(clock);
        try {
            jdbcTemplate.update("INSERT INTO \"ai_usage_monthly\" (\"month\", \"units\", \"requests\", \"updatedAt\")"
                            + " VALUES (?, ?, 1, ?) ON CONFLICT (\"month\") DO UPDATE SET"
                            + " \"units\" = \"ai_usage_monthly\".\"units\" + EXCLUDED.\"units\","
                            + " \"requests\" = \"ai_usage_monthly\".\"requests\" + 1,"
                            + " \"updatedAt\" = EXCLUDED.\"updatedAt\"",
                    day.withDayOfMonth(1), units, DbTime.toDb(now));
        } catch (DataAccessException e) {
            log.error("Could not record {} assistant units in the monthly total", units, e);
        }
        try {
            jdbcTemplate.update("INSERT INTO \"ai_usage_daily\" (\"userId\", \"day\", \"units\", \"requests\","
                            + " \"inputTokens\", \"cacheWriteTokens\", \"cacheReadTokens\", \"outputTokens\","
                            + " \"updatedAt\")"
                            + " SELECT ?, ?, ?, 1, ?, ?, ?, ?, ? WHERE EXISTS"
                            + " (SELECT 1 FROM \"users\" WHERE \"id\" = ?)"
                            + " ON CONFLICT (\"userId\", \"day\") DO UPDATE SET"
                            + " \"units\" = \"ai_usage_daily\".\"units\" + EXCLUDED.\"units\","
                            + " \"requests\" = \"ai_usage_daily\".\"requests\" + 1,"
                            + " \"inputTokens\" = \"ai_usage_daily\".\"inputTokens\" + EXCLUDED.\"inputTokens\","
                            + " \"cacheWriteTokens\" = \"ai_usage_daily\".\"cacheWriteTokens\""
                            + " + EXCLUDED.\"cacheWriteTokens\","
                            + " \"cacheReadTokens\" = \"ai_usage_daily\".\"cacheReadTokens\""
                            + " + EXCLUDED.\"cacheReadTokens\","
                            + " \"outputTokens\" = \"ai_usage_daily\".\"outputTokens\" + EXCLUDED.\"outputTokens\","
                            + " \"updatedAt\" = EXCLUDED.\"updatedAt\"",
                    userId, day, units, usage.inputTokens(), usage.cacheWriteTokens(), usage.cacheReadTokens(),
                    usage.outputTokens(), DbTime.toDb(now), userId);
        } catch (DataAccessException e) {
            // The account can be deleted between the EXISTS and the foreign-key check.
            log.warn("Could not record {} assistant units for user {}", units, userId, e);
        }
    }

    private static LocalDate utcDay(Instant instant) {
        return LocalDate.ofInstant(instant, ZoneOffset.UTC);
    }

    private record Spend(long monthly, long daily) {
    }
}
