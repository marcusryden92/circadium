package app.circadium.ai;

import java.time.Clock;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.stereotype.Component;

/**
 * Per-user request window and concurrent-stream cap, held in memory: single-instance, like the Places
 * search throttle and the auth rate limiter. The stream cap is also what bounds how far one user can
 * overshoot the daily budget, since the budget is checked only before a stream starts.
 */
@Component
class AiThrottle {

    private static final long WINDOW_MS = 60_000;

    private final AiProperties properties;
    private final Clock clock;
    private final Map<String, Window> windows = new ConcurrentHashMap<>();
    private final Map<String, Integer> openStreams = new ConcurrentHashMap<>();

    AiThrottle(AiProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
    }

    /** Counts the request and takes a stream slot; the returned permit gives the slot back. */
    Permit acquire(String userId) {
        long now = clock.millis();
        Window window = windows.compute(userId, (id, current) ->
                current == null || now >= current.resetAt()
                        ? new Window(1, now + WINDOW_MS)
                        : new Window(current.count() + 1, current.resetAt()));
        if (window.count() > properties.requestsPerMinute()) {
            throw AiRefusal.rateLimited();
        }

        AtomicBoolean granted = new AtomicBoolean();
        openStreams.compute(userId, (id, open) -> {
            int current = open == null ? 0 : open;
            if (current >= properties.maxConcurrentStreams()) {
                return open;
            }
            granted.set(true);
            return current + 1;
        });
        if (!granted.get()) {
            throw AiRefusal.rateLimited();
        }
        return new Permit(userId);
    }

    private void release(String userId) {
        openStreams.computeIfPresent(userId, (id, open) -> open <= 1 ? null : open - 1);
    }

    private record Window(int count, long resetAt) {
    }

    final class Permit implements AutoCloseable {

        private final String userId;
        private final AtomicBoolean released = new AtomicBoolean();

        private Permit(String userId) {
            this.userId = userId;
        }

        @Override
        public void close() {
            if (released.compareAndSet(false, true)) {
                release(userId);
            }
        }
    }
}
