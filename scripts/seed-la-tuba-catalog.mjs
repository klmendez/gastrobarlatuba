import fs from "node:fs";
import pg from "pg";
import { CARTA } from "../src/data/carta.ts";
import { COCTELES } from "../src/data/cartaCocteles.ts";

const localEnvUrl = new URL("../supabase/.env.database.local", import.meta.url);
const line = fs.readFileSync(localEnvUrl, "utf8").split(/\r?\n/).find(value => value.startsWith("SUPABASE_DB_URL="));
const connectionString = process.env.SUPABASE_DB_URL || line?.slice("SUPABASE_DB_URL=".length).trim();
if (!connectionString) throw new Error("Falta SUPABASE_DB_URL");

const products = [
  ...CARTA.flatMap(category => category.products.map(item => ({
    ...item,
    category: category.name,
    type: "carta",
    price: Number(item.price.match(/^\$([\d.]+)/)?.[1].replaceAll(".", "")),
  }))),
  ...COCTELES.map(item => ({ ...item, category: "Cócteles", type: "bebida", image: null })),
];
if (products.some(item => !Number.isSafeInteger(item.price) || item.price <= 0)) {
  throw new Error("Hay productos sin un precio válido en la carta.");
}

const client = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query("begin");
  await client.query(`
    update public.catalog_items
    set name = 'Picada tradicional · Personal'
    where business = 'la_tuba' and item_type = 'carta' and lower(name) = 'picada'
      and not exists (
        select 1 from public.catalog_items
        where business = 'la_tuba' and lower(name) = 'picada tradicional · personal'
      )
  `);
  for (const item of products) {
    await client.query(`
      insert into public.catalog_items (name, description, category, item_type, price, image_url, available, business)
      values ($1, $2, $3, $4, $5, $6, true, 'la_tuba')
      on conflict (business, lower(name)) do update set
        description = excluded.description,
        category = excluded.category,
        item_type = excluded.item_type,
        price = excluded.price,
        image_url = coalesce(catalog_items.image_url, excluded.image_url),
        updated_at = now()
      where (catalog_items.description, catalog_items.category, catalog_items.item_type, catalog_items.price, catalog_items.image_url)
        is distinct from (excluded.description, excluded.category, excluded.item_type, excluded.price, coalesce(catalog_items.image_url, excluded.image_url))
    `, [item.name, item.description, item.category, item.type, item.price, item.image || null]);
  }
  await client.query("commit");
  console.log(`Carta de La Tuba cargada: ${products.length} productos.`);
} catch (error) {
  await client.query("rollback");
  throw error;
} finally {
  await client.end();
}
