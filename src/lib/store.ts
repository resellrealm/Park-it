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
  isAuthenticated: boolean;
  setUser: (user: User | null) => void;
  setSession: (session: Session | null) => void;
  logout: () => void;
}

// ── Parking slice ───────────────────────────

/** Record shape returned by `parking_locations` table */
interface DBParkingSpot {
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
}

interface ParkedCarSlice {
  activeParking: DBParkedCar | null;
  parkingHistory: DBParkedCar[];
  setActiveParking: (car: DBParkedCar | null) => void;
  setParkingHistory: (history: DBParkedCar[]) => void;
  clearActiveParking: () => void;
}

// ── UI slice ────────────────────────────────

interface UISlice {
  theme: 'light' | 'dark' | 'system';
  isMapExpanded: boolean;
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  setMapExpanded: (expanded: boolean) => void;
}

// ── Combined store ──────────────────────────

export type AppStore = AuthSlice & ParkingSlice & ParkedCarSlice & UISlice;

const defaultFilters: SearchFilters = {
  radiusMeters: 2000,
  features: [],
  sortBy: 'distance',
};

export const useStore = create<AppStore>((set, get) => ({
  // ── Auth state ──────────────────────────
  user: null,
  session: null,
  isAuthenticated: false,

  setUser: (user) => set({ user, isAuthenticated: user !== null }),
  setSession: (session) => set({ session }),
  logout: () =>
    set({
      user: null,
      session: null,
      isAuthenticated: false,
      activeBooking: null,
      favorites: [],
      activeParking: null,
      parkingHistory: [],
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

  // ── UI state ────────────────────────────
  theme: 'system',
  isMapExpanded: false,

  setTheme: (theme) => set({ theme }),
  setMapExpanded: (expanded) => set({ isMapExpanded: expanded }),
}));
