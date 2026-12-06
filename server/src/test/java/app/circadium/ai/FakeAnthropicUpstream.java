package app.circadium.ai;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/**
 * Programmable Anthropic stand-in so no test reaches the API. Tests autowire it, script the next
 * response, and read back the bodies the proxy sent.
 */
public class FakeAnthropicUpstream implements AnthropicUpstream {

    /** Step for {@link #stream}: keep sending pings until the proxy closes the stream. */
    public static final Object PING_UNTIL_CLOSED = new Object();

    static final byte[] PING = "event: ping\ndata: {\"type\": \"ping\"}\n\n".getBytes(StandardCharsets.UTF_8);

    public volatile boolean configured = true;
    public final List<byte[]> requests = new CopyOnWriteArrayList<>();
    private volatile Responder responder;

    public void reset() {
        configured = true;
        requests.clear();
        responder = null;
    }

    /**
     * A 200 event stream made of steps: a {@code byte[]} or {@code String} is sent as one read, a
     * {@link CountDownLatch} holds the stream until it opens, an {@link IOException} fails the read, and
     * {@link #PING_UNTIL_CLOSED} pings every 50 ms until closed. The stream ends after the last step.
     */
    public ScriptedStream stream(Object... steps) {
        ScriptedStream stream = new ScriptedStream(steps);
        responder = () -> new UpstreamResponse(200, Map.of("content-type", "text/event-stream; charset=utf-8"),
                stream);
        return stream;
    }

    /** The same complete stream for every request from now on. */
    public void streamEveryTime(byte[] body) {
        responder = () -> new UpstreamResponse(200, Map.of("content-type", "text/event-stream; charset=utf-8"),
                new ByteArrayInputStream(body));
    }

    public void error(int status, String body, Map<String, String> headers) {
        responder = () -> new UpstreamResponse(status, headers,
                new ByteArrayInputStream(body.getBytes(StandardCharsets.UTF_8)));
    }

    public void unreachable() {
        responder = () -> {
            throw new IOException("Connection refused");
        };
    }

    @Override
    public boolean configured() {
        return configured;
    }

    @Override
    public UpstreamResponse send(byte[] requestBody) throws IOException {
        requests.add(requestBody);
        Responder current = responder;
        if (current == null) {
            throw new IllegalStateException("No fake Anthropic response scripted");
        }
        return current.respond();
    }

    private interface Responder {
        UpstreamResponse respond() throws IOException;
    }

    public static final class ScriptedStream extends InputStream {

        private final Deque<Object> steps = new ArrayDeque<>();
        private final CountDownLatch closed = new CountDownLatch(1);
        private byte[] pending = new byte[0];
        private int pendingOffset;

        private ScriptedStream(Object... steps) {
            for (Object step : steps) {
                this.steps.add(step instanceof String text ? text.getBytes(StandardCharsets.UTF_8) : step);
            }
        }

        public boolean awaitClosed(long seconds) throws InterruptedException {
            return closed.await(seconds, TimeUnit.SECONDS);
        }

        public boolean isClosed() {
            return closed.getCount() == 0;
        }

        @Override
        public int read() throws IOException {
            byte[] one = new byte[1];
            return read(one, 0, 1) < 0 ? -1 : one[0] & 0xff;
        }

        @Override
        public int read(byte[] buffer, int offset, int length) throws IOException {
            while (pendingOffset >= pending.length) {
                if (isClosed()) {
                    throw new IOException("closed");
                }
                Object step = steps.poll();
                if (step == null) {
                    return -1;
                }
                switch (step) {
                    case byte[] chunk -> {
                        pending = chunk;
                        pendingOffset = 0;
                    }
                    case CountDownLatch gate -> await(gate);
                    case IOException failure -> throw failure;
                    default -> {
                        if (step != PING_UNTIL_CLOSED) {
                            throw new IllegalStateException("Unknown step " + step);
                        }
                        steps.addFirst(PING_UNTIL_CLOSED);
                        sleep();
                        pending = PING;
                        pendingOffset = 0;
                    }
                }
            }
            int count = Math.min(length, pending.length - pendingOffset);
            System.arraycopy(pending, pendingOffset, buffer, offset, count);
            pendingOffset += count;
            return count;
        }

        @Override
        public void close() {
            closed.countDown();
        }

        private void await(CountDownLatch gate) throws IOException {
            try {
                if (!gate.await(10, TimeUnit.SECONDS)) {
                    throw new IOException("The test never opened the gate");
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new IOException(e);
            }
        }

        private void sleep() throws IOException {
            try {
                Thread.sleep(50);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new IOException(e);
            }
        }
    }
}
