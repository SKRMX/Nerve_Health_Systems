import "server-only";
import { betterAuth } from "better-auth";
import { bearer } from "better-auth/plugins";
import { importPKCS8, SignJWT } from "jose";
import { getPool } from "./db";

const baseURL = process.env.BETTER_AUTH_URL || "http://localhost:3001";

const googleClientId = process.env.NERVE_GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.NERVE_GOOGLE_CLIENT_SECRET;
const googleIosClientId = process.env.NERVE_GOOGLE_IOS_CLIENT_ID;
const googleAndroidClientId = process.env.NERVE_GOOGLE_ANDROID_CLIENT_ID;

const appleClientId = process.env.NERVE_APPLE_CLIENT_ID;
const appleTeamId = process.env.NERVE_APPLE_TEAM_ID;
const appleKeyId = process.env.NERVE_APPLE_KEY_ID;
const applePrivateKey = process.env.NERVE_APPLE_PRIVATE_KEY;
const appleAppBundleId = process.env.NERVE_APPLE_APP_BUNDLE_ID;

async function generateAppleSecret() {
  if (!appleClientId || !appleTeamId || !appleKeyId || !applePrivateKey) {
    throw new Error("Apple sign-in credentials are not configured");
  }
  const privateKey = await importPKCS8(applePrivateKey.replace(/\\n/g, "\n"), "ES256");
  const issuedAt = Math.floor(Date.now() / 1000);
  return new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: appleKeyId })
    .setIssuer(appleTeamId)
    .setAudience("https://appleid.apple.com")
    .setSubject(appleClientId)
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + 150 * 24 * 3600)
    .sign(privateKey);
}

/**
 * Dedicated Better Auth instance. Sessions are in the NERVE-owned PostgreSQL,
 * not Supabase. Google and Apple credentials remain server-only.
 *
 * Apple callback: ${baseURL}/api/nerve/auth/callback/apple
 * Google callback: ${baseURL}/api/nerve/auth/callback/google
 * Apple needs a publicly valid HTTPS callback; localhost is insufficient.
 */
export const auth = betterAuth({
  appName: "NERVE Health Systems",
  baseURL,
  basePath: "/api/nerve/auth",
  secret: process.env.BETTER_AUTH_SECRET,
  database: getPool(),
  // Password auth is strictly for local development until email verification is configured.
  emailAndPassword: {
    enabled: process.env.NODE_ENV !== "production" && process.env.NERVE_ENABLE_DEV_EMAIL_AUTH === "true",
    minPasswordLength: 12,
  },
  plugins: [bearer()],
  socialProviders: {
    ...(googleClientId && googleClientSecret ? {
      google: {
        clientId: [googleClientId,googleIosClientId,googleAndroidClientId].filter(
          (id):id is string => Boolean(id),
        ),
        clientSecret: googleClientSecret,
      },
    } : {}),
    ...(appleClientId && appleTeamId && appleKeyId && applePrivateKey ? {
      apple: async () => ({
        clientId: appleClientId,
        clientSecret: await generateAppleSecret(),
        ...(appleAppBundleId ? {
          appBundleIdentifier: appleAppBundleId,
          // Web Apple ID tokens target the Services ID; native Apple tokens
          // target the iOS bundle ID. Allow both verified audiences.
          audience: [appleClientId, appleAppBundleId],
        } : {}),
      }),
    } : appleAppBundleId ? {
      // Native Apple sign-in uses an identity token signed by Apple, not
      // the web authorization-code exchange. Better Auth verifies Apple's
      // JWKS, issuer, bundle-ID audience, expiry and request nonce.
      // An empty clientSecret intentionally disables web OAuth redirects
      // until NERVE's own Services ID and signing key are configured.
      apple: {
        clientId: appleAppBundleId,
        appBundleIdentifier: appleAppBundleId,
        clientSecret: "",
      },
    } : {}),
  },
  trustedOrigins: [baseURL,"https://appleid.apple.com"],
  advanced: {
    cookiePrefix: "nerve",
    useSecureCookies: baseURL.startsWith("https://"),
  },
});
