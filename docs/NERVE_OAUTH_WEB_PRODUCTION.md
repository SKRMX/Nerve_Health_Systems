# NERVE Web · Google / Apple OAuth

Public app URL: https://app.nervehealthsystems.com
Authentication is Better Auth at /api/nerve/auth; data is isolated to NERVE autonomous PostgreSQL.

## Google Cloud Console
1. Sign in as the owner in https://console.cloud.google.com/auth/clients
2. Create or select the dedicated NERVE Google Cloud project; configure the OAuth consent screen with NERVE's published privacy policy, terms, support email, and authorized domain nervehealthsystems.com.
3. Create one Web application OAuth client for NERVE Web Production.
   - Authorized JavaScript origin: https://app.nervehealthsystems.com
   - Authorized redirect URI: https://app.nervehealthsystems.com/api/nerve/auth/callback/google
4. Save the client ID in NERVE_GOOGLE_CLIENT_ID and the client secret in NERVE_GOOGLE_CLIENT_SECRET on the **server only**.
5. For iOS, retain a separate client ID in NERVE_GOOGLE_IOS_CLIENT_ID; never use the native client secret as a web client secret.

## Apple Developer
1. Apple Developer Certificates, Identifiers & Profiles → Identifiers → Services IDs → register NERVE web Services ID.
2. Enable Sign in with Apple, associate NERVE native primary app ID com.nervehealth.app, and configure:
   - Domain: app.nervehealthsystems.com
   - Return URL: https://app.nervehealthsystems.com/api/nerve/auth/callback/apple
3. Create the NERVE-specific Sign in with Apple key if one cannot safely be reused. Save Services ID, Apple Team ID, Key ID, and private .p8 ONLY to the server as NERVE_APPLE_CLIENT_ID, NERVE_APPLE_TEAM_ID, NERVE_APPLE_KEY_ID, and NERVE_APPLE_PRIVATE_KEY.
4. Associate domain verification file if Apple requests verification.
5. Never expose .p8 contents, secrets, session tokens or private medical records in browser code, Git, screenshots, or logs.

## Current state
A read-only /api/nerve/oauth/providers endpoint returns the live provider configuration status, and the UI disables unconfigured providers instead of sending users to an invalid OAuth flow.

**Both providers require explicit logged-in console creation and credentials; do not claim active unless configured and an actual login/return/logout session is tested.**

## Final validations
- Login and signup with Google and Apple (new and returning user).
- Better Auth session scoped to app.nervehealthsystems.com; Secure HttpOnly cookies, correct callbacks and redirects.
- A user without a verified plan sees NERVE Inicio and may access clinical basics.
- Clinica premium admin can view only own clinic; doctor cannot view other doctors' financial stats.
- Purchase state must be verified server-side, never inferred from a client flag.
