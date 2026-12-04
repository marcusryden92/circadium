package app.circadium.ai;

import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.ErrorResponseException;

/**
 * A request the proxy itself turns down. The ProblemDetail's {@code code} is what the client words its
 * message from. {@code x-should-retry: false} stops the Anthropic SDK from retrying: it would retry a
 * 429 or a 5xx on its own, and none of these clears in seconds.
 */
public class AiRefusal extends ErrorResponseException {

    static final String SHOULD_RETRY_HEADER = "x-should-retry";

    private AiRefusal(HttpStatus status, String code, String detail, Instant resetsAt) {
        super(status, problem(status, code, detail, resetsAt), null);
        getHeaders().set(SHOULD_RETRY_HEADER, "false");
    }

    static AiRefusal disabled() {
        return new AiRefusal(HttpStatus.FORBIDDEN, "ai_disabled",
                "The assistant is turned off for this account.", null);
    }

    static AiRefusal notConfigured() {
        return new AiRefusal(HttpStatus.SERVICE_UNAVAILABLE, "ai_not_configured",
                "The assistant is not available right now.", null);
    }

    static AiRefusal invalidRequest(String detail) {
        return new AiRefusal(HttpStatus.BAD_REQUEST, "ai_invalid_request", detail, null);
    }

    static AiRefusal tooLarge() {
        return new AiRefusal(HttpStatus.CONTENT_TOO_LARGE, "ai_request_too_large",
                "The request is too large.", null);
    }

    static AiRefusal rateLimited() {
        return new AiRefusal(HttpStatus.TOO_MANY_REQUESTS, "ai_rate_limited",
                "Too many assistant requests at once. Try again in a moment.", null);
    }

    static AiRefusal userBudget(Instant resetsAt) {
        return new AiRefusal(HttpStatus.TOO_MANY_REQUESTS, "ai_budget_user",
                "Today's assistant usage limit is reached.", resetsAt);
    }

    static AiRefusal globalBudget() {
        return new AiRefusal(HttpStatus.TOO_MANY_REQUESTS, "ai_budget_global",
                "The assistant is not available right now.", null);
    }

    static AiRefusal upstreamAuth() {
        return new AiRefusal(HttpStatus.BAD_GATEWAY, "ai_upstream_auth",
                "The assistant is not available right now.", null);
    }

    /** Anthropic could not be reached, or did not answer in time. */
    static AiRefusal upstreamUnavailable() {
        return new AiRefusal(HttpStatus.BAD_GATEWAY, "ai_upstream_unavailable",
                "The assistant is not available right now.", null);
    }

    private static ProblemDetail problem(HttpStatus status, String code, String detail, Instant resetsAt) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setProperty("code", code);
        if (resetsAt != null) {
            problem.setProperty("resetsAt", resetsAt.toString());
        }
        return problem;
    }
}
