DROP POLICY "Public sees photos on approved venue reviews" ON public.review_photos;
DROP POLICY "Players and admins view approved or owned review photos" ON public.review_photos;
DROP POLICY "Players attach photos to their own reviews" ON public.review_photos;
CREATE POLICY "Public sees photos on approved venue reviews" ON public.review_photos FOR SELECT TO anon USING (
  EXISTS (
    SELECT 1 FROM public.reviews r JOIN public.venues v ON v.id = r.venue_id
    WHERE r.id = review_photos.review_id
      AND r.venue_id = review_photos.venue_id
      AND v.status = 'approved'::public.venue_status
  )
);
CREATE POLICY "Players and admins view approved or owned review photos" ON public.review_photos FOR SELECT TO authenticated USING (
  user_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  OR EXISTS (
    SELECT 1 FROM public.reviews r JOIN public.venues v ON v.id = r.venue_id
    WHERE r.id = review_photos.review_id
      AND r.venue_id = review_photos.venue_id
      AND v.status = 'approved'::public.venue_status
  )
);
CREATE POLICY "Players attach photos to their own reviews" ON public.review_photos FOR INSERT TO authenticated WITH CHECK (
  user_id = (select auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.reviews r
    WHERE r.id = review_photos.review_id
      AND r.venue_id = review_photos.venue_id
      AND r.user_id = (select auth.uid())
  )
  AND (storage.foldername(object_path))[1] = (select auth.uid())::text
  AND (storage.foldername(object_path))[2] = review_photos.review_id::text
);