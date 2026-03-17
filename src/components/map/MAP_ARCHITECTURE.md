# Park-It Map Architecture

## 1. Map Provider Decision

### Evaluation Matrix

| Provider | Cost | Platforms | API Key | Custom Styles | Expo Managed | Offline |
|----------|------|-----------|---------|---------------|--------------|---------|
| Apple Maps (react-native-maps) | Free | iOS only | None | Limited (JSON) | Yes | No |
| Google Maps (react-native-maps) | Free tier, then $/1k | iOS + Android | Required | Yes (JSON) | Yes | No |
| Mapbox (@rnmapbox/maps) | 25k loads/mo free | iOS + Android | Required | Full (Studio) | Partial | Yes |
| MapLibre (@maplibre/maplibre-react-native) | Free | iOS + Android | None | Full (spec) | No (native linking) | Yes |

### Recommendation: Apple Maps via `react-native-maps` (Phase 1)

**Why:**
- `react-native-maps` 1.26.20 is already installed — zero new dependencies.
- Apple Maps is completely free on iOS with no API key, no usage limits, no billing account.
- Works in Expo managed workflow without additional native config.
- Park-It is iOS-first (Apple Sign-In enabled, portrait-only, iOS infoPlist location permissions already configured).
- The `MapView` default provider on iOS is Apple Maps — just import and render.

**Swap-ready architecture:** All map interactions are abstracted behind a `MapContainer` component. When Android support is needed, swap the provider prop to `"google"` and add a Google Maps API key to app.json — no other component changes required. The marker, overlay, and bottom sheet components are provider-agnostic.

**Required app.json change:** None for Apple Maps on iOS. For future Google Maps:
```json
{
  "expo": {
    "plugins": [
      ["react-native-maps", { "googleMapsApiKey": "YOUR_KEY" }]
    ]
  }
}
```

---

## 2. Component Architecture

All components live in `src/components/map/`.

```
src/components/map/
├── MAP_ARCHITECTURE.md        # This document
├── MapContainer.tsx            # Main map wrapper — the only component that imports MapView
├── ParkingMarker.tsx           # Custom marker for user's parked car
├── SpotMarker.tsx              # Color-coded marker for nearby parking spots
├── GroupMemberMarker.tsx       # Avatar marker for group members' parked locations
├── FavoriteMarker.tsx          # Star marker for saved favorite locations
├── UserLocationMarker.tsx      # Custom animated dot for current user position
├── MapBottomSheet.tsx          # Glass-morphism bottom sheet overlaying the map
├── MapControls.tsx             # Floating action buttons (zoom, center, map type)
├── ClusterMarker.tsx           # Aggregated count bubble for dense marker areas
├── RouteOverlay.tsx            # Polyline from user to parked car
├── MapStyleConfig.ts           # Dark/light map style JSON definitions
└── index.ts                   # Barrel export
```

### 2.1 MapContainer.tsx

The single source of truth for the map. No other component imports `MapView` directly.

```tsx
interface MapContainerProps {
  markers?: MarkerData[];           // All markers to render
  showRoute?: boolean;              // Show RouteOverlay to active parking
  initialRegion?: Region;           // Override default region
  onMarkerPress?: (marker: MarkerData) => void;
  onMapPress?: () => void;          // Dismiss bottom sheet
  children?: React.ReactNode;       // Slot for bottom sheet / controls
}
```

**Responsibilities:**
- Renders `<MapView>` with provider-aware config (Apple Maps default, Google Maps opt-in).
- Applies dark/light map style from `MapStyleConfig.ts` based on current color scheme.
- Manages camera region — animates to parked car, user location, or fit-to-markers.
- Passes `ref` for imperative camera control (`animateToRegion`, `fitToCoordinates`).
- Renders child marker components by mapping over `markers` prop.
- Handles `showsUserLocation` natively (Apple Maps blue dot) or via `UserLocationMarker` for custom styling.
- Forwards `onMarkerPress` to individual markers, which trigger bottom sheet content swap.

**Region defaults:**
- If `activeParking` exists: center on parked car, 0.01 delta.
- Else if `userLocation` exists: center on user, 0.02 delta.
- Else: fallback to a sensible default (e.g., user's last known city).

### 2.2 ParkingMarker.tsx

```tsx
interface ParkingMarkerProps {
  coordinate: Coordinates;
  onPress: () => void;
}
```

- Renders a custom marker view: monochrome #111827 pin with a car icon (SF Symbol or bundled SVG).
- Pulsing ring animation (Reanimated `withRepeat` + `withTiming`, scale 1→1.6, opacity 1→0) to draw attention.
- `tracksViewChanges={false}` after initial render for performance.

### 2.3 SpotMarker.tsx

```tsx
interface SpotMarkerProps {
  spot: DBParkingSpot;
  onPress: () => void;
}
```

- Color determined by `spot.availability`:
  - `"available"` → Colors.status.available (#059669 green)
  - `"occupied"` → Colors.status.occupied (#DC2626 red)
  - `"limited"` → Colors.status.limited (#D97706 orange)
- Small circle marker (12px) with colored fill and white border.
- On press: opens bottom sheet with spot details.

### 2.4 GroupMemberMarker.tsx

```tsx
interface GroupMemberMarkerProps {
  member: GroupMemberParking;
  onPress: () => void;
}
```

- Circular avatar (28px) with member initials, #111827 background, white text.
- Subtle border ring to distinguish from spot markers.
- Shows member name label below marker.

### 2.5 FavoriteMarker.tsx

```tsx
interface FavoriteMarkerProps {
  location: DBFavoriteLocation;
  onPress: () => void;
}
```

- Star icon marker, #111827 fill, slightly smaller than parking marker.
- Subtle drop shadow for depth.

### 2.6 UserLocationMarker.tsx

- Only used if we want to override the native blue dot.
- Animated concentric rings (outer ring breathes), solid inner dot.
- Color: system blue (#007AFF) to match iOS conventions.
- **Recommendation:** Use native `showsUserLocation` for Phase 1. Custom marker in Phase 2.

### 2.7 MapBottomSheet.tsx

```tsx
interface MapBottomSheetProps {
  selectedItem: SelectedMapItem | null;  // Parked car, spot, member, or favorite
  onDismiss: () => void;
  onGetDirections: (coordinate: Coordinates) => void;
}

type SelectedMapItem =
  | { type: 'parking'; data: DBParkedCar }
  | { type: 'spot'; data: DBParkingSpot }
  | { type: 'member'; data: GroupMemberParking }
  | { type: 'favorite'; data: DBFavoriteLocation };
```

**Implementation:**
- Uses `@gorhom/bottom-sheet` (v5.2.8, already installed).
- Snap points from theme: `Layout.mapBottomSheetSnap` → `['15%', '50%', '90%']`.
- Glass-morphism background using `expo-blur` `BlurView` with `Glass.light`/`Glass.dark` tokens.
- Content adapts to `selectedItem.type`:
  - **parking**: Address, elapsed time, distance, "Find My Car" + "Mark Retrieved" buttons.
  - **spot**: Name, address, availability badge, distance, "Get Directions" button.
  - **member**: Member name, parked location, distance, "Get Directions" button.
  - **favorite**: Name, address, "Navigate" button, "Remove from Favorites" button.
- Renders a drag handle bar at top (4px height, rounded, centered, #D1D5DB).
- Haptic feedback on snap point change (`expo-haptics` `impactAsync` light).

### 2.8 MapControls.tsx

```tsx
interface MapControlsProps {
  onCenterUser: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleMapType: () => void;
}
```

- Vertical stack of floating glass-morphism buttons, positioned bottom-right (16px from edge, above bottom sheet collapsed height).
- Each button: 44x44px, `Glass.light`/`Glass.dark` background, system icons.
- Buttons: Center (crosshair icon), Zoom In (+), Zoom Out (−), Map Type (layers icon).
- Haptic feedback on press (light impact).
- Animated entrance with `FadeInRight` from Reanimated layout animations.

### 2.9 ClusterMarker.tsx

```tsx
interface ClusterMarkerProps {
  count: number;
  coordinate: Coordinates;
  onPress: () => void;
}
```

- Circular bubble showing aggregated marker count.
- Size scales with count: `Math.min(28 + count * 2, 56)` px.
- #111827 background, white bold text.
- On press: zoom into the cluster region (`fitToCoordinates` with cluster member coordinates).
- **Phase 1:** Use `react-native-map-clustering` or manual region-based filtering. Evaluate `react-native-map-clustering` (wraps react-native-maps, Expo-compatible). If bundle size is a concern, implement simple distance-based clustering in `MapContainer`.

### 2.10 RouteOverlay.tsx

```tsx
interface RouteOverlayProps {
  origin: Coordinates;       // User location
  destination: Coordinates;  // Parked car
}
```

- Renders a `<Polyline>` from origin to destination.
- Straight-line polyline for Phase 1 (no routing API needed — walking distance is short).
- Styled: 3px stroke, #111827 color, dashed pattern (`lineDashPattern={[8, 6]}`).
- Distance badge at midpoint: glass card showing distance in feet/miles and estimated walk time (using Haversine formula already in the codebase, ~3 mph walking speed).
- **Phase 2:** Integrate Apple Maps Directions API or Google Directions API for actual walking routes.

### 2.11 MapStyleConfig.ts

```typescript
export const darkMapStyle: MapStyleElement[] = [
  // Hide POI labels for cleaner look
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  // Muted landscape
  { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#1F2937' }] },
  // Dark water
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#111827' }] },
  // Subtle roads
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#374151' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#9CA3AF' }] },
  // Muted transit/POI
  { featureType: 'transit', stylers: [{ visibility: 'simplified' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
];

export const lightMapStyle: MapStyleElement[] = [
  // Clean, minimal style matching #F9FAFB background
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#F3F4F6' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#E5E7EB' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#FFFFFF' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#6B7280' }] },
  { featureType: 'transit', stylers: [{ visibility: 'simplified' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
];
```

**Note on Apple Maps:** Apple Maps on iOS does not support custom JSON styles. The `customMapStyle` prop on `MapView` only works with Google Maps provider. For Apple Maps:
- Use `mapType="mutedStandard"` for a cleaner, muted appearance that aligns with the monochrome theme.
- Use `userInterfaceStyle="dark"` / `"light"` to match the app theme.
- The JSON styles above are provided for future Google Maps migration.

---

## 3. Screen Integration

### 3.1 Main Tab — `src/app/(tabs)/index.tsx`

**Current state:** Full-screen "PARK IT" button UI with no map.

**Target state:** Full-screen map as the primary view, with bottom sheet and floating controls.

```
┌──────────────────────────┐
│  [Status Bar]            │
│                          │
│                          │
│     MapContainer         │
│   (full screen map)      │
│                          │
│        [SpotMarkers]     │
│   [ParkingMarker]        │
│              [Controls]  │
│                          │
│ ┌──────────────────────┐ │
│ │  MapBottomSheet      │ │
│ │  - Quick park button │ │
│ │  - Selected spot info│ │
│ └──────────────────────┘ │
│  [Tab Bar]               │
└──────────────────────────┘
```

**Behavior:**
- Map fills the screen edge-to-edge (behind status bar and tab bar).
- Default bottom sheet (15% snap): Shows the "PARK IT" button (preserved from current UI) and current address.
- When active parking exists: Bottom sheet shows parked car info, timer, and "Find My Car" button.
- When a spot marker is tapped: Bottom sheet expands to 50% with spot details.
- Map shows: user location (native dot), nearby spot markers, active parking marker (if parked), group member markers, favorite markers.
- `MapControls` floated on the right side above the bottom sheet.
- The existing "PARK IT" button animation moves into the collapsed bottom sheet — tap to save current location as parked.

### 3.2 Find My Car — `src/app/(parking)/[id].tsx`

**Current state:** Card-based UI with distance and directions button.

**Target state:** Map-focused view with route overlay.

```
┌──────────────────────────┐
│  [← Back]   Find My Car  │
│                          │
│     MapContainer         │
│   (focused on route)     │
│                          │
│   [User] ---- [Car]     │
│          route           │
│              [Controls]  │
│                          │
│ ┌──────────────────────┐ │
│ │  Distance: 0.3 mi    │ │
│ │  Walk: ~6 min        │ │
│ │  [Get Directions]    │ │
│ │  [Mark Retrieved]    │ │
│ └──────────────────────┘ │
└──────────────────────────┘
```

**Behavior:**
- Map auto-fits to show both user location and parked car with padding.
- `RouteOverlay` renders dashed line between user and car.
- `ParkingMarker` with pulsing animation on the parked car.
- Bottom sheet (50% default snap): distance, walk time estimate, address, elapsed time, "Get Directions" (deep link), "Mark as Retrieved".
- Camera follows user location in real-time as they walk.

### 3.3 Group View

**Access:** From the Groups tab or a dedicated group map button.

**Behavior:**
- Map shows all `groupMemberParkings` as `GroupMemberMarker` components.
- Camera fits all group member markers with padding.
- Tapping a member marker opens bottom sheet with their parking details and "Get Directions" to their location.
- User's own parking marker also shown for reference.

### 3.4 Favorites Map

**Access:** From favorites list, "View on Map" button.

**Behavior:**
- Map shows all `favoriteLocations` as `FavoriteMarker` components.
- Camera fits all favorites with padding.
- Tapping a favorite opens bottom sheet with details and "Navigate" button.

---

## 4. Data Flow

### 4.1 Store → Map (Read Path)

```
Zustand Store                    Map Components
─────────────                    ──────────────
userLocation ─────────────────→ MapContainer (camera center)
                                 RouteOverlay (origin)
                                 Distance calculations

activeParking ────────────────→ ParkingMarker (coordinate)
                                 RouteOverlay (destination)
                                 MapBottomSheet (parking details)

groupMemberParkings ──────────→ GroupMemberMarker[] (coordinates)

favoriteLocations ────────────→ FavoriteMarker[] (coordinates)

nearbySpots ──────────────────→ SpotMarker[] (coordinates + availability)

isMapExpanded ────────────────→ MapContainer (camera padding/region delta)

selectedSpot ─────────────────→ MapBottomSheet (content)
```

### 4.2 Map → Store (Write Path)

```
Map Interaction                  Store Update
───────────────                  ────────────
Marker tap ───────────────────→ setSelectedSpot(spot)
Map press (empty area) ───────→ setSelectedSpot(null)
Map expand toggle ────────────→ setIsMapExpanded(!isMapExpanded)
```

### 4.3 Real-Time Updates

**User location:**
- `useLocation` hook watches position (10m interval, 5s time interval).
- Store updates `userLocation` → MapContainer re-renders user dot and distance calculations.

**Group member parkings:**
- Supabase Realtime subscription on `group_member_parkings` table.
- On change → store updates `groupMemberParkings` → GroupMemberMarkers re-render.
- Subscribe when group view is active, unsubscribe on unmount.

**Spot availability (future):**
- When spot data comes from a backend, subscribe to status changes.
- On change → store updates `nearbySpots` → SpotMarkers re-render with new colors.

### 4.4 Bottom Sheet State Machine

```
State              Trigger                    Sheet Position    Content
─────              ───────                    ──────────────    ───────
idle               Map press / dismiss        15% (collapsed)   Quick park button
spot_selected      SpotMarker press           50%               Spot details + directions
parking_active     activeParking exists        15% (collapsed)   Timer + distance + find car
parking_detail     ParkingMarker press         50%               Full parking info + retrieve
member_selected    GroupMemberMarker press     50%               Member parking details
favorite_selected  FavoriteMarker press        50%               Favorite details + navigate
full_expanded      Drag to 90%                90%               Full details + all actions
```

### 4.5 Marker Aggregation / Clustering

When the map region contains > 20 markers at a given zoom level:
1. Group markers within a 50px screen-distance radius.
2. Replace grouped markers with a single `ClusterMarker` showing the count.
3. On cluster press → `fitToCoordinates` with the cluster's member coordinates.
4. Use `onRegionChangeComplete` to recalculate clusters on zoom/pan.

---

## 5. Performance Considerations

- **`tracksViewChanges={false}`** on all custom markers after initial render. Custom marker views are expensive to re-render; disable tracking once static.
- **Memoize marker components** with `React.memo` and stable keys.
- **Debounce `onRegionChangeComplete`** (300ms) to avoid excessive clustering recalculation.
- **Lazy-load markers** outside the visible region — only render markers within the current map bounds + a small buffer.
- **Bottom sheet:** Use `@gorhom/bottom-sheet` with `enableDynamicSizing={false}` and fixed snap points for smoother performance.
- **Avoid re-renders:** Extract map marker data into a stable selector with shallow equality check from Zustand.

---

## 6. Implementation Phases

### Phase 1 — MVP (This Sprint)
- [ ] `MapContainer` with Apple Maps (`mutedStandard` + `userInterfaceStyle`)
- [ ] `ParkingMarker` with pulsing animation
- [ ] `SpotMarker` with color-coded availability
- [ ] `MapBottomSheet` with glass-morphism (reuse `@gorhom/bottom-sheet`)
- [ ] `MapControls` (center on user, zoom)
- [ ] `MapStyleConfig` (Apple Maps `mapType` + JSON for future Google Maps)
- [ ] Integration into `(tabs)/index.tsx` as primary view
- [ ] Integration into `(parking)/[id].tsx` with `RouteOverlay`
- [ ] `RouteOverlay` with straight-line dashed polyline

### Phase 2 — Enhanced
- [ ] `GroupMemberMarker` with avatars
- [ ] `FavoriteMarker` with star icons
- [ ] `ClusterMarker` with aggregation logic
- [ ] `UserLocationMarker` (custom animated dot)
- [ ] Supabase Realtime subscriptions for group member locations
- [ ] Walking route via Directions API (replacing straight-line)
- [ ] Google Maps provider option for Android

### Phase 3 — Polish
- [ ] Offline map tile caching
- [ ] Search-as-you-pan for nearby spots
- [ ] Map style customization in settings
- [ ] AR walking directions (ARKit integration)

---

## 7. Dependencies

### Already Installed (No Changes Needed)
- `react-native-maps` 1.26.20
- `@gorhom/bottom-sheet` 5.2.8
- `react-native-reanimated` 4.2.1
- `react-native-gesture-handler` (peer of bottom-sheet)
- `expo-blur` 55.0.9
- `expo-haptics` 55.0.8
- `expo-location` 55.1.2

### To Evaluate for Phase 1
- `react-native-map-clustering` — optional, for automated cluster management. If rejected, implement manual clustering in `MapContainer`.

### Not Needed for Phase 1
- No Google Maps API key
- No Mapbox token
- No additional native modules
