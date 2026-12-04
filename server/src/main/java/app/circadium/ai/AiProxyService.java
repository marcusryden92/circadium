package app.circadium.ai;

import app.circadium.ai.AiRequestValidator.ValidatedRequest;
import app.circadium.ai.AnthropicUpstream.UpstreamResponse;
import app.circadium.persistence.enums.AiMode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * One assistant model call, in the contract's order: the account must have the assistant on, the
 * deployment must have a key, the body must pass validation, then the throttle and the budgets, and only
 * then does anything go to Anthropic. Every refusal happens before the response is committed.
 *
 * <p>The stream is relayed on the request thread, byte for byte and flushed per read, so no MVC async
 * timeout applies to it; the {@link StreamWatchdog} bounds it instead. No transaction is open around any
 * of this: the mode read, the budget check and the usage record each borrow a connection for one
 * statement, never across the stream.
 */
@Slf4j
@Service
@RequiredArgsConstructor
class AiProxyService {

    private static final int CHUNK_BYTES = 8192;

    /** Anthropic's error bodies are a few hundred bytes; this only bounds a misbehaving upstream. */
    private static final int MAX_ERROR_BODY_BYTES = 64 * 1024;

    private static final List<String> RELAYED_ERROR_HEADERS = List.of("retry-after", "retry-after-ms", "x-should-retry");

    /**
     * Anthropic's own mid-stream error event, so the SDK raises an error for a stream cut short rather
     * than ending it as if complete.
     */
    private static final byte[] INTERRUPTED_EVENT = ("event: error\ndata: {\"type\":\"error\",\"error\":"
            + "{\"type\":\"api_error\",\"message\":\"The assistant's response was interrupted.\"}}\n\n")
            .getBytes(StandardCharsets.UTF_8);

    private final JdbcTemplate jdbcTemplate;
    private final AnthropicUpstream upstream;
    private final AiRequestValidator validator;
    private final AiThrottle throttle;
    private final AiBudgetService budget;
    private final StreamWatchdog watchdog;
    private final AiProperties properties;
    private final Clock clock;

    void forward(String userId, HttpServletRequest request, HttpServletResponse response) throws IOException {
        requireAssistantOn(userId);
        if (!upstream.configured()) {
            throw AiRefusal.notConfigured();
        }
        ValidatedRequest validated = validator.validate(readBody(request));

        try (AiThrottle.Permit permit = throttle.acquire(userId)) {
            Instant startedAt = clock.instant();
            budget.check(userId, startedAt);
            try (UpstreamResponse upstreamResponse = send(validated.body())) {
                int status = upstreamResponse.status();
                if (status == 200) {
                    relayStream(userId, startedAt, validated.model(), upstreamResponse, response);
                } else if (status == 401 || status == 403) {
                    log.warn("Anthropic refused the app's API key (status {})", status);
                    throw AiRefusal.upstreamAuth();
                } else {
                    relayError(upstreamResponse, response);
                }
            }
        }
    }

    private void requireAssistantOn(String userId) {
        List<String> modes = jdbcTemplate.queryForList(
                "SELECT \"ai_mode\"::text FROM \"users\" WHERE \"id\" = ?", String.class, userId);
        if (modes.isEmpty() || !AiMode.MANAGED.name().equals(modes.getFirst())) {
            throw AiRefusal.disabled();
        }
    }

    private byte[] readBody(HttpServletRequest request) throws IOException {
        long cap = properties.maxRequestSize().toBytes();
        if (request.getContentLengthLong() > cap) {
            throw AiRefusal.tooLarge();
        }
        byte[] body = request.getInputStream().readNBytes((int) Math.min(cap + 1, Integer.MAX_VALUE - 8));
        if (body.length > cap) {
            throw AiRefusal.tooLarge();
        }
        return body;
    }

    private UpstreamResponse send(byte[] body) {
        try {
            return upstream.send(body);
        } catch (IOException e) {
            log.warn("Anthropic could not be reached: {}", e.toString());
            throw AiRefusal.upstreamUnavailable();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw AiRefusal.upstreamUnavailable();
        }
    }

    /**
     * Anthropic's own status and error body, so the SDK's typed errors (rate limit, overloaded, invalid
     * request) work as they would against the API itself.
     */
    private void relayError(UpstreamResponse upstreamResponse, HttpServletResponse response) throws IOException {
        byte[] body;
        try {
            body = upstreamResponse.body().readNBytes(MAX_ERROR_BODY_BYTES);
        } catch (IOException e) {
            log.warn("Reading Anthropic's error body failed: {}", e.toString());
            throw AiRefusal.upstreamUnavailable();
        }
        log.warn("Anthropic answered the assistant proxy with {}", upstreamResponse.status());
        response.setStatus(upstreamResponse.status());
        String contentType = upstreamResponse.header("content-type");
        response.setContentType(contentType != null ? contentType : MediaType.APPLICATION_JSON_VALUE);
        for (String name : RELAYED_ERROR_HEADERS) {
            String value = upstreamResponse.header(name);
            if (value != null) {
                response.setHeader(name, value);
            }
        }
        response.setContentLength(body.length);
        response.getOutputStream().write(body);
    }

    /**
     * Usage is recorded however the stream ends (complete, cut off upstream, dropped by the watchdog, or
     * abandoned by the browser) with whatever the meter had read by then. The upstream is closed before the
     * record, so an abandoned stream stops generating as soon as possible.
     */
    private void relayStream(String userId, Instant startedAt, String model, UpstreamResponse upstreamResponse,
            HttpServletResponse response) throws IOException {
        response.setStatus(HttpServletResponse.SC_OK);
        response.setContentType(MediaType.TEXT_EVENT_STREAM_VALUE);
        OutputStream out = response.getOutputStream();
        InputStream in = upstreamResponse.body();
        AiUsageMeter meter = new AiUsageMeter();
        boolean upstreamFailed = false;
        boolean clientGone = false;

        try (StreamWatchdog.Watch watch = watchdog.watch(upstreamResponse)) {
            byte[] buffer = new byte[CHUNK_BYTES];
            while (true) {
                int read;
                try {
                    read = in.read(buffer);
                } catch (IOException e) {
                    upstreamFailed = true;
                    if (!watch.expired()) {
                        log.warn("The assistant's upstream stream failed: {}", e.toString());
                    }
                    break;
                }
                if (read < 0) {
                    break;
                }
                watch.touch();
                try {
                    out.write(buffer, 0, read);
                    out.flush();
                } catch (IOException e) {
                    clientGone = true;
                    break;
                }
                meter.accept(buffer, 0, read);
            }
            if (upstreamFailed && !clientGone) {
                try {
                    out.write(INTERRUPTED_EVENT);
                    out.flush();
                } catch (IOException e) {
                    log.debug("The browser left before the interruption could be reported");
                }
            }
        } finally {
            closeQuietly(upstreamResponse);
            TokenUsage usage = meter.usage();
            budget.record(userId, startedAt, usage, usage.units(properties.multiplier(model)));
        }
    }

    private static void closeQuietly(UpstreamResponse upstreamResponse) {
        try {
            upstreamResponse.close();
        } catch (IOException | RuntimeException e) {
            log.debug("Closing the assistant's upstream failed", e);
        }
    }
}
