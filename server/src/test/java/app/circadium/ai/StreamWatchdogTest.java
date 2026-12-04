package app.circadium.ai;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.Closeable;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.util.unit.DataSize;

class StreamWatchdogTest {

    private final StreamWatchdog watchdog = new StreamWatchdog(new AiProperties(null, "https://api.anthropic.com",
            DataSize.ofMegabytes(2), 16000, 60, 2, 4_000_000, 40_000_000, Map.of(), Duration.ofSeconds(10),
            Duration.ofSeconds(60), Duration.ofSeconds(90), Duration.ofMinutes(10)));

    @AfterEach
    void stop() {
        watchdog.destroy();
    }

    @Test
    void aSilentUpstreamIsClosed() throws Exception {
        CountDownLatch closed = new CountDownLatch(1);
        Closeable upstream = closed::countDown;
        try (StreamWatchdog.Watch watch = watchdog.watch(upstream, Duration.ofMillis(200), Duration.ofMinutes(1))) {
            assertThat(closed.await(3, TimeUnit.SECONDS)).isTrue();
            assertThat(watch.expired()).isTrue();
        }
    }

    @Test
    void activityKeepsTheUpstreamOpenUntilTheMaximumDuration() throws Exception {
        CountDownLatch closed = new CountDownLatch(1);
        Closeable upstream = closed::countDown;
        try (StreamWatchdog.Watch watch = watchdog.watch(upstream, Duration.ofMillis(300), Duration.ofMillis(1500))) {
            long until = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(900);
            while (System.nanoTime() < until) {
                watch.touch();
                Thread.sleep(50);
            }
            assertThat(closed.getCount()).isEqualTo(1);
            long giveUp = System.nanoTime() + TimeUnit.SECONDS.toNanos(3);
            while (!watch.expired() && System.nanoTime() < giveUp) {
                watch.touch();
                Thread.sleep(50);
            }
            assertThat(watch.expired()).isTrue();
            assertThat(closed.await(1, TimeUnit.SECONDS)).isTrue();
        }
    }

    @Test
    void aClosedWatchNeverFires() throws Exception {
        CountDownLatch closed = new CountDownLatch(1);
        Closeable upstream = closed::countDown;
        watchdog.watch(upstream, Duration.ofMillis(100), Duration.ofMinutes(1)).close();
        assertThat(closed.await(500, TimeUnit.MILLISECONDS)).isFalse();
    }
}
