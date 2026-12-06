package app.circadium.ai;

import app.circadium.account.ProfileController;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.core.StreamReadFeature;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Decides whether a Messages request may be sent on the app's key, before anything is spent. The
 * checks bound what one request can cost: a lineup model, a capped {@code max_tokens}, only the
 * top-level fields the assistant engine sends, and client tools only, so none of Anthropic's
 * separately billed server tools (web search, code execution, ...) can be invoked.
 *
 * <p>What goes upstream is this parse re-serialized, not the original bytes, so Anthropic reads exactly
 * the request that was checked. Duplicate keys are refused outright: two parsers that disagree on which
 * duplicate wins would otherwise see different requests.
 */
@Component
class AiRequestValidator {

    /**
     * What {@code runAssistantTurn.ts} sends around its {@code client.messages.stream(} call (the SDK adds
     * {@code stream}), plus the harmless sampling and tagging fields.
     */
    static final Set<String> ALLOWED_FIELDS = Set.of(
            "model", "max_tokens", "messages", "system", "tools", "stream", "output_config",
            "temperature", "metadata", "stop_sequences");

    private static final JsonMapper JSON = JsonMapper.builder()
            .enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION)
            .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
            .enable(DeserializationFeature.USE_BIG_DECIMAL_FOR_FLOATS)
            .build();

    private final AiProperties properties;

    AiRequestValidator(AiProperties properties) {
        this.properties = properties;
    }

    record ValidatedRequest(byte[] body, String model) {
    }

    ValidatedRequest validate(byte[] raw) {
        JsonNode root;
        try {
            root = JSON.readTree(raw);
        } catch (JacksonException e) {
            throw AiRefusal.invalidRequest("The request body is not valid JSON.");
        }
        if (root == null || !root.isObject()) {
            throw AiRefusal.invalidRequest("The request body must be a JSON object.");
        }
        for (Map.Entry<String, JsonNode> field : root.properties()) {
            if (!ALLOWED_FIELDS.contains(field.getKey())) {
                throw AiRefusal.invalidRequest("The request has a field the assistant does not use.");
            }
        }

        JsonNode stream = root.get("stream");
        if (stream == null || !stream.isBoolean() || !stream.booleanValue()) {
            throw AiRefusal.invalidRequest("Only streaming requests are accepted.");
        }

        JsonNode model = root.get("model");
        if (model == null || !model.isString() || !ProfileController.AI_MODELS.contains(model.stringValue())) {
            throw AiRefusal.invalidRequest("The model is not one the assistant offers.");
        }

        JsonNode maxTokens = root.get("max_tokens");
        if (maxTokens == null || !maxTokens.isIntegralNumber() || !maxTokens.canConvertToInt()
                || maxTokens.intValue() < 1 || maxTokens.intValue() > properties.maxOutputTokens()) {
            throw AiRefusal.invalidRequest(
                    "max_tokens must be a whole number from 1 to " + properties.maxOutputTokens() + ".");
        }

        JsonNode tools = root.get("tools");
        if (tools != null) {
            if (!tools.isArray()) {
                throw AiRefusal.invalidRequest("tools must be an array.");
            }
            for (JsonNode tool : tools) {
                if (!isClientTool(tool)) {
                    throw AiRefusal.invalidRequest("Only the assistant's own tools may be declared.");
                }
            }
        }

        return new ValidatedRequest(JSON.writeValueAsBytes(root), model.stringValue());
    }

    /** A client tool has no {@code type}, or {@code type: "custom"}; every server tool names its own. */
    private static boolean isClientTool(JsonNode tool) {
        if (!tool.isObject()) {
            return false;
        }
        JsonNode type = tool.get("type");
        return type == null || (type.isString() && "custom".equals(type.stringValue()));
    }
}
