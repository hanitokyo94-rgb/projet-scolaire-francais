// Quick connectivity check for the Aiven Postgres used by the dashboard.
import pg from 'pg';

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL missing'); process.exit(1); }

const pool = new pg.Pool({ connectionString: url, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
try {
  const r = await pool.query('select count(*)::int as n from cloud_json_documents');
  console.log('cloud_json_documents rows:', r.rows[0].n);
  const s = await pool.query('select count(*)::int as n from subscriptions');
  console.log('subscriptions rows:', s.rows[0].n);
  console.log('POSTGRES OK ✅');
} catch (e) {
  console.error('PG ERROR:', e.message);
} finally {
  await pool.end();
}
