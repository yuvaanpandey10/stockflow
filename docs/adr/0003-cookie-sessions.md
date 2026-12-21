# ADR 0003: Use server-side sessions with secure cookies

- **Status:** Accepted (implementation details to be validated)
- **Date:** 2026-12-21

## Context

The app is a browser-based business tool. Authentication must support revocation and should not expose long-lived bearer tokens to JavaScript.

## Decision

Use opaque random session tokens delivered in HttpOnly cookies. Store only a cryptographic hash of the token in PostgreSQL. Rotate sessions at authentication and revoke them at sign-out. Configure Secure, SameSite, expiry, and CSRF protection deliberately for the deployed topology.

## Consequences

- Sessions can be revoked server-side.
- Cookie-authenticated state-changing requests need CSRF defenses.
- CORS and cookie-domain settings must match the deployment topology.
- The application must never log raw session tokens or store them in browser localStorage.
