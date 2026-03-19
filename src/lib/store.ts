import { create } from 'zustand';
import type { User, Session } from '@supabase/supabase-js';
import type {
  Coordinates,
  SearchFilters,
} from '../types';

// ── Auth slice ──────────────────────────────

interface AuthSlice {
  user: User | null;
  session: Session | null;
  sessionLoading: boolean;
  isAuthenticated: boolean;
  setUser: (user: User | null) => void;
  setSession: (session: Session | null) => void;
  setSessionLoading: (loading: boolean) => void;
  logout: () => void;
}

// ── Parking slice ───────────────────────────

/** Record shape returned by `parking_locations` table */
export interface DBParkingSpot {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  price_per_hour: number;
  total_spots: number;
  available_spots: number;
  type: string;
  features: string[];
  rating: number;
  review_count?: number;
  is_active?: boolean;
  image_url?: string;
  distance?: number;
}

/** Record shape returned by `bookings` table (with joined parking_location) */
interface DBBooking {
  id: string;
  user_id: string;
  location_id: string;
  start_time: string;
  end_time: string;
  status: string;
  total_cost: number;
  booking_code: string;
  parking_location?: {
    name: string;
    address: string;
    type: string;
  };
}

interface ParkingSlice {
  nearbySpots: DBParkingSpot[];
  activeBooking: DBBooking | null;
  bookingHistory: DBBooking[];
  favorites: DBParkingSpot[];
  searchFilters: SearchFilters;
  selectedSpot: DBParkingSpot | null;
  userLocation: Coordinates | null;
  setNearbySpots: (spots: DBParkingSpot[]) => void;
  setActiveBooking: (booking: DBBooking | null) => void;
  addBookingToHistory: (booking: DBBooking) => void;
  setBookingHistory: (bookings: DBBooking[]) => void;
  toggleFavorite: (spot: DBParkingSpot) => void;
  setSearchFilters: (filters: Partial<SearchFilters>) => void;
  resetSearchFilters: () => void;
  setSelectedSpot: (spot: DBParkingSpot | null) => void;
  setUserLocation: (coords: Coordinates | null) => void;
}

// ── Parked car slice ────────────────────────

/** Record shape returned by `parked_cars` table */
export interface DBParkedCar {
  id: string;
  user_id: string;
  latitude: number;
  longitude: number;
  address: string | null;
  note: string | null;
  parked_at: string;
  is_active: boolean;
  created_at: string;
  photo_url: string | null;
  floor_note: string | null;
  timer_minutes: number | null;
  vehicle_id: string | null;
}

interface ParkedCarSlice {
  activeParking: DBParkedCar | null;
  parkingHistory: DBParkedCar[];
  setActiveParking: (car: DBParkedCar | null) => void;
  setParkingHistory: (history: DBParkedCar[]) => void;
  clearActiveParking: () => void;
}

// ── Groups slice ────────────────────────────

export interface DBParkingGroup {
  id: string;
  name: string;
  invite_code: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface DBGroupMember {
  id: string;
  group_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'member';
  joined_at: string;
  user_email?: string;
  user_name?: string;
}

export interface GroupMemberParking {
  user_id: string;
  user_email?: string;
  user_name?: string;
  latitude: number;
  longitude: number;
  address: string | null;
  parked_at: string;
}

interface GroupsSlice {
  groups: DBParkingGroup[];
  selectedGroup: DBParkingGroup | null;
  groupMembers: DBGroupMember[];
  groupMemberParkings: GroupMemberParking[];
  setGroups: (groups: DBParkingGroup[]) => void;
  setSelectedGroup: (group: DBParkingGroup | null) => void;
  setGroupMembers: (members: DBGroupMember[]) => void;
  setGroupMemberParkings: (parkings: GroupMemberParking[]) => void;
}

// ── Favorite locations slice ────────────────

export interface DBFavoriteLocation {
  id: string;
  user_id: string;
  name: string;
  latitude: number;
  longitude: number;
  address: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface FavoriteLocationsSlice {
  favoriteLocations: DBFavoriteLocation[];
  setFavoriteLocations: (locations: DBFavoriteLocation[]) => void;
  addFavoriteLocation: (location: DBFavoriteLocation) => void;
  removeFavoriteLocation: (id: string) => void;
}

// ── UI slice ────────────────────────────────

interface UISlice {
  theme: 'light' | 'dark' | 'system';
  isMapExpanded: boolean;
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  setMapExpanded: (expanded: boolean) => void;
}

// ── Combined store ──────────────────────────

export type AppStore = AuthSlice & ParkingSlice & ParkedCarSlice & GroupsSlice & FavoriteLocationsSlice & UISlice;

const defaultFilters: SearchFilters = {
  radiusMeters: 2000,
  features: [],
  sortBy: 'distance',
};

export const useStore = create<AppStore>((set, get) => ({
  // ── Auth state ──────────────────────────
  user: null,
  session: null,
  sessionLoading: true,
  isAuthenticated: false,

  setUser: (user) => set({ user, isAuthenticated: user !== null }),
  setSession: (session) => set({ session }),
  setSessionLoading: (loading) => set({ sessionLoading: loading }),
  logout: () =>
    set({
      user: null,
      session: null,
      isAuthenticated: false,
      activeBooking: null,
      favorites: [],
      activeParking: null,
      parkingHistory: [],
      groups: [],
      selectedGroup: null,
      groupMembers: [],
      groupMemberParkings: [],
      favoriteLocations: [],
    }),

  // ── Parking state ───────────────────────
  nearbySpots: [],
  activeBooking: null,
  bookingHistory: [],
  favorites: [],
  searchFilters: defaultFilters,
  selectedSpot: null,
  userLocation: null,

  setNearbySpots: (spots) => set({ nearbySpots: spots }),
  setActiveBooking: (booking) => set({ activeBooking: booking }),
  addBookingToHistory: (booking) =>
    set((state) => ({ bookingHistory: [booking, ...state.bookingHistory] })),
  setBookingHistory: (bookings) => set({ bookingHistory: bookings }),

  toggleFavorite: (spot) =>
    set((state) => {
      const exists = state.favorites.some((f) => f.id === spot.id);
      return {
        favorites: exists
          ? state.favorites.filter((f) => f.id !== spot.id)
          : [...state.favorites, spot],
      };
    }),

  setSearchFilters: (filters) =>
    set((state) => ({
      searchFilters: { ...state.searchFilters, ...filters },
    })),
  resetSearchFilters: () => set({ searchFilters: defaultFilters }),
  setSelectedSpot: (spot) => set({ selectedSpot: spot }),
  setUserLocation: (coords) => set({ userLocation: coords }),

  // ── Parked car state ────────────────────
  activeParking: null,
  parkingHistory: [],

  setActiveParking: (car) => set({ activeParking: car }),
  setParkingHistory: (history) => set({ parkingHistory: history }),
  clearActiveParking: () => set({ activeParking: null }),

  // ── Groups state ────────────────────────
  groups: [],
  selectedGroup: null,
  groupMembers: [],
  groupMemberParkings: [],

  setGroups: (groups) => set({ groups }),
  setSelectedGroup: (group) => set({ selectedGroup: group }),
  setGroupMembers: (members) => set({ groupMembers: members }),
  setGroupMemberParkings: (parkings) => set({ groupMemberParkings: parkings }),

  // ── Favorite locations state ────────────
  favoriteLocations: [],

  setFavoriteLocations: (locations) => set({ favoriteLocations: locations }),
  addFavoriteLocation: (location) =>
    set((state) => ({ favoriteLocations: [location, ...state.favoriteLocations] })),
  removeFavoriteLocation: (id) =>
    set((state) => ({
      favoriteLocations: state.favoriteLocations.filter((l) => l.id !== id),
    })),

  // ── UI state ────────────────────────────
  theme: 'system',
  isMapExpanded: false,

  setTheme: (theme) => set({ theme }),
  setMapExpanded: (expanded) => set({ isMapExpanded: expanded }),
}));
