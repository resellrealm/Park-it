-- Park-It: Groups & Sharing + Schema Fixes
-- Migration 003

-- ============================================
-- FIX: Missing updated_at trigger on reviews
-- ============================================
CREATE TRIGGER update_reviews_updated_at BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ============================================
-- FIX: Missing index on bookings.vehicle_id
-- ============================================
CREATE INDEX IF NOT EXISTS idx_bookings_vehicle_id ON public.bookings(vehicle_id);

-- ============================================
-- FIX: Prevent duplicate reviews per user/location
-- ============================================
ALTER TABLE public.reviews
  ADD CONSTRAINT uq_reviews_user_location UNIQUE (user_id, location_id);

-- ============================================
-- PARKING GROUPS
-- ============================================
CREATE TABLE IF NOT EXISTS public.parking_groups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  invite_code TEXT NOT NULL UNIQUE,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_parking_groups_created_by ON public.parking_groups(created_by);
CREATE UNIQUE INDEX idx_parking_groups_invite_code ON public.parking_groups(invite_code);

-- ============================================
-- GROUP MEMBERS
-- ============================================
CREATE TABLE IF NOT EXISTS public.group_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  group_id UUID NOT NULL REFERENCES public.parking_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  joined_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(group_id, user_id)
);

CREATE INDEX idx_group_members_user_id ON public.group_members(user_id);
CREATE INDEX idx_group_members_group_id ON public.group_members(group_id);

-- ============================================
-- TRIGGERS
-- ============================================

CREATE TRIGGER update_parking_groups_updated_at BEFORE UPDATE ON public.parking_groups
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Auto-add creator as owner member when group is created
CREATE OR REPLACE FUNCTION public.add_group_creator_as_owner()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.group_members (group_id, user_id, role)
  VALUES (NEW.id, NEW.created_by, 'owner');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_parking_group_created
  AFTER INSERT ON public.parking_groups
  FOR EACH ROW EXECUTE FUNCTION public.add_group_creator_as_owner();

-- Generate random 8-char invite code if not provided
CREATE OR REPLACE FUNCTION public.generate_invite_code()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.invite_code IS NULL OR NEW.invite_code = '' THEN
    NEW.invite_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_invite_code
  BEFORE INSERT ON public.parking_groups
  FOR EACH ROW EXECUTE FUNCTION public.generate_invite_code();

-- ============================================
-- ROW LEVEL SECURITY — Groups
-- ============================================

ALTER TABLE public.parking_groups ENABLE ROW LEVEL SECURITY;

-- Members can view groups they belong to
CREATE POLICY "Members can view their groups" ON public.parking_groups
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.group_members
      WHERE group_members.group_id = parking_groups.id
        AND group_members.user_id = auth.uid()
    )
  );

-- Any authenticated user can create a group
CREATE POLICY "Authenticated users can create groups" ON public.parking_groups
  FOR INSERT WITH CHECK (auth.uid() = created_by);

-- Only the group creator can update the group
CREATE POLICY "Group creator can update group" ON public.parking_groups
  FOR UPDATE USING (auth.uid() = created_by);

-- Only the group creator can delete the group
CREATE POLICY "Group creator can delete group" ON public.parking_groups
  FOR DELETE USING (auth.uid() = created_by);

ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;

-- Members can view other members of groups they belong to
CREATE POLICY "Members can view group members" ON public.group_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.group_members AS my_membership
      WHERE my_membership.group_id = group_members.group_id
        AND my_membership.user_id = auth.uid()
    )
  );

-- Authenticated users can join groups (insert themselves)
CREATE POLICY "Users can join groups" ON public.group_members
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Members can remove themselves; owners/admins can remove others
CREATE POLICY "Members can leave or owners can remove" ON public.group_members
  FOR DELETE USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.group_members AS mgr
      WHERE mgr.group_id = group_members.group_id
        AND mgr.user_id = auth.uid()
        AND mgr.role IN ('owner', 'admin')
    )
  );

-- Owners/admins can update member roles
CREATE POLICY "Owners can update member roles" ON public.group_members
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.group_members AS mgr
      WHERE mgr.group_id = group_members.group_id
        AND mgr.user_id = auth.uid()
        AND mgr.role IN ('owner', 'admin')
    )
  );

-- ============================================
-- RLS: Allow group members to see each other's
-- active parked cars (cross-user visibility)
-- ============================================
CREATE POLICY "Group members can view shared parked cars" ON public.parked_cars
  FOR SELECT USING (
    EXISTS (
      SELECT 1
      FROM public.group_members gm1
      JOIN public.group_members gm2 ON gm1.group_id = gm2.group_id
      WHERE gm1.user_id = auth.uid()
        AND gm2.user_id = parked_cars.user_id
        AND gm1.user_id != gm2.user_id
    )
    AND is_active = true
  );
