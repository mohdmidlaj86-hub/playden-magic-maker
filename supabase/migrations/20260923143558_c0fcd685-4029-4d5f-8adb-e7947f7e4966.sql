CREATE TABLE public.venue_invites (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  venue_id UUID NOT NULL UNIQUE REFERENCES public.venues(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_used_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT ALL ON public.venue_invites TO service_role;
GRANT SELECT ON public.venue_invites TO authenticated;

ALTER TABLE public.venue_invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage venue invites"
ON public.venue_invites FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER venue_invites_updated_at
BEFORE UPDATE ON public.venue_invites
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();