ALTER TABLE public.venues ADD COLUMN IF NOT EXISTS district text;
ALTER TABLE public.venues ADD COLUMN IF NOT EXISTS category text;
UPDATE public.venues SET district = COALESCE(district, 'Kasaragod'), category = COALESCE(category, 'turf');
ALTER TABLE public.venues ADD CONSTRAINT venues_category_allowed CHECK (category IS NULL OR category IN ('turf', 'game_zone', 'gym'));
CREATE INDEX IF NOT EXISTS venues_district_category_status_idx ON public.venues (district, category, status);
CREATE INDEX IF NOT EXISTS venues_city_idx ON public.venues (city);

CREATE TABLE public.game_zone_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  name text NOT NULL,
  resource_type text NOT NULL,
  description text,
  hourly_rate numeric NOT NULL DEFAULT 0 CHECK (hourly_rate >= 0),
  session_duration_minutes integer NOT NULL DEFAULT 60 CHECK (session_duration_minutes BETWEEN 15 AND 720),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX game_zone_resources_venue_active_idx ON public.game_zone_resources (venue_id, is_active);
GRANT SELECT ON public.game_zone_resources TO anon, authenticated;
GRANT ALL ON public.game_zone_resources TO service_role;
ALTER TABLE public.game_zone_resources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved Game Zone resources are public" ON public.game_zone_resources FOR SELECT TO anon, authenticated USING (is_active AND EXISTS (SELECT 1 FROM public.venues v WHERE v.id = venue_id AND v.status = 'approved'::public.venue_status AND v.category = 'game_zone'));

CREATE TABLE public.game_zone_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  resource_id uuid NOT NULL REFERENCES public.game_zone_resources(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  total_amount numeric NOT NULL CHECK (total_amount >= 0),
  booking_status text NOT NULL DEFAULT 'pending' CHECK (booking_status IN ('pending', 'confirmed', 'cancelled', 'completed')),
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'partial', 'paid', 'refunded', 'failed')),
  hold_expires_at timestamptz NOT NULL DEFAULT (now() + interval '15 minutes'),
  razorpay_order_id text,
  razorpay_payment_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT game_zone_booking_time_order CHECK (ends_at > starts_at)
);
CREATE INDEX game_zone_bookings_resource_time_idx ON public.game_zone_bookings (resource_id, starts_at, ends_at);
CREATE INDEX game_zone_bookings_venue_date_idx ON public.game_zone_bookings (venue_id, starts_at DESC);
CREATE INDEX game_zone_bookings_user_created_idx ON public.game_zone_bookings (user_id, created_at DESC);
GRANT SELECT ON public.game_zone_bookings TO authenticated;
GRANT ALL ON public.game_zone_bookings TO service_role;
ALTER TABLE public.game_zone_bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players and admins view Game Zone bookings" ON public.game_zone_bookings FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE OR REPLACE FUNCTION public.prevent_game_zone_booking_overlap()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.booking_status NOT IN ('pending', 'confirmed') THEN
    RETURN NEW;
  END IF;
  IF NEW.booking_status = 'pending' AND NEW.hold_expires_at <= now() THEN
    RETURN NEW;
  END IF;
  PERFORM 1 FROM public.game_zone_resources WHERE id = NEW.resource_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Game Zone resource not found';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.game_zone_bookings b
    WHERE b.resource_id = NEW.resource_id
      AND b.id <> NEW.id
      AND b.starts_at < NEW.ends_at
      AND b.ends_at > NEW.starts_at
      AND (b.booking_status = 'confirmed' OR (b.booking_status = 'pending' AND b.hold_expires_at > now()))
  ) THEN
    RAISE EXCEPTION 'That Game Zone time is no longer available';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.prevent_game_zone_booking_overlap() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prevent_game_zone_booking_overlap() TO service_role;
CREATE TRIGGER game_zone_booking_prevent_overlap
BEFORE INSERT OR UPDATE OF resource_id, starts_at, ends_at, booking_status, hold_expires_at
ON public.game_zone_bookings
FOR EACH ROW EXECUTE FUNCTION public.prevent_game_zone_booking_overlap();

CREATE TABLE public.gym_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  name text NOT NULL,
  period_type text NOT NULL CHECK (period_type IN ('day', 'month')),
  price numeric NOT NULL CHECK (price >= 0),
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX gym_plans_venue_active_idx ON public.gym_plans (venue_id, is_active);
GRANT SELECT ON public.gym_plans TO anon, authenticated;
GRANT ALL ON public.gym_plans TO service_role;
ALTER TABLE public.gym_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Active plans at approved gyms are public" ON public.gym_plans FOR SELECT TO anon, authenticated USING (is_active AND EXISTS (SELECT 1 FROM public.venues v WHERE v.id = venue_id AND v.status = 'approved'::public.venue_status AND v.category = 'gym'));

CREATE TABLE public.gym_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.gym_plans(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  amount_paid numeric NOT NULL CHECK (amount_paid >= 0),
  membership_status text NOT NULL DEFAULT 'pending' CHECK (membership_status IN ('pending', 'active', 'expired', 'cancelled')),
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'partial', 'paid', 'refunded', 'failed')),
  razorpay_order_id text,
  razorpay_payment_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gym_membership_time_order CHECK (ends_at > starts_at)
);
CREATE INDEX gym_memberships_venue_created_idx ON public.gym_memberships (venue_id, created_at DESC);
CREATE INDEX gym_memberships_user_created_idx ON public.gym_memberships (user_id, created_at DESC);
GRANT SELECT ON public.gym_memberships TO authenticated;
GRANT ALL ON public.gym_memberships TO service_role;
ALTER TABLE public.gym_memberships ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players and admins view memberships" ON public.gym_memberships FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE TABLE public.review_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  object_path text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX review_photos_review_created_idx ON public.review_photos (review_id, created_at);
CREATE INDEX review_photos_venue_created_idx ON public.review_photos (venue_id, created_at DESC);
GRANT SELECT ON public.review_photos TO anon, authenticated;
GRANT ALL ON public.review_photos TO service_role;
ALTER TABLE public.review_photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public sees photos on approved venue reviews" ON public.review_photos FOR SELECT TO anon USING (EXISTS (SELECT 1 FROM public.reviews r JOIN public.venues v ON v.id = r.venue_id WHERE r.id = review_id AND r.venue_id = venue_id AND v.status = 'approved'::public.venue_status));
CREATE POLICY "Players and admins view approved or owned review photos" ON public.review_photos FOR SELECT TO authenticated USING ((user_id = (select auth.uid())) OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)) OR EXISTS (SELECT 1 FROM public.reviews r JOIN public.venues v ON v.id = r.venue_id WHERE r.id = review_id AND r.venue_id = venue_id AND v.status = 'approved'::public.venue_status));