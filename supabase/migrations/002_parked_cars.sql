-- Park-It: Parked Cars table for "park your car" GPS recorder feature
-- Migration 002

-- ============================================
-- PARKED CARS
-- ============================================
CREATE TABLE IF NOT EXISTS public.parked_cars (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  address TEXT,
  note TEXT,
  parked_at TIMESTAMPTZ DEFAULT now(),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Fast lookup for "where is my car right now?"
CREATE INDEX idx_parked_cars_user_active ON public.parked_cars(user_id, is_active);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
ALTER TABLE public.parked_cars ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own parked cars" ON public.parked_cars
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own parked cars" ON public.parked_cars
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own parked cars" ON public.parked_cars
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own parked cars" ON public.parked_cars
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================
-- FUNCTION: Deactivate previous parked car on new insert
-- Only one active parked car per user at a time
-- ============================================
CREATE OR REPLACE FUNCTION public.deactivate_previous_parked_car()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.parked_cars
  SET is_active = false
  WHERE user_id = NEW.user_id
    AND is_active = true
    AND id != NEW.id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_parked_car_inserted
  AFTER INSERT ON public.parked_cars
  FOR EACH ROW EXECUTE FUNCTION public.deactivate_previous_parked_car();
