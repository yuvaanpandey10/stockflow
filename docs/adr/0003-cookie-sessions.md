# ADR 0003: Use server-side sessions with secure cookies

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

The app is a browser-based business tool. Authentication must support revocation and should not expose long-lived bearer tokens to JavaScript.

## Decision

Use opaque random session tokens delivered in HttpOnly cookies. Generate 256-bit tokens with Node's cryptographically secure random generator. Store only an HMAC-SHA-256 verifier, keyed by a server-side `SESSION_SECRET`, in PostgreSQL. Never persist or log the raw cookie token.

Passwords use Argon2id with memory cost 19 MiB, two iterations, and parallelism one, meeting the OWASP minimum configuration. Registration normalizes email addresses before persistence. Login uses a generic credential failure response and performs a dummy password-hash verification when the account is absent.

Sessions expire after seven days. Authentication rotates an existing presented session and sign-out revokes the server-side record. Expired sessions are rejected by the API; periodic cleanup is a later operational task.

The browser cookie is HttpOnly, SameSite=Lax, Path=/, and expires with its server-side session. Production uses Secure and the `__Host-` prefix without a Domain attribute. Local HTTP development uses a distinct non-prefixed cookie name. Production startup requires an explicit high-entropy `SESSION_SECRET`.

State-changing authentication requests require an exact Origin match with the configured client origin. Authentication endpoints are rate-limited. The API must continue applying origin/CSRF defenses to future cookie-authenticated mutation routes.

## Consequences

- Sessions can be revoked server-side and database read-only disclosure does not reveal reusable cookie values.
- Cookie-authenticated state-changing requests need CSRF defenses; SameSite is defense in depth, not a substitute for Origin validation.
- CORS and cookie settings must match the deployment topology.
- The app must never log raw session tokens or store them in browser localStorage.
- The in-memory rate-limit store is appropriate only for a single API process; multi-instance deployment requires a shared store.
