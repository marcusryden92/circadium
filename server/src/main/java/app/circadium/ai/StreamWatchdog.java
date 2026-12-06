package app.circadium.ai;

import java.io.Closeable;
import java.io.IOException;
import java.time.Duration;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.stereotype.Component;

/**
 * Drops an upstream stream that has gone silent or run too long. A read from a stalled connection would
 * otherwise block forever, holding a request thread and one of the user's stream slots; a disconnected
 * browser is only noticed on the next write, which a silent upstream never triggers. Closing the upstream
 * body unblocks the reader with an IOException.
 */
@Slf4j
@Component
class StreamWatchdog implements DisposableBean {

    private final AiProperties properties;
    private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor(runnable -> {
        Thread thread = new Thread(runnable, "ai-stream-watchdog");
        thread.setDaemon(true);
        return thread;
    });

    StreamWatchdog(AiProperties properties) {
        this.properties = properties;
    }

    Watch watch(Closeable upstream) {
        return watch(upstream, properties.streamIdleTimeout(), properties.maxStreamDuration());
    }

    Watch watch(Closeable upstream, Duration idleTimeout, Duration maxDuration) {
        Watch watch = new Watch(upstream, idleTimeout.toNanos(), maxDuration.toNanos());
        long periodMs = Math.clamp(idleTimeout.toMillis() / 4, 20L, 5_000L);
        watch.task = scheduler.scheduleAtFixedRate(watch::check, periodMs, periodMs, TimeUnit.MILLISECONDS);
        return watch;
    }

    @Override
    public void destroy() {
        scheduler.shutdownNow();
    }

    static final class Watch implements AutoCloseable {

        private final Closeable upstream;
        private final long idleNanos;
        private final long maxNanos;
        private final long startedAt = System.nanoTime();
        private volatile long lastActivityAt = startedAt;
        private volatile boolean expired;
        private volatile ScheduledFuture<?> task;

        private Watch(Closeable upstream, long idleNanos, long maxNanos) {
            this.upstream = upstream;
            this.idleNanos = idleNanos;
            this.maxNanos = maxNanos;
        }

        void touch() {
            lastActivityAt = System.nanoTime();
        }

        boolean expired() {
            return expired;
        }

        private void check() {
            long now = System.nanoTime();
            boolean idle = now - lastActivityAt > idleNanos;
            if (!idle && now - startedAt <= maxNanos) {
                return;
            }
            expired = true;
            log.warn("Dropping an assistant stream: {}", idle ? "upstream went silent" : "over the maximum duration");
            cancel();
            try {
                upstream.close();
            } catch (IOException | RuntimeException e) {
                log.debug("Closing the dropped upstream failed", e);
            }
        }

        private void cancel() {
            ScheduledFuture<?> scheduled = task;
            if (scheduled != null) {
                scheduled.cancel(false);
            }
        }

        @Override
        public void close() {
            cancel();
        }
    }
}
