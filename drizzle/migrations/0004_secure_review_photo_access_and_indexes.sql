CREATE INDEX gym_memberships_plan_id_idx ON public.gym_memberships (plan_id);

CREATE POLICY "Players upload photos to their own reviews" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'review-photos'
  AND (storage.foldername(name))[1] = (select auth.uid())::text
  AND EXISTS (
    SELECT 1 FROM public.reviews r
    WHERE r.id::text = (storage.foldername(name))[2]
      AND r.user_id = (select auth.uid())
  )
);
CREATE POLICY "Players read photos from their own reviews" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'review-photos'
  AND (storage.foldername(name))[1] = (select auth.uid())::text
  AND EXISTS (
    SELECT 1 FROM public.reviews r
    WHERE r.id::text = (storage.foldername(name))[2]
      AND r.user_id = (select auth.uid())
  )
);
CREATE POLICY "Players delete photos from their own reviews" ON storage.objects FOR DELETE TO authenticated USING (
  bucket_id = 'review-photos'
  AND (storage.foldername(name))[1] = (select auth.uid())::text
  AND EXISTS (
    SELECT 1 FROM public.reviews r
    WHERE r.id::text = (storage.foldername(name))[2]
      AND r.user_id = (select auth.uid())
  )
);

CREATE POLICY "Players attach photos to their own reviews" ON public.review_photos FOR INSERT TO authenticated WITH CHECK (
  user_id = (select auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.reviews r
    WHERE r.id = review_id AND r.venue_id = venue_id AND r.user_id = (select auth.uid())
  )
  AND (storage.foldername(object_path))[1] = (select auth.uid())::text
  AND (storage.foldername(object_path))[2] = review_id::text
);
CREATE POLICY "Players remove photos from their own reviews" ON public.review_photos FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
GRANT INSERT, DELETE ON public.review_photos TO authenticated;