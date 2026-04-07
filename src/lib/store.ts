import { create } from 'zustand';
import { createMMKV, type MMKV } from 'react-native-mmkv';
import type {
  Coordinates,
  SearchFilters,
} from '../types';

// ── MMKV instance ──────────────────────────
export const storage: MMKV = createMMKV({ id: 'park-it-storage' });

// ── Local user type (replaces Supabase User) ─
export interface LocalUser {
  id: string;
  email: string;
  created_at: string;
  user_metadata?: { full_name?: string };
}

// ── Auth slice ──────────────────────────────

interface AuthSlice {
  user: LocalUser | null;
  isAuthenticated: boolean;
  sessionLoading: boolean;
  setUser: (user: LocalUser | null) => void;
  setSessionLoading: (loading: boolean) => void;
  logout: () => void;
}

// ── Parking slice ───────────────────────────

/** Record shape for parking locations */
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

/** Record shape for bookings */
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

/** Record shape for parked cars */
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

// ── Vehicle slice ───────────────────────────

export interface LocalVehicle {
  id: string;
  plate_number: string;
  make: string;
  model: string;
  color: string;
}

interface VehicleSlice {
  vehicles: LocalVehicle[];
  setVehicles: (vehicles: LocalVehicle[]) => void;
  addVehicle: (vehicle: LocalVehicle) => void;
  removeVehicle: (id: string) => void;
}

// ── UI slice ────────────────────────────────

interface UISlice {
  theme: 'light' | 'dark' | 'system';
  isMapExpanded: boolean;
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  setMapExpanded: (expanded: boolean) => void;
}

// ── Combined store ──────────────────────────

export type AppStore = AuthSlice &
  ParkingSlice &
  ParkedCarSlice &
  GroupsSlice &
  FavoriteLocationsSlice &
  VehicleSlice &
  UISlice;

const defaultFilters: SearchFilters = {
  radiusMeters: 2000,
  features: [],
  sortBy: 'distance',
};

// ── MMKV helpers ────────────────────────────

function loadJSON<T>(key: string, fallback: T): T {
  const raw = storage.getString(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveJSON(key: string, value: unknown): void {
  storage.set(key, JSON.stringify(value));
}

// Hydrate persisted state
const persistedUser = loadJSON<LocalUser | null>('user', null);
const persistedActiveParking = loadJSON<DBParkedCar | null>('activeParking', null);
const persistedParkingHistory = loadJSON<DBParkedCar[]>('parkingHistory', []);
const persistedVehicles = loadJSON<LocalVehicle[]>('vehicles', []);
const persistedGroups = loadJSON<DBParkingGroup[]>('groups', []);
const persistedFavoriteLocations = loadJSON<DBFavoriteLocation[]>('favoriteLocations', []);

export const useStore = create<AppStore>((set, _get) => ({
  // ── Auth state ──────────────────────────
  user: persistedUser,
  isAuthenticated: persistedUser !== null,
  sessionLoading: false, // no async session check needed

  setUser: (user) => {
    saveJSON('user', user);
    set({ user, isAuthenticated: user !== null });
  },
  setSessionLoading: (loading) => set({ sessionLoading: loading }),
  logout: () => {
    storage.remove('user');
    storage.remove('activeParking');
    storage.remove('parkingHistory');
    storage.remove('vehicles');
    storage.remove('groups');
    storage.remove('favoriteLocations');
    set({
      user: null,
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
      vehicles: [],
    });
  },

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
  activeParking: persistedActiveParking,
  parkingHistory: persistedParkingHistory,

  setActiveParking: (car) => {
    saveJSON('activeParking', car);
    set({ activeParking: car });
  },
  setParkingHistory: (history) => {
    saveJSON('parkingHistory', history);
    set({ parkingHistory: history });
  },
  clearActiveParking: () => {
    saveJSON('activeParking', null);
    set({ activeParking: null });
  },

  // ── Groups state ────────────────────────
  groups: persistedGroups,
  selectedGroup: null,
  groupMembers: [],
  groupMemberParkings: [],

  setGroups: (groups) => {
    saveJSON('groups', groups);
    set({ groups });
  },
  setSelectedGroup: (group) => set({ selectedGroup: group }),
  setGroupMembers: (members) => set({ groupMembers: members }),
  setGroupMemberParkings: (parkings) => set({ groupMemberParkings: parkings }),

  // ── Favorite locations state ────────────
  favoriteLocations: persistedFavoriteLocations,

  setFavoriteLocations: (locations) => {
    saveJSON('favoriteLocations', locations);
    set({ favoriteLocations: locations });
  },
  addFavoriteLocation: (location) =>
    set((state) => {
      const updated = [location, ...state.favoriteLocations];
      saveJSON('favoriteLocations', updated);
      return { favoriteLocations: updated };
    }),
  removeFavoriteLocation: (id) =>
    set((state) => {
      const updated = state.favoriteLocations.filter((l) => l.id !== id);
      saveJSON('favoriteLocations', updated);
      return { favoriteLocations: updated };
    }),

  // ── Vehicles state ──────────────────────
  vehicles: persistedVehicles,

  setVehicles: (vehicles) => {
    saveJSON('vehicles', vehicles);
    set({ vehicles });
  },
  addVehicle: (vehicle) =>
    set((state) => {
      const updated = [vehicle, ...state.vehicles];
      saveJSON('vehicles', updated);
      return { vehicles: updated };
    }),
  removeVehicle: (id) =>
    set((state) => {
      const updated = state.vehicles.filter((v) => v.id !== id);
      saveJSON('vehicles', updated);
      return { vehicles: updated };
    }),

  // ── UI state ────────────────────────────
  theme: 'system',
  isMapExpanded: false,

  setTheme: (theme) => set({ theme }),
  setMapExpanded: (expanded) => set({ isMapExpanded: expanded }),
}));
