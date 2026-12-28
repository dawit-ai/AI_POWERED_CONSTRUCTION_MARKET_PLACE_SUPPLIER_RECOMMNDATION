import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const client = new PGlite();
const db = drizzle(client);

async function createUser(role: 'buyer' | 'supplier' | 'admin', suffix: string): Promise<string> {
  const result = await client.query<{ id: string }>(
    `INSERT INTO users (email, password_hash, role, account_status, email_verified_at)
     VALUES ($1, 'hash', $2, 'active', now())
     RETURNING id`,
    [`${suffix}@example.com`, role],
  );
  return result.rows[0]!.id;
}

describe('Phase 2 database schema and migration', () => {
  beforeAll(async () => {
    await migrate(db, { migrationsFolder: './src/db/migrations' });
  });

  afterAll(async () => {
    await client.close();
  });

  it('creates all 30 tables and the default settings table', async () => {
    const tables = await client.query<{ count: number }>(
      `SELECT count(*)::int AS count
       FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
    );

    expect(tables.rows[0]?.count).toBe(30);

    await client.query(
      `INSERT INTO system_settings (key, value, description)
       VALUES ('delivery.fallback_speed_kmh', '25'::jsonb, 'Fallback speed')`,
    );

    const setting = await client.query<{ value: unknown }>(
      `SELECT value FROM system_settings WHERE key = 'delivery.fallback_speed_kmh'`,
    );
    expect(setting.rows[0]?.value).toBe(25);
  });

  it('allows only one default address per buyer', async () => {
    const buyerId = await createUser('buyer', 'address-buyer');

    await client.query(
      `INSERT INTO buyer_addresses
       (buyer_id, label, recipient_name, phone, address_description, latitude, longitude, is_default)
       VALUES ($1, 'Site', 'Buyer One', '0911000000', 'Addis Ababa', 9.03, 38.74, true)`,
      [buyerId],
    );

    await expect(
      client.query(
        `INSERT INTO buyer_addresses
         (buyer_id, label, recipient_name, phone, address_description, latitude, longitude, is_default)
         VALUES ($1, 'Store', 'Buyer One', '0911000000', 'Addis Ababa', 9.04, 38.75, true)`,
        [buyerId],
      ),
    ).rejects.toThrow();

    await client.query(
      `INSERT INTO buyer_addresses
       (buyer_id, label, recipient_name, phone, address_description, latitude, longitude, is_default)
       VALUES ($1, 'Store', 'Buyer One', '0911000000', 'Addis Ababa', 9.04, 38.75, false)`,
      [buyerId],
    );

    const count = await client.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM buyer_addresses WHERE buyer_id = $1`,
      [buyerId],
    );
    expect(count.rows[0]?.count).toBe(2);
  });

  it('enforces one active offer per supplier/material and non-negative stock', async () => {
    const supplierId = await createUser('supplier', 'offer-supplier');
    const category = await client.query<{ id: string }>(
      `INSERT INTO categories (name, slug) VALUES ('Cement', 'cement') RETURNING id`,
    );
    const categoryId = category.rows[0]!.id;
    const material = await client.query<{ id: string }>(
      `INSERT INTO materials (category_id, name, unit)
       VALUES ($1, 'OPC 42.5 Cement', 'bag') RETURNING id`,
      [categoryId],
    );
    const materialId = material.rows[0]!.id;

    await client.query(
      `INSERT INTO supplier_offers
       (supplier_id, material_id, unit_price, stock_quantity, preparation_minutes, is_active)
       VALUES ($1, $2, 650, 100, 60, true)`,
      [supplierId, materialId],
    );

    await expect(
      client.query(
        `INSERT INTO supplier_offers
         (supplier_id, material_id, unit_price, stock_quantity, preparation_minutes, is_active)
         VALUES ($1, $2, 640, 80, 60, true)`,
        [supplierId, materialId],
      ),
    ).rejects.toThrow();

    await client.query(
      `INSERT INTO supplier_offers
       (supplier_id, material_id, unit_price, stock_quantity, preparation_minutes, is_active)
       VALUES ($1, $2, 640, 80, 60, false)`,
      [supplierId, materialId],
    );

    await expect(
      client.query(
        `INSERT INTO supplier_offers
         (supplier_id, material_id, unit_price, stock_quantity, preparation_minutes, is_active)
         VALUES ($1, $2, 640, -1, 60, false)`,
        [supplierId, materialId],
      ),
    ).rejects.toThrow();
  });

  it('creates the critical uniqueness, history, and performance indexes', async () => {
    const indexes = await client.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes WHERE schemaname = 'public'`,
    );
    const names = new Set(indexes.rows.map((row) => row.indexname));

    expect(names.has('buyer_addresses_one_default_per_buyer_idx')).toBe(true);
    expect(names.has('supplier_offers_one_active_per_material_idx')).toBe(true);
    expect(names.has('reviews_order_id_unique_idx')).toBe(true);
    expect(names.has('orders_response_deadline_idx')).toBe(true);
    expect(names.has('orders_payment_deadline_idx')).toBe(true);
    expect(names.has('notifications_created_at_idx')).toBe(true);
  });
});
