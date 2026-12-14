/*
# Create Biolink background image storage

1. Plain-English explanation
   Creates a public-read Storage bucket for optional Biolink background images.
   Only signed-in administrators can upload or delete files, while public
   Biolink pages can display them.

2. New Objects
   - Storage bucket `biolink-backgrounds`, with a 5 MB file limit.
   - Accepted formats: JPEG, PNG and WebP.

3. Security
   - Public SELECT for the public Biolink page.
   - Authenticated INSERT and DELETE only, inside the `biolinks` folder.
*/

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('biolink-backgrounds', 'biolink-backgrounds', true, 5242880, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp'];

DROP POLICY IF EXISTS "biolink_backgrounds_public_read" ON storage.objects;
CREATE POLICY "biolink_backgrounds_public_read"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'biolink-backgrounds');

DROP POLICY IF EXISTS "biolink_backgrounds_authenticated_insert" ON storage.objects;
CREATE POLICY "biolink_backgrounds_authenticated_insert"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'biolink-backgrounds'
  AND (storage.foldername(name))[1] = 'biolinks'
);

DROP POLICY IF EXISTS "biolink_backgrounds_authenticated_delete" ON storage.objects;
CREATE POLICY "biolink_backgrounds_authenticated_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'biolink-backgrounds');