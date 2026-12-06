package app.circadium.ai;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * The Messages API over the JDK client. Only the key, the API version and the content type are sent:
 * nothing the browser sent reaches Anthropic except the validated body. HTTP/1.1, so closing an
 * unfinished body closes its connection and Anthropic stops generating.
 */
class AnthropicHttpUpstream implements AnthropicUpstream {

    static final String API_VERSION = "2023-06-01";

    /** What a caller may need from an upstream error: the SDK reads these to decide whether to retry. */
    private static final List<String> FORWARDABLE_HEADERS =
            List.of("content-type", "retry-after", "retry-after-ms", "x-should-retry");

    private final HttpClient http;
    private final AiProperties properties;
    private final URI messagesUri;

    AnthropicHttpUpstream(AiProperties properties) {
        this.properties = properties;
        this.http = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(properties.connectTimeout())
                .followRedirects(HttpClient.Redirect.NEVER)
                .build();
        String base = properties.baseUrl().endsWith("/")
                ? properties.baseUrl().substring(0, properties.baseUrl().length() - 1)
                : properties.baseUrl();
        this.messagesUri = URI.create(base + "/v1/messages");
    }

    @Override
    public boolean configured() {
        return properties.configured();
    }

    @Override
    public UpstreamResponse send(byte[] requestBody) throws IOException, InterruptedException {
        if (!configured()) {
            throw new IllegalStateException("The Anthropic API key is not configured");
        }
        HttpRequest request = HttpRequest.newBuilder(messagesUri)
                .timeout(properties.responseTimeout())
                .header("x-api-key", properties.apiKey())
                .header("anthropic-version", API_VERSION)
                .header("content-type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofByteArray(requestBody))
                .build();
        HttpResponse<InputStream> response = http.send(request, HttpResponse.BodyHandlers.ofInputStream());
        Map<String, String> headers = new HashMap<>();
        for (String name : FORWARDABLE_HEADERS) {
            response.headers().firstValue(name).ifPresent(value -> headers.put(name, value));
        }
        return new UpstreamResponse(response.statusCode(), Map.copyOf(headers), response.body());
    }
}
