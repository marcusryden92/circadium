package app.circadium.ai;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The Anthropic SDK in the browser is built with {@code baseURL = {API}/ai}, so its Messages calls land
 * here. The body is read raw rather than bound, so the size cap applies before anything is buffered and
 * the account check runs before the body is read at all.
 */
@RestController
@RequiredArgsConstructor
@Tag(name = "Assistant")
public class AiProxyController {

    private final AiProxyService proxy;

    @PostMapping("/ai/v1/messages")
    @Operation(summary = "Relay one assistant model call to Anthropic",
            description = "Body: an Anthropic Messages request with stream: true, a lineup model, max_tokens "
                    + "within the cap, only the fields the assistant engine sends, and client tools only. "
                    + "Sent upstream on the app's key; client headers are not forwarded. Success relays "
                    + "Anthropic's event stream unmodified. Refusals carry x-should-retry: false.",
            requestBody = @io.swagger.v3.oas.annotations.parameters.RequestBody(required = true,
                    content = @Content(mediaType = "application/json")))
    @ApiResponse(responseCode = "200", description = "Anthropic's event stream",
            content = @Content(mediaType = "text/event-stream"))
    @ApiResponse(responseCode = "400", description = "Fails validation (code ai_invalid_request), or "
            + "Anthropic's own 400")
    @ApiResponse(responseCode = "401", description = "No valid access token")
    @ApiResponse(responseCode = "403", description = "The account's assistant is not on (code ai_disabled)")
    @ApiResponse(responseCode = "413", description = "Over the size cap (code ai_request_too_large)")
    @ApiResponse(responseCode = "429", description = "Throttled (code ai_rate_limited), the user's daily "
            + "budget is spent (code ai_budget_user, with resetsAt), the monthly ceiling is reached "
            + "(code ai_budget_global), or Anthropic's own 429")
    @ApiResponse(responseCode = "502", description = "Anthropic refused the app's key (code ai_upstream_auth) "
            + "or could not be reached (code ai_upstream_unavailable)")
    @ApiResponse(responseCode = "503", description = "No Anthropic key on this deployment "
            + "(code ai_not_configured)")
    public void messages(@AuthenticationPrincipal Jwt jwt, HttpServletRequest request,
            HttpServletResponse response) throws IOException {
        proxy.forward(jwt.getSubject(), request, response);
    }
}
