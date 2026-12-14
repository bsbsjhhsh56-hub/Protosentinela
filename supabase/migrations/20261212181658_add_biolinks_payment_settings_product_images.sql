/*
# Biolinks, product images, payment settings and Pix credentials

1. Plain-English explanation
   Adds three features to the checkout platform:
   - Biolink pages: a public page that groups several checkouts (products) as
     clickable cards behind a single link.
   - Product images: each product can have an image stored in Supabase
     Storage, shown next to the product info in the public checkout.
   - Nexus gateway integration: payment settings table holding the gateway
     credentials (Client ID, Client Secret / API Token, Pix key). Secrets are
     stored server-side and only exposed to the edge function via the
     service role — the anon browser client can never read them.

2. New Tables
   - `biolinks`
     - `id` (uuid, primary key)
     - `slug` (text, unique, not null) — public URL path, lowercase
     - `title` (text, not null) — page heading
     - `subtitle` (text) — optional subheading
     - `created_at` (timestamp)

   - `biolink_items`
     - `id` (uuid, primary key)
     - `biolink_id` (uuid, references biolinks, cascade delete)
     - `product_id` (uuid, references products, cascade delete)
     - `position` (integer) — display order of the card
     Unique on (biolink_id, product_id) to avoid duplicate cards.

   - `payment_settings`
     - `id` (integer primary key, always 1 — single row)
     - `nexus_enabled` (boolean) — turn Pix generation on/off
     - created/updated timestamps

3. Modified Tables
   - `products`: adds `image_path` (text, nullable) — path of the product
     image inside the `product-images` storage bucket.

4. Security
   - RLS enabled on biolinks, biolink_items.
   - biolinks and biolink_items are public read (public page) and public
     write (admin panel is same-page, no auth) — consistent with existing
     single-tenant policy model.
   - `payment_settings`: RLS ON with NO policies for anon/authenticated —
     the browser can neither read nor write it. Only `service_role` (edge
     functions) touches it. The write path is the `save-payment-settings`
     edge function, which does NOT echo secret values back to the browser.
   - `products.image_path`: readable (public checkout needs it); writable by
     anon per the existing single-tenant model.

5. Notes
   - The Pix charge is created server-side in an edge function that reads
     the credentials with the service role, so the browser never sees them.
*/

CREATE TABLE IF NOT EXISTS biolinks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  subtitle text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS biolink_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  biolink_id uuid NOT NULL REFERENCES biolinks(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS biolink_items_unique
ON biolink_items (biolink_id, product_id);

CREATE TABLE IF NOT EXISTS payment_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  nexus_client_id text DEFAULT '',
  nexus_client_secret text DEFAULT '',
  nexus_api_token text DEFAULT '',
  nexus_pix_key text DEFAULT '',
  nexus_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO payment_settings (id) VALUES (1) ON CONFLICT DO NOTHING;

ALTER TABLE products ADD COLUMN IF NOT EXISTS image_path text;

ALTER TABLE biolinks ENABLE ROW LEVEL SECURITY;
ALTER TABLE biolink_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON biolinks TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON biolink_items TO anon, authenticated;
GRANT SELECT (id, nexus_enabled, updated_at) ON payment_settings TO anon, authenticated;
GRANT UPDATE (image_path) ON products TO anon, authenticated;
GRANT ALL ON payment_settings TO service_role;

DROP POLICY IF EXISTS "public_read_biolinks" ON biolinks;
CREATE POLICY "public_read_biolinks" ON biolinks FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_write_biolinks" ON biolinks;
CREATE POLICY "public_write_biolinks" ON biolinks FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public_update_biolinks" ON biolinks;
CREATE POLICY "public_update_biolinks" ON biolinks FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "public_delete_biolinks" ON biolinks;
CREATE POLICY "public_delete_biolinks" ON biolinks FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_biolink_items" ON biolink_items;
CREATE POLICY "public_read_biolink_items" ON biolink_items FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_write_biolink_items" ON biolink_items;
CREATE POLICY "public_write_biolink_items" ON biolink_items FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public_delete_biolink_items" ON biolink_items;
CREATE POLICY "public_delete_biolink_items" ON biolink_items FOR DELETE
TO anon, authenticated USING (true);

-- payment_settings: no anon/authenticated policies. Browser cannot read
-- secrets; the edge function uses service_role which bypasses RLS but has
-- explicit grants above.