package app.circadium.ai;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * What one stream consumed, as Anthropic reported it. Budgets count it in input-token equivalents: the
 * price ratios of Anthropic's own pricing (a five-minute cache write is 1.25 input tokens, a cache read
 * 0.1, an output token 5), times the model's price factor relative to the cheapest model in the lineup.
 */
record TokenUsage(long inputTokens, long cacheWriteTokens, long cacheReadTokens, long outputTokens) {

    static final TokenUsage NONE = new TokenUsage(0, 0, 0, 0);

    private static final BigDecimal CACHE_WRITE_WEIGHT = new BigDecimal("1.25");
    private static final BigDecimal CACHE_READ_WEIGHT = new BigDecimal("0.1");
    private static final BigDecimal OUTPUT_WEIGHT = new BigDecimal("5");

    /** Rounded up, so a sliver of a unit still counts. */
    long units(BigDecimal modelMultiplier) {
        return BigDecimal.valueOf(inputTokens)
                .add(CACHE_WRITE_WEIGHT.multiply(BigDecimal.valueOf(cacheWriteTokens)))
                .add(CACHE_READ_WEIGHT.multiply(BigDecimal.valueOf(cacheReadTokens)))
                .add(OUTPUT_WEIGHT.multiply(BigDecimal.valueOf(outputTokens)))
                .multiply(modelMultiplier)
                .setScale(0, RoundingMode.CEILING)
                .longValueExact();
    }
}
