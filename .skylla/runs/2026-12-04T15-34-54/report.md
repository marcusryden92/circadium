# skylla run report

- run: 2026-12-04T15-34-54
- duration: 9.6 min
- total: 18.23eq (budget unlimited)
- orchestrator: claude-fable-5-2 · $9.05 · 1 gen(s)

## Summary
BYOK removed; Java API owns the Anthropic key behind POST /ai/v1/messages with validation, throttle, metering and budgets; migrations V3 (BYOK to MANAGED) and V4 (usage tables). Four commits on feature/server, full server verify and full client lint/tests green, not pushed. Pending from the user: ANTHROPIC_API_KEY Fly secret on staging and approval to push.

## Workers
| name | model | gens | cost | status |
|---|---|---|---|---|
| ai-client | claude-sonnet-5-5 | 1 | $1.40 | killed |
| ai-server | claude-opus-5-5 | 1 | $7.78 | killed |
