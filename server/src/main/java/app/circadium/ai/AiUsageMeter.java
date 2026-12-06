package app.circadium.ai;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Reads the token usage out of a Messages stream while it passes through. {@code message_start} carries
 * the input side ({@code input_tokens} and the two cache counts); {@code message_delta} carries
 * {@code output_tokens}, cumulative, so the last one seen is the total. A later {@code message_delta}
 * that also reports input-side counts supersedes the start's, since those are cumulative too.
 *
 * <p>The proxy forwards each chunk before handing it here, and nothing in here may fail the stream: an
 * event that does not parse is skipped, and anything unexpected switches the meter off, keeping what it
 * had already read. Only the two usage-bearing events are parsed; every other line is only scanned for
 * its end.
 */
final class AiUsageMeter {

    /** Usage events are small; a longer line is some other event's payload and is not kept. */
    private static final int MAX_LINE_BYTES = 256 * 1024;

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private byte[] line = new byte[512];
    private int lineLength;
    private boolean lineOverflowed;
    private String event;
    private boolean disabled;

    private long inputTokens;
    private long cacheWriteTokens;
    private long cacheReadTokens;
    private long outputTokens;

    void accept(byte[] buffer, int offset, int count) {
        if (disabled) {
            return;
        }
        try {
            for (int i = offset; i < offset + count; i++) {
                byte b = buffer[i];
                if (b == '\n') {
                    endLine();
                } else {
                    append(b);
                }
            }
        } catch (RuntimeException e) {
            disabled = true;
        }
    }

    TokenUsage usage() {
        return new TokenUsage(inputTokens, cacheWriteTokens, cacheReadTokens, outputTokens);
    }

    private void append(byte b) {
        if (lineOverflowed) {
            return;
        }
        if (lineLength == MAX_LINE_BYTES) {
            lineOverflowed = true;
            return;
        }
        if (lineLength == line.length) {
            line = Arrays.copyOf(line, Math.min(line.length * 2, MAX_LINE_BYTES));
        }
        line[lineLength++] = b;
    }

    private void endLine() {
        int length = lineLength;
        if (length > 0 && line[length - 1] == '\r') {
            length--;
        }
        boolean overflowed = lineOverflowed;
        lineLength = 0;
        lineOverflowed = false;

        if (length == 0 && !overflowed) {
            event = null;
        } else if (!overflowed && startsWith("event:", length)) {
            event = new String(line, 6, length - 6, StandardCharsets.UTF_8).strip();
        } else if (!overflowed && startsWith("data:", length)
                && ("message_start".equals(event) || "message_delta".equals(event))) {
            readUsage(length);
        }
    }

    private void readUsage(int length) {
        JsonNode data;
        try {
            data = JSON.readTree(Arrays.copyOfRange(line, 5, length));
        } catch (JacksonException e) {
            return;
        }
        if (data == null) {
            return;
        }
        JsonNode usage = "message_start".equals(event) ? data.path("message").path("usage") : data.path("usage");
        inputTokens = count(usage, "input_tokens", inputTokens);
        cacheWriteTokens = count(usage, "cache_creation_input_tokens", cacheWriteTokens);
        cacheReadTokens = count(usage, "cache_read_input_tokens", cacheReadTokens);
        outputTokens = count(usage, "output_tokens", outputTokens);
    }

    private static long count(JsonNode usage, String field, long previous) {
        JsonNode value = usage.get(field);
        return value != null && value.isIntegralNumber() && value.canConvertToLong() && value.longValue() >= 0
                ? value.longValue()
                : previous;
    }

    private boolean startsWith(String prefix, int length) {
        if (length < prefix.length()) {
            return false;
        }
        for (int i = 0; i < prefix.length(); i++) {
            if (line[i] != prefix.charAt(i)) {
                return false;
            }
        }
        return true;
    }
}
