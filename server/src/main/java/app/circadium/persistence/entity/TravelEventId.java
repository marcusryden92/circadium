package app.circadium.persistence.entity;

import java.io.Serializable;

/**
 * The key of a {@link TravelEvent}: the id is built from the event's locations and start time, so it only tells
 * rows apart within one account.
 */
public record TravelEventId(String userId, String id) implements Serializable {
}
