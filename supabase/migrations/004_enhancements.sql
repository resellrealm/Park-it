-- Park-It: Enhanced parking features
-- Migration 004

-- ============================================
-- Add new columns to parked_cars for enhanced features
-- ============================================

-- Photo of parking spot
ALTER TABLE public.parked_cars
  ADD COLUMN IF NOT EXISTS photo_url TEXT;

-- Floor/level/section notes (e.g. "Level 3, Section B, near elevator")
ALTER TABLE public.parked_cars
  ADD COLUMN IF NOT EXISTS floor_note TEXT;

-- Parking timer in minutes (for meter expiry alarm)
ALTER TABLE public.parked_cars
  ADD COLUMN IF NOT EXISTS timer_minutes INTEGER;

-- Vehicle ID reference for quick-switch
ALTER TABLE public.parked_cars
  ADD COLUMN IF NOT EXISTS vehicle_id UUID REFERENCES public.vehicles(id) ON DELETE SET NULL;

-- ============================================
-- FAVORITE LOCATIONS (GPS bookmarks)
-- ============================================
CREATE TABLE IF NOT EXISTS public.favorite_locations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  address TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, name)
);

CREATE INDEX IF NOT EXISTS idx_favorite_locations_user_id ON public.favorite_locations(user_id);

CREATE TRIGGER update_favorite_locations_updated_at BEFORE UPDATE ON public.favorite_locations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ============================================
-- RLS — Favorite Locations
-- ============================================
ALTER TABLE public.favorite_locations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own favorites" ON public.favorite_locations
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create own favorites" ON public.favorite_locations
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own favorites" ON public.favorite_locations
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own favorites" ON public.favorite_locations
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================
-- Add is_default to vehicles if not exists
-- ============================================
ALTER TABLE public.vehicles
  ADD COLUMN IF NOT EXISTS is_default BOOLEAN DEFAULT false;
