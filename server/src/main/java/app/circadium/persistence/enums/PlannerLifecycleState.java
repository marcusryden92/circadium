package app.circadium.persistence.enums;

/** Stored as TEXT under a CHECK constraint, not as a Postgres enum type. */
public enum PlannerLifecycleState {
    ACTIVE, PAUSED, PARKED, ARCHIVED, TRASHED
}
