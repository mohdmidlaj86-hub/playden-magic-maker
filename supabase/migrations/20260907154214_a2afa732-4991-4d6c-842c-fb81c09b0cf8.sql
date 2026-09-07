CREATE POLICY "Admins manage venue photos" ON storage.objects FOR ALL TO authenticated
USING (bucket_id = 'venue-photos' AND public.has_role(auth.uid(), 'admin'))
WITH CHECK (bucket_id = 'venue-photos' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Venue photos readable" ON storage.objects FOR SELECT TO authenticated, anon
USING (bucket_id = 'venue-photos');
