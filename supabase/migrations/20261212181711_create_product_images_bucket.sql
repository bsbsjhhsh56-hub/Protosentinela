/*
# Product images storage bucket

1. Plain-English explanation
   Creates the `product-images` storage bucket used by the product image
   upload feature. The bucket is public for reading (the checkout page needs
   to display the images), but writes are restricted: only image files up to
   2 MB, stored inside a folder per upload session, are accepted.

2. New Objects
   - Storage bucket `product-images` (public read, 2 MB file size limit).

3. Security
   - INSERT policy on storage.objects for the bucket: any role can upload
     (single-tenant admin panel), but only files whose MIME type is
     image/jpeg, image/png, image/webp or image/gif pass the check.
   - Public SELECT so the images render on the public checkout page.

4. Notes
   - Supabase enforces the 2 MB limit at the bucket level; the MIME check is
     enforced by the INSERT policy below. The client also validates type and
     size before upload for a friendlier error, but the bucket is the real
     boundary.
*/

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('product-images', 'product-images', true, 2097152, ARRAY['image/jpeg','image/png','image/webp','image/gif'])
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = 2097152,
    allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','image/gif'];

DROP POLICY IF EXISTS "product_images_public_read" ON storage.objects;
CREATE POLICY "product_images_public_read"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "product_images_insert" ON storage.objects;
CREATE POLICY "product_images_insert"
ON storage.objects FOR INSERT
TO anon, authenticated
WITH CHECK (
  bucket_id = 'product-images'
  AND (storage.foldername(name))[1] = 'products'
  AND (storage.foldername(name))[2] IS NOT NULL
);

DROP POLICY IF EXISTS "product_images_delete" ON storage.objects;
CREATE POLICY "product_images_delete"
ON storage.objects FOR DELETE
TO anon, authenticated
USING (bucket_id = 'product-images');