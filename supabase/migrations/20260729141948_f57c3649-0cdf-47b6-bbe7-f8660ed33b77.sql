
-- 1) Lock down SECURITY DEFINER functions: revoke from public/anon/authenticated where not needed
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refresh_venue_rating() FROM PUBLIC, anon, authenticated;
-- has_role must remain callable by authenticated for RLS policies; revoke from public/anon only
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;

-- 2) Restrict profiles SELECT to the owner only
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Users can view own profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (auth.uid() = id);

-- 3) Hide slots.booking_id from public/anon readers via column-level privileges
REVOKE SELECT ON public.slots FROM anon;
GRANT SELECT (id, venue_id, date, start_time, end_time, is_booked, created_at) ON public.slots TO anon;
-- Also constrain authenticated to not read booking_id unless via owner/booker paths
REVOKE SELECT ON public.slots FROM authenticated;
GRANT SELECT (id, venue_id, date, start_time, end_time, is_booked, created_at) ON public.slots TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.slots TO authenticated;
