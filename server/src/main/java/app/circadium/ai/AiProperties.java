package app.circadium.ai;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.Map;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.util.unit.DataSize;
import org.springframework.validation.annotation.Validated;

/**
 * The assistant proxy's settings. The key is optional in every profile (the Maps precedent): absent,
 * the proxy answers 503 {@code ai_not_configured}, so a deploy never waits on the secret.
 *
 * @param apiKey the app's Anthropic key, sent upstream as {@code x-api-key} and nowhere else
 * @param baseUrl the Anthropic API origin, without {@code /v1}
 * @param maxRequestSize the largest request body accepted (413 above it)
 * @param maxOutputTokens the highest {@code max_tokens} a request may ask for
 * @param requestsPerMinute per-user request throttle
 * @param maxConcurrentStreams per-user cap on streams open at once
 * @param userDailyUnits per-user budget for a UTC day, in input-token equivalents
 * @param globalMonthlyUnits app-wide ceiling for a UTC month, in input-token equivalents
 * @param modelMultipliers per-model price factor applied to the units; a model missing here counts 1
 * @param connectTimeout connecting to the Anthropic API
 * @param responseTimeout from sending the request to Anthropic's response headers
 * @param streamIdleTimeout the longest silence tolerated mid-stream before the upstream is dropped
 * @param maxStreamDuration the longest one stream may stay open
 */
@Validated
@ConfigurationProperties("circadium.ai")
public record AiProperties(
        String apiKey,
        @NotBlank String baseUrl,
        @NotNull DataSize maxRequestSize,
        @Positive int maxOutputTokens,
        @Positive int requestsPerMinute,
        @Positive int maxConcurrentStreams,
        @Positive long userDailyUnits,
        @Positive long globalMonthlyUnits,
        @NotNull Map<String, BigDecimal> modelMultipliers,
        @NotNull Duration connectTimeout,
        @NotNull Duration responseTimeout,
        @NotNull Duration streamIdleTimeout,
        @NotNull Duration maxStreamDuration) {

    public boolean configured() {
        return apiKey != null && !apiKey.isBlank();
    }

    BigDecimal multiplier(String model) {
        return modelMultipliers.getOrDefault(model, BigDecimal.ONE);
    }

    /** The generated form would print the key wherever these settings are logged or reported. */
    @Override
    public String toString() {
        return "AiProperties[apiKey=" + (configured() ? "(set)" : "(unset)") + ", baseUrl=" + baseUrl
                + ", maxRequestSize=" + maxRequestSize + ", maxOutputTokens=" + maxOutputTokens
                + ", requestsPerMinute=" + requestsPerMinute + ", maxConcurrentStreams=" + maxConcurrentStreams
                + ", userDailyUnits=" + userDailyUnits + ", globalMonthlyUnits=" + globalMonthlyUnits
                + ", modelMultipliers=" + modelMultipliers + ", connectTimeout=" + connectTimeout
                + ", responseTimeout=" + responseTimeout + ", streamIdleTimeout=" + streamIdleTimeout
                + ", maxStreamDuration=" + maxStreamDuration + "]";
    }
}
