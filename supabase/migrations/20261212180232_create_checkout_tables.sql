/*
# Checkout platform: products, fees, orders and order items

1. Plain-English explanation
   This migration creates the storage for a custom checkout platform:
   - Products that can be sold in the checkout.
   - Up to 10 configurable fees (taxas) applied at checkout, either as a
     percentage of the subtotal or a fixed amount.
   - Orders and order items so each purchase records which fees were applied
     and the final totals at the moment of purchase.

2. New Tables
   - `products`
     - `id` (uuid, primary key)
     - `name` (text, not null) — product name shown in checkout
     - `description` (text) — optional description
     - `price_cents` (integer, not null) — price in cents to avoid float bugs
     - `active` (boolean, default true) — inactive products hidden from checkout
     - `created_at` (timestamp)

   - `fees`
     - `id` (uuid, primary key)
     - `label` (text, not null) — fee name shown to the buyer, e.g. "Taxa de serviço"
     - `kind` (text, not null, check 'percent' or 'fixed') — how the fee is calculated
     - `value` (numeric, not null) — percent (0-100) or cents for fixed
     - `enabled` (boolean, default true) — toggle fee on/off
     - `position` (integer) — display order, max 10 enforced in app
     - `created_at` (timestamp)

   - `orders`
     - `id` (uuid, primary key)
     - `customer_name` (text)
     - `customer_email` (text)
     - `subtotal_cents` (integer, not null)
     - `fees_total_cents` (integer, not null)
     - `total_cents` (integer, not null)
     - `fee_snapshot` (jsonb) — exact fees applied, for auditing
     - `created_at` (timestamp)

   - `order_items`
     - `id` (uuid, primary key)
     - `order_id` (uuid, references orders, cascade delete)
     - `product_id` (uuid, references products)
     - `product_name` (text) — snapshot of name at purchase time
     - `unit_price_cents` (integer) — snapshot of price at purchase time
     - `quantity` (integer, not null)

3. Security
   - RLS enabled on all four tables.
   - Single-tenant, no sign-in: policies allow `anon` + `authenticated` to
     read/write because the checkout is intentionally public and the admin
     panel is part of the same page.
   - Explicit GRANTs for `anon` and `authenticated` matching the app queries.

4. Notes
   - Prices stored in cents (integers) to eliminate rounding bugs in totals.
   - `fee_snapshot` keeps a record of each fee at purchase time even if fees
     change later.
*/

CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text DEFAULT '',
  price_cents integer NOT NULL CHECK (price_cents >= 0),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('percent', 'fixed')),
  value numeric NOT NULL CHECK (value >= 0),
  enabled boolean NOT NULL DEFAULT true,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name text DEFAULT '',
  customer_email text DEFAULT '',
  subtotal_cents integer NOT NULL,
  fees_total_cents integer NOT NULL,
  total_cents integer NOT NULL,
  fee_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  unit_price_cents integer NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON products TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON fees TO anon, authenticated;
GRANT SELECT, INSERT ON orders TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON order_items TO anon, authenticated;

DROP POLICY IF EXISTS "public_read_products" ON products;
CREATE POLICY "public_read_products" ON products FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_write_products" ON products;
CREATE POLICY "public_write_products" ON products FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public_update_products" ON products;
CREATE POLICY "public_update_products" ON products FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "public_delete_products" ON products;
CREATE POLICY "public_delete_products" ON products FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_fees" ON fees;
CREATE POLICY "public_read_fees" ON fees FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_write_fees" ON fees;
CREATE POLICY "public_write_fees" ON fees FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public_update_fees" ON fees;
CREATE POLICY "public_update_fees" ON fees FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "public_delete_fees" ON fees;
CREATE POLICY "public_delete_fees" ON fees FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_orders" ON orders;
CREATE POLICY "public_read_orders" ON orders FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_insert_orders" ON orders;
CREATE POLICY "public_insert_orders" ON orders FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public_read_order_items" ON order_items;
CREATE POLICY "public_read_order_items" ON order_items FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_insert_order_items" ON order_items;
CREATE POLICY "public_insert_order_items" ON order_items FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public_update_order_items" ON order_items;
CREATE POLICY "public_update_order_items" ON order_items FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);