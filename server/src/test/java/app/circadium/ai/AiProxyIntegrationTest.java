package app.circadium.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import app.circadium.TestcontainersConfiguration;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.json.JsonMapper;

/**
 * The assistant proxy against the fake upstream: the stream relayed byte for byte and metered, every
 * refusal in the contract's table in its order, upstream errors relayed or mapped, the budgets, and CORS.
 * No path here may move {@code users.dataVersion}.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class AiProxyIntegrationTest {

    private static final AtomicInteger NEXT_USER = new AtomicInteger();
    private static final String WEB_ORIGIN = "http://localhost:3000";
    private static final JsonMapper JSON = JsonMapper.builder().build();

    /** The engine's request shape: what runAssistantTurn.ts passes plus the SDK's stream flag. */
    private static final String BODY = """
            {"model":"claude-sonnet-5","max_tokens":16000,"output_config":{"effort":"medium"},
             "system":[{"type":"text","text":"You plan the user's week.","cache_control":{"type":"ephemeral"}}],
             "messages":[{"role":"user","content":[{"type":"text","text":"Move my review to Thursday"}]}],
             "tools":[{"name":"update_items","description":"Edit items",
                       "input_schema":{"type":"object","properties":{"edits":{"type":"array"}}}}],
             "stream":true}
            """;

    @Autowired
    MockMvc mockMvc;

    @Autowired
    JdbcTemplate jdbcTemplate;

    @Autowired
    FakeAnthropicUpstream upstream;

    @Autowired
    AiThrottle throttle;

    @Autowired
    AiProperties properties;

    /** Fresh ids per test: the throttle is in memory and outlives a test. */
    private String user;
    private String other;

    @BeforeEach
    void seed() {
        upstream.reset();
        user = "ai-proxy-user-" + NEXT_USER.incrementAndGet();
        other = "ai-proxy-other-" + NEXT_USER.get();
        seedUser(user, "'MANAGED'");
        seedUser(other, "'MANAGED'");
    }

    @AfterEach
    void cleanUp() {
        jdbcTemplate.update("DELETE FROM \"users\" WHERE \"id\" IN (?, ?)", user, other);
        upstream.reset();
    }

    @Test
    void aRecordedStreamPassesThroughUnchangedAndIsMetered() throws Exception {
        byte[] recorded = recordedStream();
        upstream.stream(recorded);
        long monthlyBefore = monthlyUnits();

        MockHttpServletResponse response = proxy(user, BODY)
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_TYPE, MediaType.TEXT_EVENT_STREAM_VALUE))
                .andReturn().getResponse();

        assertThat(response.getContentAsByteArray()).isEqualTo(recorded);
        assertThat(upstream.requests).hasSize(1);
        assertThat(JSON.readTree(upstream.requests.getFirst())).isEqualTo(JSON.readTree(BODY));

        // 1200 + 1.25 * 300 + 0.1 * 5000 + 5 * 87, at Sonnet's multiplier of 1.
        Map<String, Object> usage = dailyRow(user);
        assertThat(usage).containsEntry("units", 2510L).containsEntry("requests", 1)
                .containsEntry("inputTokens", 1200L).containsEntry("cacheWriteTokens", 300L)
                .containsEntry("cacheReadTokens", 5000L).containsEntry("outputTokens", 87L);
        assertThat(monthlyUnits() - monthlyBefore).isEqualTo(2510L);
        assertThat(dataVersion(user)).isEqualTo(3);
    }

    @Test
    void theModelMultiplierScalesTheUnitsAndUsageAccumulatesOverTheDay() throws Exception {
        upstream.streamEveryTime(recordedStream());

        proxy(user, BODY.replace("claude-sonnet-5", "claude-opus-4-8")).andExpect(status().isOk());
        assertThat(dailyRow(user)).containsEntry("units", 4192L);

        proxy(user, BODY).andExpect(status().isOk());
        assertThat(dailyRow(user)).containsEntry("units", 4192L + 2510L).containsEntry("requests", 2)
                .containsEntry("outputTokens", 174L);
    }

    @Test
    void anAccessTokenIsRequired() throws Exception {
        mockMvc.perform(post("/ai/v1/messages").contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isUnauthorized());
        assertThat(upstream.requests).isEmpty();
    }

    @Test
    void anAccountWhoseAssistantIsNotOnIsRefused() throws Exception {
        upstream.streamEveryTime(recordedStream());
        for (String mode : List.of("'OFF'", "NULL")) {
            jdbcTemplate.update("UPDATE \"users\" SET \"ai_mode\" = " + mode + " WHERE \"id\" = ?", user);
            expectRefusal(proxy(user, BODY), 403, "ai_disabled");
        }
        // Before anything else: even a body that would fail validation is answered ai_disabled.
        expectRefusal(proxy(user, "not json"), 403, "ai_disabled");
        assertThat(upstream.requests).isEmpty();
        assertThat(dataVersion(user)).isEqualTo(3);
    }

    @Test
    void aDeploymentWithoutAKeyAnswers503() throws Exception {
        upstream.configured = false;
        expectRefusal(proxy(user, BODY), 503, "ai_not_configured");
        // A client that only accepts an event stream still gets a readable refusal.
        expectRefusal(mockMvc.perform(post("/ai/v1/messages").with(asUser(user))
                .header(HttpHeaders.ACCEPT, MediaType.TEXT_EVENT_STREAM_VALUE)
                .contentType(MediaType.APPLICATION_JSON).content(BODY)), 503, "ai_not_configured");
        assertThat(upstream.requests).isEmpty();
    }

    @Test
    void invalidBodiesAreRefusedBeforeAnythingIsSpent() throws Exception {
        upstream.streamEveryTime(recordedStream());
        List<String> invalid = new ArrayList<>(List.of(
                "not json",
                "[]",
                BODY + " {}",
                BODY.replace("\"stream\":true", "\"stream\":false"),
                BODY.replace(",\n \"stream\":true", ""),
                BODY.replace("\"stream\":true", "\"stream\":\"true\""),
                BODY.replace("claude-sonnet-5", "claude-haiku-4-5"),
                BODY.replace("\"max_tokens\":16000", "\"max_tokens\":16001"),
                BODY.replace("\"max_tokens\":16000", "\"max_tokens\":0"),
                BODY.replace("\"max_tokens\":16000", "\"max_tokens\":1.5"),
                BODY.replace("\"max_tokens\":16000,", ""),
                BODY.replace("\"stream\":true", "\"stream\":true,\"thinking\":{\"type\":\"enabled\"}"),
                BODY.replace("\"stream\":true", "\"stream\":true,\"tool_choice\":{\"type\":\"any\"}"),
                BODY.replace("\"stream\":true", "\"stream\":true,\"model\":\"claude-opus-4-8\""),
                BODY.replace("\"tools\":[", "\"tools\":[{\"type\":\"web_search_20250305\",\"name\":\"web_search\"},"),
                BODY.replace("\"tools\":[", "\"tools\":[{\"type\":\"code_execution_20250825\",\"name\":\"x\"},"),
                BODY.replace("\"tools\":[", "\"tools\":[{\"type\":null,\"name\":\"x\"},"),
                BODY.replace("\"tools\":[", "\"tools\":[\"web_search\",")));
        for (String body : invalid) {
            expectRefusal(proxy(user, body), 400, "ai_invalid_request");
        }
        assertThat(upstream.requests).isEmpty();
        assertThat(dailyRow(user)).isEmpty();

        // A client tool may still say so explicitly.
        proxy(user, BODY.replace("{\"name\":\"update_items\"", "{\"type\":\"custom\",\"name\":\"update_items\""))
                .andExpect(status().isOk());
        assertThat(upstream.requests).hasSize(1);
        assertThat(dataVersion(user)).isEqualTo(3);
    }

    @Test
    void aBodyOverTheSizeCapAnswers413() throws Exception {
        String padding = "x".repeat((int) properties.maxRequestSize().toBytes());
        expectRefusal(proxy(user, BODY.replace("Move my review to Thursday", padding)), 413,
                "ai_request_too_large");
        assertThat(upstream.requests).isEmpty();
    }

    @Test
    void theConcurrentStreamCapAndTheRequestWindowThrottle() throws Exception {
        upstream.streamEveryTime(recordedStream());
        AiThrottle.Permit first = throttle.acquire(user);
        AiThrottle.Permit second = throttle.acquire(user);
        expectRefusal(proxy(user, BODY), 429, "ai_rate_limited");
        proxy(other, BODY).andExpect(status().isOk());
        first.close();
        second.close();
        proxy(user, BODY).andExpect(status().isOk());

        // Four attempts above have counted toward this minute's window already, the refused one included.
        for (int i = 4; i < properties.requestsPerMinute(); i++) {
            throttle.acquire(user).close();
        }
        expectRefusal(proxy(user, BODY), 429, "ai_rate_limited");
        assertThat(dailyRow(user)).containsEntry("requests", 1);
    }

    @Test
    void aSpentDailyBudgetIsRefusedUntilMidnight() throws Exception {
        upstream.streamEveryTime(recordedStream());
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        // Yesterday's spend does not count today.
        insertDaily(user, today.minusDays(1), properties.userDailyUnits() * 2);
        proxy(user, BODY).andExpect(status().isOk());

        jdbcTemplate.update("UPDATE \"ai_usage_daily\" SET \"units\" = ? WHERE \"userId\" = ? AND \"day\" = ?",
                properties.userDailyUnits(), user, today);
        expectRefusal(proxy(user, BODY), 429, "ai_budget_user")
                .andExpect(jsonPath("$.resetsAt").value(today.plusDays(1).atStartOfDay(ZoneOffset.UTC)
                        .toInstant().toString()));
        assertThat(upstream.requests).hasSize(1);
        proxy(other, BODY).andExpect(status().isOk());
    }

    @Test
    void theLastRequestBeforeTheLineMayOvershootIt() throws Exception {
        upstream.streamEveryTime(recordedStream());
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        insertDaily(user, today, properties.userDailyUnits() - 1);

        proxy(user, BODY).andExpect(status().isOk());
        assertThat(dailyRow(user)).containsEntry("units", properties.userDailyUnits() - 1 + 2510);
        expectRefusal(proxy(user, BODY), 429, "ai_budget_user");
        assertThat(dataVersion(user)).isEqualTo(3);
    }

    @Test
    void aReachedMonthlyCeilingRefusesEveryone() throws Exception {
        upstream.streamEveryTime(recordedStream());
        long before = monthlyUnits();
        setMonthlyUnits(properties.globalMonthlyUnits());
        try {
            expectRefusal(proxy(user, BODY), 429, "ai_budget_global");
            expectRefusal(proxy(other, BODY), 429, "ai_budget_global");
            assertThat(upstream.requests).isEmpty();
        } finally {
            setMonthlyUnits(before);
        }
    }

    @Test
    void theMonthlyTotalOutlivesTheAccount() throws Exception {
        upstream.streamEveryTime(recordedStream());
        long before = monthlyUnits();
        proxy(user, BODY).andExpect(status().isOk());

        jdbcTemplate.update("DELETE FROM \"users\" WHERE \"id\" = ?", user);

        assertThat(dailyRow(user)).isEmpty();
        assertThat(monthlyUnits() - before).isEqualTo(2510L);
    }

    @Test
    void anUpstreamKeyRejectionIsABadGatewayNeverA401() throws Exception {
        for (int status : new int[] {401, 403}) {
            upstream.error(status, "{\"type\":\"error\",\"error\":{\"type\":\"authentication_error\","
                    + "\"message\":\"invalid x-api-key\"}}", Map.of("content-type", "application/json"));
            expectRefusal(proxy(user, BODY), 502, "ai_upstream_auth");
        }
        assertThat(dailyRow(user)).isEmpty();
    }

    @Test
    void upstreamErrorsPassThroughWithTheirStatusBodyAndRetryHeaders() throws Exception {
        String overloaded = "{\"type\":\"error\",\"error\":{\"type\":\"overloaded_error\",\"message\":\"Overloaded\"},"
                + "\"request_id\":\"req_011\"}";
        upstream.error(529, overloaded, Map.of("content-type", "application/json", "x-should-retry", "true",
                "retry-after", "3"));
        proxy(user, BODY)
                .andExpect(status().is(529))
                .andExpect(content().json(overloaded, true))
                .andExpect(header().string("x-should-retry", "true"))
                .andExpect(header().string(HttpHeaders.RETRY_AFTER, "3"));

        String rateLimited = "{\"type\":\"error\",\"error\":{\"type\":\"rate_limit_error\",\"message\":\"Slow down\"}}";
        upstream.error(429, rateLimited, Map.of("content-type", "application/json"));
        proxy(user, BODY)
                .andExpect(status().isTooManyRequests())
                .andExpect(content().json(rateLimited, true))
                .andExpect(header().doesNotExist("x-should-retry"));

        assertThat(dailyRow(user)).isEmpty();
        assertThat(dataVersion(user)).isEqualTo(3);
    }

    @Test
    void anUnreachableUpstreamIsABadGateway() throws Exception {
        upstream.unreachable();
        expectRefusal(proxy(user, BODY), 502, "ai_upstream_unavailable");
        assertThat(dailyRow(user)).isEmpty();
    }

    @Test
    void aStreamCutOffUpstreamEndsWithAnErrorEventAndRecordsWhatWasSeen() throws Exception {
        String recorded = new String(recordedStream(), StandardCharsets.UTF_8);
        String head = recorded.substring(0, recorded.indexOf("event: content_block_stop"));
        upstream.stream(head, new IOException("Connection reset"));

        String body = proxy(user, BODY).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);

        assertThat(body).startsWith(head).endsWith("event: error\ndata: {\"type\":\"error\",\"error\":"
                + "{\"type\":\"api_error\",\"message\":\"The assistant's response was interrupted.\"}}\n\n");
        // message_start's input side and its provisional output count of 1.
        assertThat(dailyRow(user)).containsEntry("units", 1200L + 375L + 500L + 5L)
                .containsEntry("outputTokens", 1L);
    }

    @Test
    void theWebOriginMayCallWithCredentialsAndReadTheRetryHeader() throws Exception {
        mockMvc.perform(options("/ai/v1/messages")
                        .header(HttpHeaders.ORIGIN, WEB_ORIGIN)
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, WEB_ORIGIN))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"));

        upstream.configured = false;
        mockMvc.perform(post("/ai/v1/messages").with(asUser(user))
                        .header(HttpHeaders.ORIGIN, WEB_ORIGIN)
                        .header(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE)
                        .contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isServiceUnavailable())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, WEB_ORIGIN))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"))
                .andExpect(header().stringValues(HttpHeaders.ACCESS_CONTROL_EXPOSE_HEADERS,
                        hasItem(containsString("x-should-retry"))));

        upstream.configured = true;
        upstream.streamEveryTime(recordedStream());
        mockMvc.perform(post("/ai/v1/messages").with(asUser(user))
                        .header(HttpHeaders.ORIGIN, WEB_ORIGIN)
                        .contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, WEB_ORIGIN));
    }

    private ResultActions proxy(String userId, String body) throws Exception {
        return mockMvc.perform(post("/ai/v1/messages").with(asUser(userId))
                .header(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private static ResultActions expectRefusal(ResultActions result, int status, String code) throws Exception {
        return result.andExpect(status().is(status))
                .andExpect(jsonPath("$.code").value(code))
                .andExpect(header().string("x-should-retry", "false"));
    }

    private void seedUser(String id, String mode) {
        jdbcTemplate.update("INSERT INTO \"users\" (\"id\", \"email\", \"ai_mode\", \"ai_model\", \"dataVersion\") "
                + "VALUES (?, ?, " + mode + "::\"AiMode\", 'claude-sonnet-5', 3)", id, id + "@example.test");
    }

    private void insertDaily(String userId, LocalDate day, long units) {
        jdbcTemplate.update("INSERT INTO \"ai_usage_daily\" (\"userId\", \"day\", \"units\", \"updatedAt\") "
                + "VALUES (?, ?, ?, now())", userId, day, units);
    }

    private Map<String, Object> dailyRow(String userId) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT \"units\", \"requests\", "
                + "\"inputTokens\", \"cacheWriteTokens\", \"cacheReadTokens\", \"outputTokens\" "
                + "FROM \"ai_usage_daily\" WHERE \"userId\" = ? AND \"day\" = ?", userId,
                LocalDate.now(ZoneOffset.UTC));
        return rows.isEmpty() ? Map.of() : rows.getFirst();
    }

    private long monthlyUnits() {
        List<Long> units = jdbcTemplate.queryForList("SELECT \"units\" FROM \"ai_usage_monthly\" WHERE \"month\" = ?",
                Long.class, LocalDate.now(ZoneOffset.UTC).withDayOfMonth(1));
        return units.isEmpty() ? 0 : units.getFirst();
    }

    private void setMonthlyUnits(long units) {
        jdbcTemplate.update("INSERT INTO \"ai_usage_monthly\" (\"month\", \"units\", \"updatedAt\") VALUES (?, ?, now()) "
                + "ON CONFLICT (\"month\") DO UPDATE SET \"units\" = EXCLUDED.\"units\"",
                LocalDate.now(ZoneOffset.UTC).withDayOfMonth(1), units);
    }

    private int dataVersion(String userId) {
        return jdbcTemplate.queryForObject("SELECT \"dataVersion\" FROM \"users\" WHERE \"id\" = ?",
                Integer.class, userId);
    }

    private static byte[] recordedStream() throws IOException {
        return new ClassPathResource("ai/recorded-stream.sse").getContentAsByteArray();
    }

    private static RequestPostProcessor asUser(String userId) {
        return jwt().jwt(token -> token.subject(userId));
    }
}
