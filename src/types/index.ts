// ──────────────────────────────────────────────
// Park-It — Core type definitions
// ──────────────────────────────────────────────

export interface Coordinates {
  latitude: number;
  longitude: number;
}

// ── User ────────────────────────────────────

export interface User {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  phone?: string;
  vehicles: Vehicle[];
  favoriteSpots: string[];
  createdAt: string;
  updatedAt: string;
}

// ── Vehicle ─────────────────────────────────

export interface Vehicle {
  id: string;
  userId: string;
  make: string;
  model: string;
  year: number;
  color: string;
  licensePlate: string;
  isDefault: boolean;
}

// ── Parking ─────────────────────────────────

export type ParkingFeature =
  | 'covered'
  | 'ev_charging'
  | 'handicap'
  | 'valet'
  | 'security'
  | 'cctv'
  | 'lighting'
  | 'restrooms'
  | 'car_wash'
  | 'wheelchair_accessible'
  | 'overnight';

export type AvailabilityStatus = 'available' | 'limited' | 'full';

export interface PricingTier {
  label: string;         // e.g. "Hourly", "Daily", "Monthly"
  pricePerUnit: number;  // in dollars
  unit: 'hour' | 'day' | 'week' | 'month';
}

export interface ParkingSpot {
  id: string;
  name: string;
  address: string;
  coordinates: Coordinates;
  images: string[];
  rating: number;
  reviewCount: number;
  totalSpots: number;
  availableSpots: number;
  availability: AvailabilityStatus;
  features: ParkingFeature[];
  pricing: PricingTier[];
  pricePerHour: number;
  operatingHours: {
    open: string;   // "06:00"
    close: string;  // "22:00"
    is24Hours: boolean;
  };
  distance?: number;      // in meters, computed client-side
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

// ── Booking ─────────────────────────────────

export enum BookingStatus {
  Pending = 'pending',
  Confirmed = 'confirmed',
  Active = 'active',
  Completed = 'completed',
  Cancelled = 'cancelled',
  Expired = 'expired',
}

export interface Booking {
  id: string;
  userId: string;
  spotId: string;
  spot: ParkingSpot;
  vehicleId: string;
  vehicle: Vehicle;
  status: BookingStatus;
  startTime: string;   // ISO 8601
  endTime: string;     // ISO 8601
  totalPrice: number;
  pricingTier: PricingTier;
  qrCode?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// ── Review ──────────────────────────────────

export interface Review {
  id: string;
  userId: string;
  user: Pick<User, 'id' | 'displayName' | 'avatarUrl'>;
  spotId: string;
  rating: number;        // 1-5
  comment: string;
  images?: string[];
  createdAt: string;
  updatedAt: string;
}

// ── Parked Car (GPS recorder) ───────────────

export interface ParkedCar {
  id: string;
  userId: string;
  latitude: number;
  longitude: number;
  address?: string;
  note?: string;
  parkedAt: string;       // ISO 8601
  isActive: boolean;
  createdAt: string;
}

// ── Groups & Sharing ────────────────────────

export type GroupMemberRole = 'owner' | 'admin' | 'member';

export interface ParkingGroup {
  id: string;
  name: string;
  inviteCode: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface GroupMember {
  id: string;
  groupId: string;
  userId: string;
  role: GroupMemberRole;
  joinedAt: string;
}

// ── Search / Filters ────────────────────────

export interface SearchFilters {
  query?: string;
  coordinates?: Coordinates;
  radiusMeters: number;
  minPrice?: number;
  maxPrice?: number;
  features: ParkingFeature[];
  availability?: AvailabilityStatus;
  sortBy: 'distance' | 'price' | 'rating';
  startTime?: string;
  endTime?: string;
}

// ── Session ─────────────────────────────────

export interface Session {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user: User;
}
