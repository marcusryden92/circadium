/**
 * The assistant's Anthropic proxy: {@code POST /ai/v1/messages} forwards the browser engine's
 * Messages API calls on the app's own key ({@code ANTHROPIC_API_KEY}), which never leaves this
 * server. Every request is validated before anything is spent, throttled per user, and metered from
 * the stream's own usage events against a per-user daily and an app-wide monthly budget. The
 * tool-use loop stays in the client; this package only carries one model call at a time.
 */
package app.circadium.ai;
