import mysql, { type Pool, type PoolConnection, type ResultSetHeader } from "mysql2/promise";

declare global {
  // eslint-disable-next-line no-var
  var __ttPool: Pool | undefined;
}

function createPool(): Pool {
  const p = mysql.createPool({
    // DB_SOCKET (e.g. /var/run/mysqld/mysqld.sock) is preferred when set: MySQL 8 accounts using
    // caching_sha2_password need a secure transport, and a local socket counts as one.
    ...(process.env.DB_SOCKET
      ? { socketPath: process.env.DB_SOCKET }
      : { host: process.env.DB_HOST ?? "127.0.0.1", port: Number(process.env.DB_PORT ?? 3306) }),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    charset: "utf8mb4",
    connectionLimit: Number(process.env.DB_POOL_SIZE ?? 10),
    waitForConnections: true,
    decimalNumbers: true,
    dateStrings: false,
    timezone: "Z",
  });
  // store and compare all timestamps in UTC
  (p as unknown as { pool: { on: (ev: string, cb: (c: { query: (s: string) => void }) => void) => void } }).pool.on("connection", (c) => c.query("SET time_zone = '+00:00'"));
  return p;
}

export function pool(): Pool {
  if (!globalThis.__ttPool) globalThis.__ttPool = createPool();
  return globalThis.__ttPool;
}

type Params = (string | number | boolean | null | Date)[];
type Executor = Pool | PoolConnection;

export async function query<T = Record<string, unknown>>(sql: string, params: Params = [], conn?: Executor): Promise<T[]> {
  const [rows] = await (conn ?? pool()).query(sql, params);
  return rows as T[];
}

export async function queryOne<T = Record<string, unknown>>(sql: string, params: Params = [], conn?: Executor): Promise<T | null> {
  const rows = await query<T>(sql, params, conn);
  return rows[0] ?? null;
}

export async function execute(sql: string, params: Params = [], conn?: Executor): Promise<ResultSetHeader> {
  const [res] = await (conn ?? pool()).query(sql, params);
  return res as ResultSetHeader;
}

export async function transaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await pool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
