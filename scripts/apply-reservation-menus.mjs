import fs from 'node:fs';
import pg from 'pg';

const envFile = new URL('../supabase/.env.database.local', import.meta.url);
const line = fs.existsSync(envFile)
  ? fs.readFileSync(envFile, 'utf8').split(/\r?\n/).find(value => value.startsWith('SUPABASE_DB_URL='))
  : null;
const connectionString = process.env.SUPABASE_DB_URL || line?.slice('SUPABASE_DB_URL='.length).trim();
if (!connectionString) throw new Error('Falta la conexión a Supabase.');

const client = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
try {
  await client.connect();
  await client.query('begin');
  await client.query(fs.readFileSync(new URL('../supabase/migrations/20261216_reservation_menus.sql', import.meta.url), 'utf8'));
  await client.query(fs.readFileSync(new URL('../supabase/migrations/20261216_grouped_reservation_menu.sql', import.meta.url), 'utf8'));
  await client.query("notify pgrst, 'reload schema'");
  await client.query('commit');
  console.log('Migración de reservas y menús aplicada.');
} catch (error) {
  await client.query('rollback').catch(() => {});
  throw error;
} finally {
  await client.end().catch(() => {});
}
