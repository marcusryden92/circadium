package app.circadium.persistence.entity;

import java.io.Serializable;

/**
 * The key of an {@link EngineMessage}: the id is built from the message's content, so it only tells rows apart
 * within one account.
 */
public record EngineMessageId(String userId, String id) implements Serializable {
}
