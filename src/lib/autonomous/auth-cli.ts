// Migration-only entry point; it has the same core Better Auth data model.
// This file is never imported by the web app. Use:
//   npx auth@latest generate --config src/lib/autonomous/auth-cli.ts
import { betterAuth } from "better-auth";
import { Pool } from "pg";

export const auth = betterAuth({
  appName: "NERVE Health Systems",
  basePath: "/api/nerve/auth",
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3001",
  secret: process.env.BETTER_AUTH_SECRET,
  database: new Pool({
    connectionString: process.env.NERVE_DATABASE_URL,
    max: 2,
    connectionTimeoutMillis: 5000,
  }),
  emailAndPassword: { enabled: false },
});
