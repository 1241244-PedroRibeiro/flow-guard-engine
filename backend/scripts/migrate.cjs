const { Pool } = require('pg');
const { readdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
require('dotenv').config();

async function migrate() {
  const seed = process.argv.includes('--seed');
  if (seed && process.env.NODE_ENV === 'production') throw new Error('Development seed is disabled in production.');
  const pool = new Pool(process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL } : {
    host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT || 5433),
    user: process.env.DB_USER || 'flowguard_user', password: process.env.DB_PASSWORD || 'flowguard_password',
    database: process.env.DB_NAME || 'flowguard_db',
  });
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock(74629183)');
    await client.query('CREATE TABLE IF NOT EXISTS flowguard_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const dir = join(__dirname, '../src/infrastructure/persistence/migrations');
    for (const file of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
      if (file.startsWith('008_') && !seed) continue;
      if ((await client.query('SELECT 1 FROM flowguard_migrations WHERE name = $1', [file])).rowCount) continue;
      const sql = readFileSync(join(dir, file), 'utf8').replace(/^\s*BEGIN\s*;/im, '').replace(/^\s*COMMIT\s*;/im, '');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO flowguard_migrations (name) VALUES ($1)', [file]);
        await client.query('COMMIT');
        console.log(`Applied ${file}`);
      } catch (error) { await client.query('ROLLBACK'); throw error; }
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock(74629183)').catch(() => undefined);
    client.release();
    await pool.end();
  }
}
migrate().catch(error => { console.error(error.message); process.exitCode = 1; });
