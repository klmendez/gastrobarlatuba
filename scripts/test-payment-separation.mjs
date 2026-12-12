import fs from 'node:fs';
import assert from 'node:assert/strict';
import pg from 'pg';

const line = fs.readFileSync(new URL('../supabase/.env.database.local', import.meta.url), 'utf8')
  .split(/\r?\n/).find(value => value.startsWith('SUPABASE_DB_URL='));
const client = new pg.Client({ connectionString: process.env.SUPABASE_DB_URL || line?.slice(16).trim(), ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
await client.connect();
try {
  await client.query('begin');
  await client.query(fs.readFileSync(new URL('../supabase/migrations/20261205_payment_operation_separation.sql', import.meta.url), 'utf8'));
  const { rows: [admin] } = await client.query("select id,email from auth.users where lower(email) in (select email from public.admin_emails) limit 1");
  assert.ok(admin, 'Se necesita un administrador para probar los permisos.');
  await client.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: admin.id, email: admin.email, role: 'authenticated' })]);
  const { rows: [order] } = await client.query("insert into public.orders(order_number, business, customer, items, subtotal, delivery, total, service, payment_method, status) values($1,'la_tuba',$2,'[]',10000,0,10000,'local','Efectivo','preparando') returning id", [`LT-test-${crypto.randomUUID()}`, { nombres: 'Prueba', celular: '3000000000' }]);
  const key = crypto.randomUUID();
  await client.query('set local role authenticated');
  await client.query("select public.record_order_payment($1,4000,'Efectivo',$2,'Abono')", [order.id, key]);
  await client.query("select public.record_order_payment($1,4000,'Efectivo',$2,'Abono')", [order.id, key]);
  let result = await client.query('select status, paid_total from public.orders where id=$1', [order.id]);
  assert.deepEqual(result.rows[0], { status: 'preparando', paid_total: 4000 });
  await client.query('savepoint missing_reason');
  await assert.rejects(client.query("select public.record_order_payment($1,-4000,'Efectivo',$2,'')", [order.id, crypto.randomUUID()]), /motivo/);
  await client.query('rollback to savepoint missing_reason');
  await client.query("select public.record_order_payment($1,-4000,'Efectivo',$2,'Corrección de prueba')", [order.id, crypto.randomUUID()]);
  result = await client.query('select status, paid_total from public.orders where id=$1', [order.id]);
  assert.deepEqual(result.rows[0], { status: 'preparando', paid_total: 0 });
  result = await client.query('select * from public.la_tuba_payment_history($1)', [order.id]);
  assert.equal(result.rows.length, 2);
  assert.ok(result.rows.every(payment => payment.actor === admin.email));
  assert.equal(result.rows.find(payment => payment.amount < 0)?.note, 'Corrección de prueba');
  await client.query('reset role');
  await client.query("insert into public.la_tuba_staff(email,role,active) values(lower($1),'caja',true) on conflict(email) do update set role='caja',active=true", [admin.email]);
  await client.query('set local role authenticated');
  const staffKey = crypto.randomUUID();
  await client.query("select public.staff_collect_order($1,2000,'Efectivo',$2)", [order.id, staffKey]);
  result = await client.query('select * from public.la_tuba_staff_payment_receipt($1)', [staffKey]);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].amount, 2000);
  assert.equal(result.rows[0].actor, admin.email);
  result = await client.query('select status, paid_total from public.orders where id=$1', [order.id]);
  assert.deepEqual(result.rows[0], { status: 'preparando', paid_total: 2000 });
  console.log('Cobro, reintento, devolución, estado operativo y responsable verificados.');
} finally {
  await client.query('rollback');
  await client.end();
}
