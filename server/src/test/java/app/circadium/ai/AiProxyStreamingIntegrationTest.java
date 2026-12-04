package app.circadium.ai;

import static org.assertj.core.api.Assertions.assertThat;

import app.circadium.TestcontainersConfiguration;
import app.circadium.ai.FakeAnthropicUpstream.ScriptedStream;
import app.circadium.auth.TokenService;
import app.circadium.persistence.repository.UserRepository;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;

/**
 * What MockMvc cannot show, over a real port: the stream reaches the client chunk by chunk (each read
 * arrives while the upstream is still holding the next one back), Tomcat's gzip leaves it alone, and a
 * client that hangs up cancels the upstream request. The context is closed afterwards, as in
 * {@code ResponseCompressionIntegrationTest}.
 */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@DirtiesContext
@Import(TestcontainersConfiguration.class)
class AiProxyStreamingIntegrationTest {

    private static final String USER = "ai-streaming-user";

    private static final String BODY = "{\"model\":\"claude-sonnet-5\",\"max_tokens\":1024,"
            + "\"messages\":[{\"role\":\"user\",\"content\":\"Plan my week\"}],\"stream\":true}";

    private static final String MESSAGE_START = "event: message_start\ndata: {\"type\":\"message_start\","
            + "\"message\":{\"id\":\"msg_1\",\"type\":\"message\",\"role\":\"assistant\",\"content\":[],"
            + "\"model\":\"claude-sonnet-5\",\"usage\":{\"input_tokens\":40,\"cache_creation_input_tokens\":0,"
            + "\"cache_read_input_tokens\":0,\"output_tokens\":1}}}\n\n";

    private static final String REST = "event: content_block_start\ndata: {\"type\":\"content_block_start\","
            + "\"index\":0,\"content_block\":{\"type\":\"text\",\"text\":\"\"}}\n\n"
            + "event: content_block_delta\ndata: {\"type\":\"content_block_delta\",\"index\":0,"
            + "\"delta\":{\"type\":\"text_delta\",\"text\":\"Done.\"}}\n\n"
            + "event: content_block_stop\ndata: {\"type\":\"content_block_stop\",\"index\":0}\n\n"
            + "event: message_delta\ndata: {\"type\":\"message_delta\",\"delta\":{\"stop_reason\":\"end_turn\"},"
            + "\"usage\":{\"output_tokens\":3}}\n\n"
            + "event: message_stop\ndata: {\"type\":\"message_stop\"}\n\n";

    /** HTTP/1.1, so the client does not try an h2c upgrade on the plain-HTTP port. */
    private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();

    @LocalServerPort
    int port;

    @Autowired
    TokenService tokenService;

    @Autowired
    UserRepository userRepository;

    @Autowired
    JdbcTemplate jdbcTemplate;

    @Autowired
    FakeAnthropicUpstream upstream;

    @BeforeEach
    void seed() {
        upstream.reset();
        jdbcTemplate.update("INSERT INTO \"users\" (\"id\", \"email\", \"ai_mode\", \"dataVersion\") "
                + "VALUES (?, ?, 'MANAGED', 3)", USER, USER + "@example.test");
    }

    @AfterEach
    void cleanUp() {
        jdbcTemplate.update("DELETE FROM \"users\" WHERE \"id\" = ?", USER);
        upstream.reset();
    }

    @Test
    void eachChunkReachesTheClientAsItArrivesAndIsNotCompressed() throws Exception {
        CountDownLatch holdTheRest = new CountDownLatch(1);
        upstream.stream(MESSAGE_START, holdTheRest, REST);

        HttpResponse<InputStream> response = http.send(request().header("Accept-Encoding", "gzip").build(),
                HttpResponse.BodyHandlers.ofInputStream());

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().firstValue("Content-Type")).hasValueSatisfying(
                type -> assertThat(type).startsWith("text/event-stream"));
        assertThat(response.headers().firstValue("Content-Encoding")).isEmpty();
        try (InputStream body = response.body()) {
            assertThat(readWithin(body, MESSAGE_START.length())).isEqualTo(MESSAGE_START);
            holdTheRest.countDown();
            assertThat(new String(body.readAllBytes(), StandardCharsets.UTF_8)).isEqualTo(REST);
        }
        assertThat(dailyUnits()).containsExactly(40L + 5 * 3);
        assertThat(jdbcTemplate.queryForObject("SELECT \"dataVersion\" FROM \"users\" WHERE \"id\" = ?",
                Integer.class, USER)).isEqualTo(3);
    }

    @Test
    void aClientThatHangsUpCancelsTheUpstreamAndItsUsageIsStillRecorded() throws Exception {
        ScriptedStream stream = upstream.stream(MESSAGE_START, FakeAnthropicUpstream.PING_UNTIL_CLOSED);

        HttpResponse<InputStream> response = http.send(request().build(), HttpResponse.BodyHandlers.ofInputStream());
        InputStream body = response.body();
        assertThat(readWithin(body, MESSAGE_START.length())).isEqualTo(MESSAGE_START);
        body.close();

        assertThat(stream.awaitClosed(10)).as("upstream closed after the client left").isTrue();
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
        while (dailyUnits().isEmpty() && System.nanoTime() < deadline) {
            Thread.sleep(50);
        }
        assertThat(dailyUnits()).containsExactly(40L + 5 * 1);
    }

    private HttpRequest.Builder request() {
        String accessToken = tokenService.startSession(userRepository.findById(USER).orElseThrow(), null)
                .accessToken();
        return HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/ai/v1/messages"))
                .header("Authorization", "Bearer " + accessToken)
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(BODY));
    }

    /** Fails instead of hanging when the server holds the bytes back. */
    private static String readWithin(InputStream body, int length) throws Exception {
        byte[] bytes = CompletableFuture.supplyAsync(() -> {
            try {
                return body.readNBytes(length);
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }).get(5, TimeUnit.SECONDS);
        return new String(bytes, StandardCharsets.UTF_8);
    }

    private List<Long> dailyUnits() {
        return jdbcTemplate.queryForList("SELECT \"units\" FROM \"ai_usage_daily\" WHERE \"userId\" = ? AND \"day\" = ?",
                Long.class, USER, LocalDate.now(ZoneOffset.UTC));
    }
}
