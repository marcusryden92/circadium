package app.circadium.ai;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

class AiUsageMeterTest {

    private static final TokenUsage RECORDED = new TokenUsage(1200, 300, 5000, 87);

    @Test
    void readsTheRecordedStreamWhicheverWayItIsChunked() throws Exception {
        byte[] stream = new ClassPathResource("ai/recorded-stream.sse").getContentAsByteArray();

        AiUsageMeter whole = new AiUsageMeter();
        whole.accept(stream, 0, stream.length);
        assertThat(whole.usage()).isEqualTo(RECORDED);

        AiUsageMeter byteByByte = new AiUsageMeter();
        for (int i = 0; i < stream.length; i++) {
            byteByByte.accept(stream, i, 1);
        }
        assertThat(byteByByte.usage()).isEqualTo(RECORDED);

        AiUsageMeter crlf = new AiUsageMeter();
        byte[] crlfStream = new String(stream, StandardCharsets.UTF_8).replace("\n", "\r\n")
                .getBytes(StandardCharsets.UTF_8);
        for (int i = 0; i < crlfStream.length; i += 7) {
            crlf.accept(crlfStream, i, Math.min(7, crlfStream.length - i));
        }
        assertThat(crlf.usage()).isEqualTo(RECORDED);
    }

    @Test
    void theLastCumulativeCountWinsAndAMalformedEventIsSkipped() {
        AiUsageMeter meter = new AiUsageMeter();
        feed(meter, """
                event: message_start
                data: {"type":"message_start","message":{"usage":{"input_tokens":10,"output_tokens":1}}}

                event: message_delta
                data: {"type":"message_delta","usage":{"output_tokens":5}}

                event: message_delta
                data: {"type":"message_delta","usage":{"output_tokens":
                event: content_block_delta
                data: {"type":"content_block_delta","usage":{"output_tokens":999}}

                event: message_delta
                data: {"type":"message_delta","usage":{"input_tokens":12,"cache_read_input_tokens":null,"output_tokens":9}}

                """);
        assertThat(meter.usage()).isEqualTo(new TokenUsage(12, 0, 0, 9));
    }

    @Test
    void aStreamCutShortKeepsWhatWasSeen() {
        AiUsageMeter meter = new AiUsageMeter();
        feed(meter, "event: message_start\ndata: {\"type\":\"message_start\",\"message\":{\"usage\":"
                + "{\"input_tokens\":100,\"cache_creation_input_tokens\":20,\"output_tokens\":1}}}\n\n"
                + "event: message_delta\ndata: {\"type\":\"message_del");
        assertThat(meter.usage()).isEqualTo(new TokenUsage(100, 20, 0, 1));
    }

    @Test
    void unitsWeightTheTokenKindsAndRoundUp() {
        assertThat(RECORDED.units(BigDecimal.ONE)).isEqualTo(2510);
        assertThat(RECORDED.units(new BigDecimal("1.67"))).isEqualTo(4192);
        assertThat(new TokenUsage(0, 0, 1, 0).units(BigDecimal.ONE)).isEqualTo(1);
        assertThat(new TokenUsage(0, 0, 10, 0).units(BigDecimal.ONE)).isEqualTo(1);
        assertThat(TokenUsage.NONE.units(new BigDecimal("1.67"))).isZero();
    }

    private static void feed(AiUsageMeter meter, String text) {
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        meter.accept(bytes, 0, bytes.length);
    }
}
