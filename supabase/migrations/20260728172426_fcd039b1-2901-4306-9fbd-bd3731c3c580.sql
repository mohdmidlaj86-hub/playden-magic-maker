DROP POLICY IF EXISTS "Users book free slots" ON public.slots;
CREATE POLICY "Users book free slots" ON public.slots FOR UPDATE TO authenticated
  USING (is_booked = false OR EXISTS (SELECT 1 FROM public.bookings b WHERE b.id = slots.booking_id AND b.user_id = auth.uid()))
  WITH CHECK (booking_id IS NULL OR EXISTS (SELECT 1 FROM public.bookings b WHERE b.id = slots.booking_id AND b.user_id = auth.uid()));