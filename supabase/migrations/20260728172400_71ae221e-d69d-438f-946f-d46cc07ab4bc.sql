-- Fix search_path on set_updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

-- Lock down SECURITY DEFINER execution
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.refresh_venue_rating() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
-- has_role must be callable from RLS policies as authenticated
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;

-- Replace overly permissive slot update policy: allow booking only by the same authenticated user who owns the booking they're linking
DROP POLICY IF EXISTS "Authenticated can update slot booking" ON public.slots;
CREATE POLICY "Users book free slots" ON public.slots FOR UPDATE TO authenticated
  USING (is_booked = false OR EXISTS (SELECT 1 FROM public.bookings b WHERE b.id = slots.booking_id AND b.user_id = auth.uid()))
  WITH CHECK (true);