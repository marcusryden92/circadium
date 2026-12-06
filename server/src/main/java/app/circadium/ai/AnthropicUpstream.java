package app.circadium.ai;

import java.io.Closeable;
import java.io.IOException;
import java.io.InputStream;
import java.util.Map;

/**
 * The one outbound call: a Messages API request on the app's key. Tests replace it with a fake, so no
 * test reaches Anthropic.
 */
public interface AnthropicUpstream {

    /** Whether this deployment has a key at all; without one the proxy refuses before reading the body. */
    boolean configured();

    /**
     * Sends a request body the proxy has already validated. Returns once the response headers arrive; the
     * body is then read as it streams. The caller closes the response, which also cancels the upstream
     * request if the body was not read to the end.
     */
    UpstreamResponse send(byte[] requestBody) throws IOException, InterruptedException;

    /**
     * @param headers the response headers the proxy may forward, keyed by lower-case name (first value)
     */
    record UpstreamResponse(int status, Map<String, String> headers, InputStream body) implements Closeable {

        public String header(String name) {
            return headers.get(name);
        }

        @Override
        public void close() throws IOException {
            body.close();
        }
    }
}
