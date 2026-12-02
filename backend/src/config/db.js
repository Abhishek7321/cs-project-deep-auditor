import pg from "pg";
import { env } from "./env.js";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on("error", (err) => {
  console.error("Unexpected Neon PostgreSQL pool error:", err.message);
});

/**
 * Execute a parameterized SQL query against the Neon PostgreSQL pool.
 */
export async function query(text, params = []) {
  return pool.query(text, params);
}

/**
 * Verify database connectivity and measure round-trip latency.
 */
export async function checkDbHealth() {
  const start = Date.now();
  try {
    const result = await pool.query("SELECT 1 AS ok, NOW() AS server_time");
    return {
      ok: result.rows[0]?.ok === 1,
      latencyMs: Date.now() - start,
      serverTime: result.rows[0]?.server_time,
    };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: error.message,
    };
  }
}
