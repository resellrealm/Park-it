-- Park-It: Parking App Schema
-- Run this against the Supabase SQL editor for project terlcrdjchslyhbkcqzy

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- ============================================
-- USERS (extends auth.users)
-- ============================================
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  avatar_url TEXT,
  phone TEXT,
  plan TEXT DEFAULT 'free' CHECK (plan IN ('free', 'premium')),
  total_bookings INTEGER DEFAULT 0,
  total_spent NUMERIC DEFAULT 0,
  favorite_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- USER VEHICLES
-- ============================================
CREATE TABLE IF NOT EXISTS public.vehicles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  plate_number TEXT NOT NULL,
  make TEXT,
  model TEXT,
  color TEXT,
  year INTEGER,
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_vehicles_user_id ON public.vehicles(user_id);

-- ============================================
-- PARKING LOCATIONS (garages, lots, street zones)
-- ============================================
CREATE TABLE IF NOT EXISTS public.parking_locations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  description TEXT,
  address TEXT NOT NULL,
  city TEXT,
  state TEXT,
  zip TEXT,
  latitude NUMERIC NOT NULL,
  longitude NUMERIC NOT NULL,
  type TEXT DEFAULT 'lot' CHECK (type IN ('garage', 'lot', 'street', 'valet', 'private')),
  total_spots INTEGER NOT NULL DEFAULT 0,
  available_spots INTEGER NOT NULL DEFAULT 0,
  price_per_hour NUMERIC NOT NULL DEFAULT 0,
  price_per_day NUMERIC,
  currency TEXT DEFAULT 'USD',
  features JSONB DEFAULT '[]',
  -- features: ["covered", "ev_charging", "handicap", "security", "24hr", "elevator", "car_wash", "restroom"]
  images JSONB DEFAULT '[]',
  operating_hours JSONB DEFAULT '{"mon": {"open": "00:00", "close": "23:59"}, "tue": {"open": "00:00", "close": "23:59"}, "wed": {"open": "00:00", "close": "23:59"}, "thu": {"open": "00:00", "close": "23:59"}, "fri": {"open": "00:00", "close": "23:59"}, "sat": {"open": "00:00", "close": "23:59"}, "sun": {"open": "00:00", "close": "23:59"}}',
  rating NUMERIC DEFAULT 0,
  review_count INTEGER DEFAULT 0,
  owner_id UUID,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_parking_locations_coords ON public.parking_locations(latitude, longitude);
CREATE INDEX idx_parking_locations_type ON public.parking_locations(type);
CREATE INDEX idx_parking_locations_active ON public.parking_locations(is_active);

-- ============================================
-- BOOKINGS
-- ============================================
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  location_id UUID NOT NULL REFERENCES public.parking_locations(id) ON DELETE CASCADE,
  vehicle_id UUID REFERENCES public.vehicles(id) ON DELETE SET NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'active', 'completed', 'cancelled', 'expired')),
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  actual_start TIMESTAMPTZ,
  actual_end TIMESTAMPTZ,
  total_cost NUMERIC NOT NULL DEFAULT 0,
  payment_status TEXT DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'refunded', 'failed')),
  payment_method TEXT,
  booking_code TEXT UNIQUE,
  notes TEXT,
  extended_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_bookings_user_id ON public.bookings(user_id);
CREATE INDEX idx_bookings_location_id ON public.bookings(location_id);
CREATE INDEX idx_bookings_status ON public.bookings(status);
CREATE INDEX idx_bookings_times ON public.bookings(start_time, end_time);

-- ============================================
-- FAVORITES
-- ============================================
CREATE TABLE IF NOT EXISTS public.favorites (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  location_id UUID NOT NULL REFERENCES public.parking_locations(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, location_id)
);

CREATE INDEX idx_favorites_user_id ON public.favorites(user_id);

-- ============================================
-- REVIEWS
-- ============================================
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  location_id UUID NOT NULL REFERENCES public.parking_locations(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_reviews_location_id ON public.reviews(location_id);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile" ON public.users
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.users
  FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.users
  FOR INSERT WITH CHECK (auth.uid() = id);

ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own vehicles" ON public.vehicles
  FOR ALL USING (auth.uid() = user_id);

ALTER TABLE public.parking_locations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active parking locations" ON public.parking_locations
  FOR SELECT USING (is_active = true);

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own bookings" ON public.bookings
  FOR ALL USING (auth.uid() = user_id);

ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own favorites" ON public.favorites
  FOR ALL USING (auth.uid() = user_id);

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read reviews" ON public.reviews
  FOR SELECT USING (true);
CREATE POLICY "Users can create reviews" ON public.reviews
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own reviews" ON public.reviews
  FOR UPDATE USING (auth.uid() = user_id);

-- ============================================
-- FUNCTIONS
-- ============================================

-- Auto-create user profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', '')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Generate booking code
CREATE OR REPLACE FUNCTION public.generate_booking_code()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.booking_code IS NULL THEN
    NEW.booking_code := 'PK-' || upper(substr(md5(random()::text), 1, 6));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_booking_code ON public.bookings;
CREATE TRIGGER set_booking_code
  BEFORE INSERT ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.generate_booking_code();

-- Update location availability on booking
CREATE OR REPLACE FUNCTION public.update_location_availability()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status IN ('confirmed', 'active') THEN
    UPDATE public.parking_locations
    SET available_spots = GREATEST(available_spots - 1, 0),
        updated_at = now()
    WHERE id = NEW.location_id;
  ELSIF TG_OP = 'UPDATE' AND OLD.status IN ('confirmed', 'active') AND NEW.status IN ('completed', 'cancelled', 'expired') THEN
    UPDATE public.parking_locations
    SET available_spots = LEAST(available_spots + 1, total_spots),
        updated_at = now()
    WHERE id = NEW.location_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_booking_change ON public.bookings;
CREATE TRIGGER on_booking_change
  AFTER INSERT OR UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.update_location_availability();

-- Update location rating on review
CREATE OR REPLACE FUNCTION public.update_location_rating()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.parking_locations
  SET rating = (
    SELECT AVG(rating)::NUMERIC(3,2) FROM public.reviews WHERE location_id = NEW.location_id
  ),
  review_count = (
    SELECT COUNT(*) FROM public.reviews WHERE location_id = NEW.location_id
  ),
  updated_at = now()
  WHERE id = NEW.location_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_review_created ON public.reviews;
CREATE TRIGGER on_review_created
  AFTER INSERT OR UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.update_location_rating();

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_bookings_updated_at BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_locations_updated_at BEFORE UPDATE ON public.parking_locations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER update_vehicles_updated_at BEFORE UPDATE ON public.vehicles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ============================================
-- SEED: Sample parking locations
-- ============================================
INSERT INTO public.parking_locations (name, description, address, city, state, latitude, longitude, type, total_spots, available_spots, price_per_hour, price_per_day, features, rating) VALUES
  ('City Center Garage', 'Multi-level covered parking in downtown', '123 Main St', 'San Francisco', 'CA', 37.7749, -122.4194, 'garage', 500, 127, 4.50, 35.00, '["covered", "ev_charging", "security", "24hr", "elevator"]', 4.3),
  ('Market Street Lot', 'Open air lot near Market Street shops', '456 Market St', 'San Francisco', 'CA', 37.7897, -122.3998, 'lot', 80, 23, 3.00, 25.00, '["security", "handicap"]', 3.8),
  ('Mission Bay Parking', 'Large lot near the waterfront', '789 Mission Bay Blvd', 'San Francisco', 'CA', 37.7706, -122.3901, 'lot', 200, 89, 2.50, 20.00, '["ev_charging", "handicap", "restroom"]', 4.1),
  ('Union Square Valet', 'Premium valet service downtown', '333 Post St', 'San Francisco', 'CA', 37.7879, -122.4075, 'valet', 50, 12, 8.00, 55.00, '["covered", "security", "car_wash", "24hr"]', 4.7),
  ('SoMa Street Parking', 'Metered street parking zone', '5th & Howard', 'San Francisco', 'CA', 37.7836, -122.4050, 'street', 30, 8, 2.00, NULL, '["handicap"]', 3.2),
  ('Embarcadero Garage', 'Underground parking near the ferry building', '1 Ferry Building', 'San Francisco', 'CA', 37.7955, -122.3937, 'garage', 350, 0, 5.00, 40.00, '["covered", "ev_charging", "security", "elevator", "restroom"]', 4.5),
  ('Civic Center Plaza', 'Public parking near City Hall', '100 Larkin St', 'San Francisco', 'CA', 37.7794, -122.4157, 'garage', 180, 56, 3.50, 28.00, '["covered", "handicap", "security"]', 3.9),
  ('Sunset District Lot', 'Neighborhood parking', '2500 Irving St', 'San Francisco', 'CA', 37.7636, -122.4856, 'lot', 40, 31, 1.50, 12.00, '["handicap"]', 3.5)
ON CONFLICT DO NOTHING;
