import "server-only";
import { Pool, type PoolClient } from "pg";

/**
 * Dedicated database connection for NERVE. Never share a superuser or the
 * credentials of RoadFlow, Rewindrive, Apordia or Evolution Go.
 */
declare global {
  // eslint-disable-next-line no-var
  var __nerveDbPool: Pool | undefined;
}

export function getPool(): Pool {
  if (!process.env.NERVE_DATABASE_URL) {
    throw new Error("NERVE_DATABASE_URL is required for the autonomous backend");
  }
  if (!globalThis.__nerveDbPool) {
    globalThis.__nerveDbPool = new Pool({
      connectionString: process.env.NERVE_DATABASE_URL,
      max: 8,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      // Local PostgreSQL uses loopback; remote DB must use a CA-verified TLS connection.
      ssl: process.env.NERVE_DATABASE_SSL === "verify-full" ? { rejectUnauthorized: true } : false,
      application_name: "nerve-api",
    });
    globalThis.__nerveDbPool.on("error", (error) => {
      console.error("[NERVE] PostgreSQL idle connection failed:", error.message);
    });
  }
  return globalThis.__nerveDbPool;
}

export async function transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
