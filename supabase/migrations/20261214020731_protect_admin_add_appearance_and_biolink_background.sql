/*
# Protect admin writes and add appearance settings

1. Plain-English explanation
   Adds the appearance controls requested for the checkout and Biolinks, and
   changes administrative writes to require a signed-in Supabase user. Public
   visitors can continue reading products, fees and Biolinks, and can create
   orders, but anonymous visitors can no longer edit the catalog, rates or
   Biolink pages.

2. New Tables
   - `appearance_settings`
     - `id` (integer, always 1)
     - `primary_color` (text) — main button/accent color
     - `card_color` (text) — product/card color
     - `checkout_background` (text) — public checkout background color
     - `created_at`, `updated_at` (timestamps)

3. Modified Tables
   - `biolinks`
     - `background_image_url` (text) — optional externally hosted background
     - `background_image_path` (text) — optional uploaded Storage path
     - `overlay_opacity` (numeric, 0 to 0.85) — dark overlay for readability

4. Security
   - Public SELECT remains available for public checkout and Biolink pages.
   - INSERT, UPDATE and DELETE on products, fees, biolinks and biolink_items
     now require the `authenticated` role.
   - Appearance settings are public-read and authenticated-write.
   - Product image uploads/deletes now require authentication; public image
     reads remain available.
   - Existing public order creation and status reads remain available for the
     checkout flow.

5. Important notes
   - No existing columns or rows are removed.
   - Existing public data remains visible; only administrative writes are
     restricted.
   - The frontend must sign in before opening `/admin`.
*/

CREATE TABLE IF NOT EXISTS appearance_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  primary_color text NOT NULL DEFAULT '#10b981',
  card_color text NOT NULL DEFAULT '#ffffff',
  checkout_background text NOT NULL DEFAULT '#f8fafc',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO appearance_settings (id) VALUES (1) ON CONFLICT DO NOTHING;

ALTER TABLE biolinks ADD COLUMN IF NOT EXISTS background_image_url text;
ALTER TABLE biolinks ADD COLUMN IF NOT EXISTS background_image_path text;
ALTER TABLE biolinks ADD COLUMN IF NOT EXISTS overlay_opacity numeric NOT NULL DEFAULT 0.45 CHECK (overlay_opacity >= 0 AND overlay_opacity <= 0.85);

ALTER TABLE appearance_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON appearance_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON appearance_settings TO authenticated;

REVOKE INSERT, UPDATE, DELETE ON products FROM anon;
REVOKE INSERT, UPDATE, DELETE ON fees FROM anon;
REVOKE INSERT, UPDATE, DELETE ON biolinks FROM anon;
REVOKE INSERT, UPDATE, DELETE ON biolink_items FROM anon;

GRANT SELECT ON products TO anon;
GRANT SELECT ON fees TO anon;
GRANT SELECT ON biolinks TO anon;
GRANT SELECT ON biolink_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON products TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON fees TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON biolinks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON biolink_items TO authenticated;

DROP POLICY IF EXISTS "public_write_products" ON products;
CREATE POLICY "authenticated_write_products" ON products FOR INSERT
TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_products" ON products;
CREATE POLICY "authenticated_update_products" ON products FOR UPDATE
TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_products" ON products;
CREATE POLICY "authenticated_delete_products" ON products FOR DELETE
TO authenticated USING (true);

DROP POLICY IF EXISTS "public_write_fees" ON fees;
CREATE POLICY "authenticated_write_fees" ON fees FOR INSERT
TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_fees" ON fees;
CREATE POLICY "authenticated_update_fees" ON fees FOR UPDATE
TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_fees" ON fees;
CREATE POLICY "authenticated_delete_fees" ON fees FOR DELETE
TO authenticated USING (true);

DROP POLICY IF EXISTS "public_write_biolinks" ON biolinks;
CREATE POLICY "authenticated_write_biolinks" ON biolinks FOR INSERT
TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_biolinks" ON biolinks;
CREATE POLICY "authenticated_update_biolinks" ON biolinks FOR UPDATE
TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_biolinks" ON biolinks;
CREATE POLICY "authenticated_delete_biolinks" ON biolinks FOR DELETE
TO authenticated USING (true);

DROP POLICY IF EXISTS "public_write_biolink_items" ON biolink_items;
CREATE POLICY "authenticated_write_biolink_items" ON biolink_items FOR INSERT
TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_biolink_items" ON biolink_items;
CREATE POLICY "authenticated_delete_biolink_items" ON biolink_items FOR DELETE
TO authenticated USING (true);

DROP POLICY IF EXISTS "appearance_public_read" ON appearance_settings;
CREATE POLICY "appearance_public_read" ON appearance_settings FOR SELECT
TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "appearance_authenticated_insert" ON appearance_settings;
CREATE POLICY "appearance_authenticated_insert" ON appearance_settings FOR INSERT
TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "appearance_authenticated_update" ON appearance_settings;
CREATE POLICY "appearance_authenticated_update" ON appearance_settings FOR UPDATE
TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "appearance_authenticated_delete" ON appearance_settings;
CREATE POLICY "appearance_authenticated_delete" ON appearance_settings FOR DELETE
TO authenticated USING (true);

DROP POLICY IF EXISTS "product_images_insert" ON storage.objects;
CREATE POLICY "product_images_insert_authenticated"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'product-images'
  AND (storage.foldername(name))[1] = 'products'
  AND (storage.foldername(name))[2] IS NOT NULL
);
DROP POLICY IF EXISTS "product_images_delete" ON storage.objects;
CREATE POLICY "product_images_delete_authenticated"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'product-images');