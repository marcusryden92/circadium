package app.circadium.ai;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.ByteBuffer;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.util.unit.DataSize;

class AiRequestValidatorTest {

    private final AiRequestValidator validator = new AiRequestValidator(new AiProperties(null,
            "https://api.anthropic.com", DataSize.ofMegabytes(2), 16000, 60, 2, 4_000_000, 40_000_000, Map.of(),
            Duration.ofSeconds(10), Duration.ofSeconds(60), Duration.ofSeconds(90), Duration.ofMinutes(10)));

    /**
     * JavaScript's JSON.stringify escapes a lone surrogate (half an emoji cut by a truncation) rather than
     * failing, so the engine can send one. The re-serialized body replaces it, stays valid UTF-8, and keeps
     * every number exactly as written.
     */
    @Test
    void theReserializedBodyIsValidUtf8AndKeepsNumbersAsWritten() throws Exception {
        String raw = "{\"model\":\"claude-sonnet-5\",\"max_tokens\":10,\"stream\":true,"
                + "\"messages\":[{\"role\":\"user\",\"content\":\"half \ud83d emoji \u2028 1.50\"}],"
                + "\"temperature\":0.70}";

        AiRequestValidator.ValidatedRequest validated = validator.validate(raw.getBytes(StandardCharsets.UTF_8));

        assertThat(validated.model()).isEqualTo("claude-sonnet-5");
        String body = StandardCharsets.UTF_8.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT)
                .decode(ByteBuffer.wrap(validated.body()))
                .toString();
        assertThat(body).isEqualTo("{\"model\":\"claude-sonnet-5\",\"max_tokens\":10,\"stream\":true,"
                + "\"messages\":[{\"role\":\"user\",\"content\":\"half ? emoji   1.50\"}],"
                + "\"temperature\":0.70}");
    }
}
