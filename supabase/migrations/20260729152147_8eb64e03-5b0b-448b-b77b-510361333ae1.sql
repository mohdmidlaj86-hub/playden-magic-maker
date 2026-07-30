-- 1. Promote existing user to admin
INSERT INTO public.user_roles (user_id, role)
VALUES ('f7014ac5-5d62-41a7-b70d-5628162ba8b5', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;

-- 2. Add coordinates to venues
ALTER TABLE public.venues
  ADD COLUMN IF NOT EXISTS latitude NUMERIC,
  ADD COLUMN IF NOT EXISTS longitude NUMERIC;

-- 3. Add cancellation fields
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

-- 4. Seed real Kasaragod turfs (idempotent by name)
DO $$
DECLARE
  admin_id UUID := 'f7014ac5-5d62-41a7-b70d-5628162ba8b5';
  turf RECORD;
  new_venue_id UUID;
  d INT;
  h INT;
  date_val DATE;
BEGIN
  FOR turf IN
    SELECT * FROM (VALUES
      ('The 120 Yards', 'Kunjathur, Manjeshwar', 'Manjeshwar', 12.7285, 74.8912, 800, 'Football'),
      ('Play-off', 'Uppala Gate, Uppala', 'Uppala', 12.7625, 74.9245, 700, 'Football'),
      ('Warriors Sports Centre', 'Majal, Uppala', 'Uppala', 12.7580, 74.9310, 750, 'Football'),
      ('Captain Kick-off', 'Janapriya, Uppala', 'Uppala', 12.7660, 74.9280, 700, 'Football'),
      ('Batic Finesse', 'Adka, Bandiyod', 'Bandiyod', 12.6890, 75.0120, 850, 'Football'),
      ('Playzo Arena', 'Arikady', 'Arikady', 12.6420, 75.0280, 900, 'Football'),
      ('Kick-Flick Turf', 'Mogral', 'Mogral', 12.6710, 74.9080, 750, 'Football'),
      ('Azad Nagar Turf', 'Chowki', 'Chowki', 12.5680, 74.9720, 700, 'Football'),
      ('Hilltop Turf', 'Naimarmula', 'Naimarmula', 12.5450, 75.0050, 800, 'Football'),
      ('Santhosh Nagar Turf', 'Santhosh Nagar', 'Kasaragod', 12.5010, 74.9890, 750, 'Football'),
      ('Greenfield Turf', 'Uliyathadka', 'Uliyathadka', 12.5820, 75.0210, 800, 'Football'),
      ('Melbourne Arena', 'Nellikatta', 'Nellikatta', 12.5490, 74.9910, 900, 'Cricket'),
      ('Champions Arena', 'Guru Nagar, Nellikatta', 'Nellikatta', 12.5510, 74.9950, 850, 'Football'),
      ('YemCee Turf', 'Bendichal, Chattanchal', 'Chattanchal', 12.4820, 75.0450, 750, 'Football'),
      ('Kick-off Arena', 'Uduma, Palakunn', 'Uduma', 12.4210, 75.0180, 800, 'Football'),
      ('Max Sports', 'Kallar', 'Kallar', 12.4650, 75.0620, 850, 'Cricket'),
      ('Mars Zone', 'Cherkala', 'Cherkala', 12.5220, 75.0110, 900, 'Football')
    ) AS t(name, address, city, lat, lng, price, sport)
  LOOP
    IF NOT EXISTS (SELECT 1 FROM public.venues WHERE name = turf.name) THEN
      INSERT INTO public.venues (
        owner_id, name, sport, city, address, description,
        price_per_hour, latitude, longitude, images, tags, amenities,
        status, open_time, close_time
      ) VALUES (
        admin_id, turf.name, turf.sport, turf.city, turf.address || ', Kasaragod, Kerala',
        turf.name || ' — a premium ' || turf.sport || ' turf located in ' || turf.address || ', Kasaragod. Book your slot now.',
        turf.price, turf.lat, turf.lng,
        ARRAY[
          'https://images.unsplash.com/photo-1459865264687-595d652de67e?w=1200',
          'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=1200',
          'https://images.unsplash.com/photo-1526232761682-d26e03ac148e?w=1200'
        ],
        ARRAY['Popular', 'Kasaragod'],
        ARRAY['Floodlights', 'Parking', 'Washroom', 'Drinking Water'],
        'approved', '06:00', '23:00'
      ) RETURNING id INTO new_venue_id;

      -- Generate 14 days of slots
      FOR d IN 0..13 LOOP
        date_val := CURRENT_DATE + d;
        FOR h IN 6..22 LOOP
          INSERT INTO public.slots (venue_id, date, start_time, end_time)
          VALUES (new_venue_id, date_val,
            (h || ':00')::TIME, ((h+1) || ':00')::TIME)
          ON CONFLICT DO NOTHING;
        END LOOP;
      END LOOP;
    END IF;
  END LOOP;
END $$;