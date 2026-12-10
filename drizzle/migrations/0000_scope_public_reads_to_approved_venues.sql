DROP POLICY IF EXISTS "Slots public read" ON public.slots;
CREATE POLICY "Approved venue slots readable"
ON public.slots
FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.venues AS venue
    WHERE venue.id = slots.venue_id
      AND venue.status = 'approved'
  )
);

DROP POLICY IF EXISTS "Reviews public read" ON public.reviews;
CREATE POLICY "Approved venue reviews readable"
ON public.reviews
FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.venues AS venue
    WHERE venue.id = reviews.venue_id
      AND venue.status = 'approved'
  )
);

DROP POLICY IF EXISTS "Venue photos readable" ON storage.objects;
CREATE POLICY "Approved venue photos readable"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'venue-photos'
  AND EXISTS (
    SELECT 1
    FROM public.venues AS venue
    WHERE venue.id::text = (storage.foldername(name))[1]
      AND venue.status = 'approved'
  )
);