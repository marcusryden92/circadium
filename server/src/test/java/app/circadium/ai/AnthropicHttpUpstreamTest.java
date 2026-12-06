package app.circadium.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import app.circadium.ai.AnthropicUpstream.UpstreamResponse;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.util.unit.DataSize;

/** The real client against a local server standing in for api.anthropic.com. */
class AnthropicHttpUpstreamTest {

    private static final String KEY = "sk-ant-test-0000-secret";

    private HttpServer server;
    private final AtomicReference<Map<String, List<String>>> seenHeaders = new AtomicReference<>();
    private final AtomicReference<String> seenPath = new AtomicReference<>();
    private final AtomicReference<byte[]> seenBody = new AtomicReference<>();
    private volatile int answerStatus = 200;

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/", exchange -> {
            seenPath.set(exchange.getRequestMethod() + " " + exchange.getRequestURI());
            seenHeaders.set(Map.copyOf(exchange.getRequestHeaders()));
            seenBody.set(exchange.getRequestBody().readAllBytes());
            byte[] body = (answerStatus == 200 ? "event: message_stop\ndata: {}\n\n" : "{\"type\":\"error\"}")
                    .getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type",
                    answerStatus == 200 ? "text/event-stream" : "application/json");
            exchange.getResponseHeaders().set("Retry-After", "7");
            exchange.getResponseHeaders().set("Set-Cookie", "upstream=1");
            exchange.sendResponseHeaders(answerStatus, body.length);
            try (OutputStream out = exchange.getResponseBody()) {
                out.write(body);
            }
        });
        server.start();
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    @Test
    void sendsTheBodyWithTheKeyAndVersionOnly() throws Exception {
        AnthropicHttpUpstream upstream = new AnthropicHttpUpstream(properties(KEY, baseUrl() + "/"));
        byte[] body = "{\"model\":\"claude-sonnet-5\",\"stream\":true}".getBytes(StandardCharsets.UTF_8);

        try (UpstreamResponse response = upstream.send(body)) {
            assertThat(response.status()).isEqualTo(200);
            assertThat(new String(response.body().readAllBytes(), StandardCharsets.UTF_8))
                    .isEqualTo("event: message_stop\ndata: {}\n\n");
            assertThat(response.headers()).containsOnlyKeys("content-type", "retry-after");
        }

        assertThat(seenPath.get()).isEqualTo("POST /v1/messages");
        assertThat(seenBody.get()).isEqualTo(body);
        Map<String, List<String>> headers = seenHeaders.get();
        assertThat(headers.get("X-api-key")).containsExactly(KEY);
        assertThat(headers.get("Anthropic-version")).containsExactly("2023-06-01");
        assertThat(headers.get("Content-type")).containsExactly("application/json");
        assertThat(headers.keySet()).noneMatch(name -> name.toLowerCase().startsWith("x-stainless")
                || name.equalsIgnoreCase("authorization") || name.equalsIgnoreCase("cookie")
                || name.equalsIgnoreCase("anthropic-beta"));
    }

    @Test
    void errorStatusesComeBackAsResponsesNotExceptions() throws Exception {
        answerStatus = 529;
        AnthropicHttpUpstream upstream = new AnthropicHttpUpstream(properties(KEY, baseUrl()));
        try (UpstreamResponse response = upstream.send(new byte[0])) {
            assertThat(response.status()).isEqualTo(529);
            assertThat(response.header("retry-after")).isEqualTo("7");
        }
    }

    @Test
    void theKeyNeverAppearsInTheSettingsOrAFailure() {
        AiProperties properties = properties(KEY, "http://127.0.0.1:1");
        assertThat(properties.toString()).doesNotContain(KEY).contains("apiKey=(set)");
        assertThat(properties(null, baseUrl()).toString()).contains("apiKey=(unset)");

        assertThatThrownBy(() -> new AnthropicHttpUpstream(properties).send(new byte[0]))
                .isInstanceOf(IOException.class)
                .satisfies(failure -> assertThat(String.valueOf(failure)).doesNotContain(KEY));
        assertThatThrownBy(() -> new AnthropicHttpUpstream(properties(" ", baseUrl())).send(new byte[0]))
                .isInstanceOf(IllegalStateException.class);
    }

    private String baseUrl() {
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    private static AiProperties properties(String key, String baseUrl) {
        return new AiProperties(key, baseUrl, DataSize.ofMegabytes(2), 16000, 60, 2, 4_000_000, 40_000_000,
                Map.of(), Duration.ofSeconds(2), Duration.ofSeconds(5), Duration.ofSeconds(90), Duration.ofMinutes(10));
    }
}
