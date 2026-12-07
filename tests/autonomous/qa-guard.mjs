import assert from "node:assert/strict";

// Never allow integration QA fixtures to touch clinical production data.
// This guard is checked before any signup, write, or cleanup.
export function assertIsolatedDevelopmentQA() {
  const raw = process.env.NERVE_DATABASE_URL;
  assert.ok(raw, "QA needs an explicit development database");
  const database = new URL(raw);
  assert.equal(database.pathname, "/nerve_dev",
    "Refusing synthetic QA writes outside nerve_dev");
  const origins = [process.env.BETTER_AUTH_URL, process.env.NERVE_TEST_BASE_URL]
    .filter(Boolean);
  for (const origin of origins) {
    const parsed = new URL(origin);
    assert.ok(["localhost", "127.0.0.1", "::1"].includes(parsed.hostname),
      "Refusing QA calls to non-local backend");
    assert.equal(parsed.port, "3001",
      "QA requires local port 3001, never a public service");
  }
}
