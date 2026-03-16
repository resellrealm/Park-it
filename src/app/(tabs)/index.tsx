import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  SafeAreaView,
  FlatList,
  useColorScheme,
  Dimensions,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  FadeInUp,
  runOnJS,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useStore } from '../../lib/store';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '../../constants/theme';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const SHEET_COLLAPSED = 280;
const SHEET_EXPANDED = SCREEN_HEIGHT * 0.75;

type ParkingSpot = {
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
  distance?: number;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function SpotCard({ spot, onPress, isDark, colors }: {
  spot: any;
  onPress: () => void;
  isDark: boolean;
  colors: any;
}) {
  const availability = spot.available_spots / spot.total_spots;
  const availabilityColor =
    availability > 0.5 ? colors.success : availability > 0.2 ? colors.warning : colors.error;

  return (
    <AnimatedPressable
      entering={FadeInUp.duration(300)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.spotCard,
        {
          backgroundColor: isDark ? '#1F1F1F' : '#FFFFFF',
          borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <View style={styles.spotCardLeft}>
        <View style={[styles.spotTypeIcon, { backgroundColor: colors.primary + '15' }]}>
          <Ionicons
            name={
              spot.type === 'garage'
                ? 'business-outline'
                : spot.type === 'lot'
                ? 'grid-outline'
                : 'car-outline'
            }
            size={22}
            color={colors.primary}
          />
        </View>
      </View>

      <View style={styles.spotCardCenter}>
        <Text style={[styles.spotName, { color: colors.text }]} numberOfLines={1}>
          {spot.name}
        </Text>
        <Text style={[styles.spotAddress, { color: colors.textSecondary }]} numberOfLines={1}>
          {spot.address}
        </Text>
        <View style={styles.spotMeta}>
          <View style={styles.spotMetaItem}>
            <Ionicons name="navigate-outline" size={12} color={colors.textSecondary} />
            <Text style={[styles.spotMetaText, { color: colors.textSecondary }]}>
              {spot.distance ? `${spot.distance.toFixed(1)} mi` : '--'}
            </Text>
          </View>
          <View style={styles.spotMetaItem}>
            <Ionicons name="star" size={12} color="#FFB800" />
            <Text style={[styles.spotMetaText, { color: colors.textSecondary }]}>
              {spot.rating?.toFixed(1) ?? 'N/A'}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.spotCardRight}>
        <Text style={[styles.spotPrice, { color: colors.text }]}>
          ${spot.price_per_hour.toFixed(2)}
        </Text>
        <Text style={[styles.spotPriceLabel, { color: colors.textSecondary }]}>/hr</Text>
        <View style={styles.availabilityContainer}>
          <View
            style={[
              styles.availabilityDot,
              { backgroundColor: availabilityColor },
            ]}
          />
          <Text style={[styles.availabilityText, { color: availabilityColor }]}>
            {spot.available_spots} left
          </Text>
        </View>
      </View>
    </AnimatedPressable>
  );
}

export default function MapScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;

  const nearbySpots = useStore((s) => s.nearbySpots);
  const setNearbySpots = useStore((s) => s.setNearbySpots);

  const [locationPermission, setLocationPermission] = useState(false);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const sheetTranslateY = useSharedValue(SCREEN_HEIGHT - SHEET_COLLAPSED);
  const sheetContext = useSharedValue(0);

  const requestLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        setLocationPermission(true);
        const loc = await Location.getCurrentPositionAsync({});
        setUserLocation({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        });
      }
    } catch (e) {
      // Location unavailable
    }
  }, []);

  const fetchNearbySpots = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('parking_locations')
        .select('*')
        .eq('is_active', true)
        .order('available_spots', { ascending: false })
        .limit(20);

      if (!error && data) {
        const spotsWithDistance = data.map((spot: any) => ({
          ...spot,
          distance: userLocation
            ? getDistance(
                userLocation.latitude,
                userLocation.longitude,
                spot.latitude,
                spot.longitude
              )
            : undefined,
        }));
        spotsWithDistance.sort((a: any, b: any) => (a.distance ?? 999) - (b.distance ?? 999));
        setNearbySpots(spotsWithDistance);
      }
    } catch (e) {
      // Handle fetch error silently
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userLocation, setNearbySpots]);

  useEffect(() => {
    requestLocation();
  }, [requestLocation]);

  useEffect(() => {
    fetchNearbySpots();
  }, [fetchNearbySpots]);

  const onRefresh = () => {
    setRefreshing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    fetchNearbySpots();
  };

  const handleSpotPress = (spot: any) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push(`/(parking)/${spot.id}`);
  };

  const panGesture = Gesture.Pan()
    .onStart(() => {
      sheetContext.value = sheetTranslateY.value;
    })
    .onUpdate((event) => {
      const newY = sheetContext.value + event.translationY;
      const minY = SCREEN_HEIGHT - SHEET_EXPANDED;
      const maxY = SCREEN_HEIGHT - SHEET_COLLAPSED;
      sheetTranslateY.value = Math.max(minY, Math.min(maxY, newY));
    })
    .onEnd((event) => {
      const minY = SCREEN_HEIGHT - SHEET_EXPANDED;
      const maxY = SCREEN_HEIGHT - SHEET_COLLAPSED;
      const mid = (minY + maxY) / 2;

      if (event.velocityY < -500) {
        sheetTranslateY.value = withSpring(minY, { damping: 20, stiffness: 150 });
        runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Light);
      } else if (event.velocityY > 500) {
        sheetTranslateY.value = withSpring(maxY, { damping: 20, stiffness: 150 });
        runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Light);
      } else {
        sheetTranslateY.value = withSpring(
          sheetTranslateY.value < mid ? minY : maxY,
          { damping: 20, stiffness: 150 }
        );
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetTranslateY.value }],
  }));

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Map Placeholder */}
      <View style={[styles.mapContainer, { backgroundColor: isDark ? '#141414' : '#EBEBEB' }]}>
        <View style={styles.mapPlaceholder}>
          <Ionicons name="map" size={64} color={isDark ? '#2E2E2E' : '#A3A3A3'} />
          <Text style={[styles.mapPlaceholderText, { color: isDark ? '#525252' : '#737373' }]}>
            Map View - requires react-native-maps on device
          </Text>
          {userLocation && (
            <View style={styles.locationBadge}>
              <Ionicons name="location" size={14} color={colors.primary} />
              <Text style={styles.locationBadgeText}>
                {userLocation.latitude.toFixed(4)}, {userLocation.longitude.toFixed(4)}
              </Text>
            </View>
          )}
        </View>

        {/* Recenter Button */}
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            requestLocation();
          }}
          style={[
            styles.recenterButton,
            { backgroundColor: isDark ? '#1F1F1F' : '#FFFFFF', ...Shadows.md },
          ]}
        >
          <Ionicons name="locate" size={22} color={colors.primary} />
        </Pressable>
      </View>

      {/* Bottom Sheet */}
      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[
            styles.bottomSheet,
            {
              backgroundColor: colors.background,
              ...Shadows.lg,
            },
            sheetStyle,
          ]}
        >
          {/* Handle */}
          <View style={styles.sheetHandle}>
            <View
              style={[styles.handle, { backgroundColor: isDark ? '#404040' : '#D4D4D4' }]}
            />
          </View>

          {/* Header */}
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>Nearby Parking</Text>
            <View style={styles.spotCount}>
              <Text style={[styles.spotCountText, { color: colors.primary }]}>
                {nearbySpots?.length ?? 0} spots
              </Text>
            </View>
          </View>

          {/* Spots List */}
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                Finding parking spots...
              </Text>
            </View>
          ) : (
            <FlatList
              data={nearbySpots ?? []}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <SpotCard
                  spot={item}
                  onPress={() => handleSpotPress(item)}
                  isDark={isDark}
                  colors={colors}
                />
              )}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={colors.primary}
                />
              }
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons name="car-outline" size={48} color={colors.textSecondary} />
                  <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                    No parking spots found nearby
                  </Text>
                  <Pressable onPress={onRefresh}>
                    <Text style={[styles.emptyAction, { color: colors.primary }]}>
                      Tap to refresh
                    </Text>
                  </Pressable>
                </View>
              }
            />
          )}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

function getDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3959; // Earth radius in miles
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg: number) {
  return (deg * Math.PI) / 180;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  mapContainer: {
    flex: 1,
    position: 'relative',
  },
  mapPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  mapPlaceholderText: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '500',
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
  },
  locationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.light.primary + '15',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  locationBadgeText: {
    fontSize: 11,
    color: Colors.light.primary,
    fontWeight: '600',
  },
  recenterButton: {
    position: 'absolute',
    top: 60,
    right: Spacing.lg,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: SCREEN_HEIGHT,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  sheetHandle: {
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
  },
  sheetTitle: {
    fontSize: Typography.title1.fontSize,
    fontWeight: '700',
  },
  spotCount: {
    backgroundColor: Colors.light.primary + '15',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  spotCountText: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 200,
  },
  spotCard: {
    flexDirection: 'row',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    marginBottom: Spacing.sm,
    alignItems: 'center',
  },
  spotCardLeft: {
    marginRight: Spacing.md,
  },
  spotTypeIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spotCardCenter: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  spotName: {
    fontSize: Typography.body.fontSize,
    fontWeight: '700',
  },
  spotAddress: {
    fontSize: Typography.caption2.fontSize,
    marginTop: 2,
  },
  spotMeta: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.xs,
  },
  spotMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  spotMetaText: {
    fontSize: 11,
    fontWeight: '500',
  },
  spotCardRight: {
    alignItems: 'flex-end',
  },
  spotPrice: {
    fontSize: Typography.title3.fontSize,
    fontWeight: '800',
  },
  spotPriceLabel: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: -2,
  },
  availabilityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: Spacing.xs,
  },
  availabilityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  availabilityText: {
    fontSize: 11,
    fontWeight: '600',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: Spacing.xxl,
    gap: Spacing.md,
  },
  loadingText: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '500',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: Spacing.xxl,
    gap: Spacing.sm,
  },
  emptyText: {
    fontSize: Typography.body.fontSize,
    fontWeight: '500',
  },
  emptyAction: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '600',
    marginTop: Spacing.xs,
  },
});
