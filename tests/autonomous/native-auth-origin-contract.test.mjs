import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Regression contract for native URLSession -> Better Auth sign-in.
// The request is browser-origin aware, but server-side CSRF protection stays on.
test("NERVE iOS supplies the trusted first-party Origin for auth mutations", () => {
  const native = readFileSync("native-ios/NERVE/Core/SupabaseManager.swift", "utf8");
  const backend = readFileSync("src/lib/autonomous/auth.ts", "utf8");

  assert.match(native, /path\.hasPrefix\("\/api\/nerve\/auth\/"\) && method != "GET"/);
  assert.match(native, /req\.setValue\(apiBaseUrl, forHTTPHeaderField: "Origin"\)/);
  assert.match(native, /https:\/\/app\.nervehealthsystems\.com/);
  assert.doesNotMatch(native, /let apiBaseUrl = "https:\/\/nervehealthsystems\.com"/);
  assert.match(backend, /trustedOrigins:\s*\[baseURL,/);
  assert.doesNotMatch(backend, /disableCSRFCheck:\s*true/);
  assert.doesNotMatch(backend, /disableOriginCheck:\s*true/);
});

test("Google login is disabled when NERVE OAuth credentials are absent", () => {
  const signin = readFileSync("native-ios/NERVE/Core/NerveSocialSignIn.swift", "utf8");
  const login = readFileSync("native-ios/NERVE/Views/Auth/LoginView.swift", "utf8");
  assert.match(signin, /static var isConfigured: Bool/);
  assert.match(login, /\.disabled\(authVM\.isLoading \|\| !NerveGoogleSignIn\.isConfigured\)/);
});
