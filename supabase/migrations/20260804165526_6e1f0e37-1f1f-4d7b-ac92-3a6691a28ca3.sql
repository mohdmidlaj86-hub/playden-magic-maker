REVOKE SELECT ON public.slots FROM anon;
GRANT SELECT (id, venue_id, date, start_time, end_time, is_booked, created_at) ON public.slots TO anon;