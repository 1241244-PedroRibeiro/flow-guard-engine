const { Pool } = require('pg');
const argon2 = require('argon2');
require('dotenv').config();

async function createAdmin() {
  const email = (process.env.BOOTSTRAP_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD || '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255 || password.length < 12 || password.length > 1024) {
    throw new Error('Provide a valid BOOTSTRAP_ADMIN_EMAIL and a password of 12–1024 characters.');
  }
  const pool = new Pool(process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL } : {
    host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT || 5433),
    user: process.env.DB_USER || 'flowguard_user', password: process.env.DB_PASSWORD || 'flowguard_password',
    database: process.env.DB_NAME || 'flowguard_db',
  });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(74629184)');
    const existing = await client.query(`SELECT 1 FROM users u JOIN user_roles r ON r.user_id = u.id
      WHERE u.status = 'ACTIVE' AND r.role = 'ADMINISTRATOR' LIMIT 1`);
    if (existing.rowCount) throw new Error('An active administrator already exists.');
    const hash = await argon2.hash(password, { type: argon2.argon2id });
    const { rows } = await client.query(`INSERT INTO users (first_name, last_name, email, password_hash, status)
      VALUES ('System', 'Administrator', $1, $2, 'ACTIVE') RETURNING id`, [email, hash]);
    await client.query(`INSERT INTO user_roles (user_id, role) VALUES ($1, 'ADMINISTRATOR')`, [rows[0].id]);
    await client.query('COMMIT');
    console.log('Initial administrator created. Remove the bootstrap credentials from the environment.');
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); await pool.end(); }
}
createAdmin().catch(error => { console.error(error.message); process.exitCode = 1; });
