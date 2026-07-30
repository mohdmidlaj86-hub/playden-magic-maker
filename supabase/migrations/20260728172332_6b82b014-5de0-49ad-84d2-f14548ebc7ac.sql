-- ============================================================
-- ENUMS
-- ============================================================
CREATE TYPE public.app_role AS ENUM ('customer', 'owner', 'admin');
CREATE TYPE public.venue_status AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE public.booking_status AS ENUM ('pending', 'confirmed', 'cancelled', 'completed');
CREATE TYPE public.payment_status AS ENUM ('pending', 'partial', 'paid', 'refunded', 'failed');

-- ============================================================
-- UPDATED_AT HELPER
-- ============================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

-- ============================================================
-- PROFILES
-- ============================================================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create profile + default customer role on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'phone'
  );
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, COALESCE((NEW.raw_user_meta_data->>'role')::app_role, 'customer'::app_role))
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $$;

-- ============================================================
-- USER ROLES
-- ============================================================
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL DEFAULT 'customer',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

-- Admin can see all roles
CREATE POLICY "Admins can view all roles" ON public.user_roles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can manage roles" ON public.user_roles FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Signup trigger (created after user_roles exists)
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- VENUES
-- ============================================================
CREATE TABLE public.venues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  sport TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  description TEXT,
  price_per_hour NUMERIC(10,2) NOT NULL DEFAULT 0,
  rating NUMERIC(2,1) NOT NULL DEFAULT 0,
  review_count INT NOT NULL DEFAULT 0,
  images TEXT[] NOT NULL DEFAULT '{}',
  tags TEXT[] NOT NULL DEFAULT '{}',
  amenities TEXT[] NOT NULL DEFAULT '{}',
  status venue_status NOT NULL DEFAULT 'pending',
  open_time TIME NOT NULL DEFAULT '06:00',
  close_time TIME NOT NULL DEFAULT '23:00',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.venues TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.venues TO authenticated;
GRANT ALL ON public.venues TO service_role;
ALTER TABLE public.venues ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved venues public" ON public.venues FOR SELECT USING (status = 'approved');
CREATE POLICY "Owners view own venues" ON public.venues FOR SELECT TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "Admins view all venues" ON public.venues FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Owners create venues" ON public.venues FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id AND public.has_role(auth.uid(), 'owner'));
CREATE POLICY "Owners update own venues" ON public.venues FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Admins update any venue" ON public.venues FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete any venue" ON public.venues FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER venues_updated_at BEFORE UPDATE ON public.venues FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE INDEX idx_venues_sport ON public.venues(sport);
CREATE INDEX idx_venues_city ON public.venues(city);
CREATE INDEX idx_venues_status ON public.venues(status);

-- ============================================================
-- SLOTS
-- ============================================================
CREATE TABLE public.slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_booked BOOLEAN NOT NULL DEFAULT false,
  booking_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (venue_id, date, start_time)
);
GRANT SELECT ON public.slots TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.slots TO authenticated;
GRANT ALL ON public.slots TO service_role;
ALTER TABLE public.slots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Slots public read" ON public.slots FOR SELECT USING (true);
CREATE POLICY "Owners manage slots" ON public.slots FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.venues v WHERE v.id = slots.venue_id AND v.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.venues v WHERE v.id = slots.venue_id AND v.owner_id = auth.uid()));
CREATE POLICY "Authenticated can update slot booking" ON public.slots FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE INDEX idx_slots_venue_date ON public.slots(venue_id, date);

-- ============================================================
-- BOOKINGS
-- ============================================================
CREATE TABLE public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  slot_id UUID REFERENCES public.slots(id) ON DELETE SET NULL,
  date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  duration_hours NUMERIC(4,2) NOT NULL,
  total_amount NUMERIC(10,2) NOT NULL,
  advance_paid NUMERIC(10,2) NOT NULL DEFAULT 0,
  balance_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  payment_status payment_status NOT NULL DEFAULT 'pending',
  booking_status booking_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bookings TO authenticated;
GRANT ALL ON public.bookings TO service_role;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own bookings" ON public.bookings FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Owners view venue bookings" ON public.bookings FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.venues v WHERE v.id = bookings.venue_id AND v.owner_id = auth.uid()));
CREATE POLICY "Admins view all bookings" ON public.bookings FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users create own bookings" ON public.bookings FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users update own bookings" ON public.bookings FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE TRIGGER bookings_updated_at BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE INDEX idx_bookings_user ON public.bookings(user_id);
CREATE INDEX idx_bookings_venue ON public.bookings(venue_id);

-- ============================================================
-- PAYMENTS
-- ============================================================
CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL,
  method TEXT,
  status payment_status NOT NULL DEFAULT 'pending',
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  razorpay_signature TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own payments" ON public.payments FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins view all payments" ON public.payments FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users create own payments" ON public.payments FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE INDEX idx_payments_booking ON public.payments(booking_id);

-- ============================================================
-- REVIEWS
-- ============================================================
CREATE TABLE public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, venue_id)
);
GRANT SELECT ON public.reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Reviews public read" ON public.reviews FOR SELECT USING (true);
CREATE POLICY "Users create own reviews" ON public.reviews FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users update own reviews" ON public.reviews FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users delete own reviews" ON public.reviews FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Update venue rating on review changes
CREATE OR REPLACE FUNCTION public.refresh_venue_rating()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id UUID;
BEGIN
  v_id := COALESCE(NEW.venue_id, OLD.venue_id);
  UPDATE public.venues SET
    rating = COALESCE((SELECT ROUND(AVG(rating)::numeric, 1) FROM public.reviews WHERE venue_id = v_id), 0),
    review_count = (SELECT COUNT(*) FROM public.reviews WHERE venue_id = v_id)
  WHERE id = v_id;
  RETURN NULL;
END; $$;
CREATE TRIGGER reviews_refresh_rating AFTER INSERT OR UPDATE OR DELETE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.refresh_venue_rating();

-- ============================================================
-- SEED DATA — 10 approved venues + slots for next 14 days
-- ============================================================
INSERT INTO public.venues (id, name, sport, city, address, description, price_per_hour, rating, review_count, images, tags, amenities, status) VALUES
('11111111-1111-1111-1111-111111111101','Green Field Arena','Football','Mumbai','Andheri West, Mumbai',
 'Premium FIFA-standard artificial turf. Floodlights, changing rooms, and free parking.', 1200, 4.7, 24,
 ARRAY['https://images.unsplash.com/photo-1459865264687-595d652de67e?w=1200','https://images.unsplash.com/photo-1551958219-acbc608c6377?w=1200'],
 ARRAY['5v5','7v7','Floodlights'], ARRAY['Parking','Changing Room','Washroom','Drinking Water'],'approved'),
('11111111-1111-1111-1111-111111111102','SixerZone Cricket','Cricket','Mumbai','Powai, Mumbai',
 'Indoor cricket nets with bowling machine and premium matting.', 900, 4.6, 18,
 ARRAY['https://images.unsplash.com/photo-1531415074968-036ba1b575da?w=1200','https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?w=1200'],
 ARRAY['Nets','Indoor'], ARRAY['Parking','Cafeteria','Washroom'],'approved'),
('11111111-1111-1111-1111-111111111103','SmashHouse Badminton','Badminton','Bengaluru','HSR Layout, Bengaluru',
 'Wooden courts, professional lighting, and racket rentals.', 500, 4.8, 42,
 ARRAY['https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=1200','https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?w=1200'],
 ARRAY['Wooden','AC'], ARRAY['AC','Rackets','Washroom','Parking'],'approved'),
('11111111-1111-1111-1111-111111111104','TopSpin Tennis Club','Tennis','Bengaluru','Indiranagar, Bengaluru',
 'Clay and hard courts with coaching available on request.', 800, 4.5, 15,
 ARRAY['https://images.unsplash.com/photo-1554068865-24cecd4e34b8?w=1200','https://images.unsplash.com/photo-1622279457486-62dcc4a431d6?w=1200'],
 ARRAY['Clay','Hard Court'], ARRAY['Coaching','Parking','Washroom'],'approved'),
('11111111-1111-1111-1111-111111111105','Hoopers Basketball','Basketball','Delhi','Saket, Delhi',
 'Full-size FIBA court with wooden flooring.', 700, 4.4, 12,
 ARRAY['https://images.unsplash.com/photo-1519861531473-9200262188bf?w=1200','https://images.unsplash.com/photo-1546519638-68e109498ffc?w=1200'],
 ARRAY['Indoor','5v5'], ARRAY['AC','Washroom','Parking','Cafeteria'],'approved'),
('11111111-1111-1111-1111-111111111106','KickOff Football Turf','Football','Delhi','Gurgaon Sector 29',
 'Rooftop 6-a-side with premium turf and refreshments.', 1400, 4.6, 31,
 ARRAY['https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=1200','https://images.unsplash.com/photo-1517927033932-b3d18e61fb3a?w=1200'],
 ARRAY['6v6','Rooftop','Floodlights'], ARRAY['Cafeteria','Parking','Washroom','Locker'],'approved'),
('11111111-1111-1111-1111-111111111107','ProShot Cricket Ground','Cricket','Delhi','Noida Sector 62',
 'Outdoor cricket ground with sight screens and boundaries.', 1500, 4.3, 9,
 ARRAY['https://images.unsplash.com/photo-1607627000458-210e8d2bdb1d?w=1200','https://images.unsplash.com/photo-1591491719567-e2b4c31a2ba2?w=1200'],
 ARRAY['Outdoor','Full Ground'], ARRAY['Parking','Washroom','Sight Screens'],'approved'),
('11111111-1111-1111-1111-111111111108','Ace Badminton Center','Badminton','Hyderabad','Gachibowli, Hyderabad',
 'Six wooden courts with tournament-grade shuttles.', 550, 4.7, 28,
 ARRAY['https://images.unsplash.com/photo-1613918431703-aa50889e3be7?w=1200','https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=1200'],
 ARRAY['Wooden','AC','Coaching'], ARRAY['AC','Shuttles','Rackets','Parking'],'approved'),
('11111111-1111-1111-1111-111111111109','Baseline Tennis Academy','Tennis','Hyderabad','Jubilee Hills, Hyderabad',
 'Floodlit hard courts with pro-shop and coaching.', 900, 4.8, 20,
 ARRAY['https://images.unsplash.com/photo-1531315630201-bb15abeb1653?w=1200','https://images.unsplash.com/photo-1580152107411-747b0691cb42?w=1200'],
 ARRAY['Hard Court','Floodlights'], ARRAY['Coaching','Pro Shop','Parking','Washroom'],'approved'),
('11111111-1111-1111-1111-111111111110','Slam City Basketball','Basketball','Mumbai','Bandra, Mumbai',
 'Outdoor court with LED floodlights and seating.', 600, 4.5, 16,
 ARRAY['https://images.unsplash.com/photo-1504450758481-7338eba7524a?w=1200','https://images.unsplash.com/photo-1518063319789-7217e6706b04?w=1200'],
 ARRAY['Outdoor','Floodlights'], ARRAY['Washroom','Parking','Seating'],'approved');

-- Generate hourly slots 6:00-22:00 for next 14 days
INSERT INTO public.slots (venue_id, date, start_time, end_time)
SELECT v.id, d::date, (h || ':00')::time, ((h+1) || ':00')::time
FROM public.venues v
CROSS JOIN generate_series(current_date, current_date + interval '13 days', interval '1 day') d
CROSS JOIN generate_series(6, 21) h;