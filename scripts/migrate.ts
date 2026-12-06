/* Applies db/migrations/*.sql in order, tracking applied files in schema_migrations. */
import "dotenv/config";
import fs from "fs";
import path from "path";
import mysql from "mysql2/promise";

async function main() {
  const conn = await mysql.createConnection({
    // DB_SOCKET (e.g. /var/run/mysqld/mysqld.sock) is preferred when set: MySQL 8 accounts using
    // caching_sha2_password need a secure transport, and a local socket counts as one.
    ...(process.env.DB_SOCKET
      ? { socketPath: process.env.DB_SOCKET }
      : { host: process.env.DB_HOST ?? "127.0.0.1", port: Number(process.env.DB_PORT ?? 3306) }),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    multipleStatements: true,
    charset: "utf8mb4",
  });
  await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    filename VARCHAR(190) NOT NULL PRIMARY KEY,
    applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  const [rows] = await conn.query("SELECT filename FROM schema_migrations");
  const applied = new Set((rows as { filename: string }[]).map((r) => r.filename));
  const dir = path.join(process.cwd(), "db", "migrations");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  let count = 0;
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    console.log(`Applying ${file} ...`);
    await conn.query(sql);
    await conn.query("INSERT INTO schema_migrations (filename) VALUES (?)", [file]);
    count++;
  }
  console.log(count ? `Applied ${count} migration(s).` : "Database is up to date.");
  await conn.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
