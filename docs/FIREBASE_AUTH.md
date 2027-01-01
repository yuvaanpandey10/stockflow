# Firebase Authentication

- **Status:** Current application identity provider
- **Last reviewed:** 2027-01-01

StockFlow uses Firebase Authentication for email/password credentials and PostgreSQL for application users, memberships, shops, and business records. The API verifies Firebase ID tokens and exchanges them for StockFlow's existing HTTP-only session cookie.

## Firebase Console

1. In the StockFlow Firebase project, enable **Authentication → Sign-in method → Email/Password**. Do not enable email-link sign-in for this implementation.
2. Keep email verification enabled through the default Firebase verification email action.
3. Configure the password policy to require at least 12 characters.
4. Enable email-enumeration protection in Authentication settings.
5. Add each deployed frontend hostname under Authentication → Settings → Authorized domains. Local development uses `localhost`.
6. Keep the default Firebase password-reset email action enabled. Firebase handles the reset action and returns the user to StockFlow.

## Local environment

The root `.env.example` lists the required variables. Copy it to the root `.env` and set the four public Firebase web values from Project settings → Your apps → StockFlow Web:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`

For the API, create a Firebase Admin service-account key from Project settings → Service accounts. Store the complete JSON as the value of `FIREBASE_SERVICE_ACCOUNT_JSON` in the root `.env`. Keep it server-side only: never prefix it with `VITE_`, paste it into source code, or commit it. The API parses this JSON at runtime.

After adding dependencies, run `pnpm install` to update `pnpm-lock.yaml`.

## Production environment

Set the four `VITE_FIREBASE_*` values in the frontend build environment. Set `FIREBASE_SERVICE_ACCOUNT_JSON` as a private API environment secret. The service-account project ID must match `VITE_FIREBASE_PROJECT_ID`. Do not put the Admin JSON in the frontend build environment.

Production API configuration validates that the Admin credential exists. The Firebase web configuration is public client configuration; the Admin service-account JSON is a private server credential.

## Data and session behavior

- The API creates a PostgreSQL user only after Firebase reports `email_verified=true`.
- Firebase UIDs are stored in a unique nullable `users.firebase_uid` column.
- An email collision with a user not already linked to that Firebase UID is rejected. The API never silently links accounts by email.
- PostgreSQL remains the source of truth for StockFlow profile and business data.
- Protected API routes continue to use the existing HTTP-only StockFlow session cookie. Firebase Admin checks account status and token-revocation time when validating Firebase-backed sessions, so password resets and disabled/deleted Firebase accounts invalidate previously exchanged StockFlow sessions.
- The migration is additive: it adds the Firebase UID and makes the local password hash nullable. It does not delete or rewrite existing rows.
- Legacy public password registration, sign-in, verification-token, and password-reset API routes are disabled outside demo mode. Demo-mode password sign-in remains available for the existing demo account.
- Account deletion requires recent Firebase password reauthentication and retains the existing shop ownership and business-history safeguards.

## Migration

The additive migration is `apps/api/src/db/migrations/0011_firebase_authentication.sql`. Review and back up the target database before applying migrations. No migration is run as part of local dependency installation or this implementation commit.
