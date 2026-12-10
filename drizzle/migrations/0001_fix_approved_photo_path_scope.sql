DROP POLICY IF EXISTS "Approved venue photos readable" ON storage.objects;
CREATE POLICY "Approved venue photos readable"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'venue-photos'
  AND EXISTS (
    SELECT 1
    FROM public.venues AS venue
    WHERE venue.id::text = (storage.foldername(objects.name))[1]
      AND venue.status = 'approved'
  )
);