import { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  SafeAreaView,
  useColorScheme,
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
  FadeIn,
  FadeInUp,
  FadeInDown,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useStore, type DBParkedCar } from '../../lib/store';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
  Glass,
  Springs,
  TabColors,
} from '../../constants/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function getDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3959; // Earth radius in miles
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDistance(miles: number): string {
  if (miles < 0.1) {
    const feet = Math.round(miles * 5280);
    return `${feet} ft`;
  }
  return `${miles.toFixed(1)} mi`;
}

export default function ParkScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;
  const glass = isDark ? Glass.dark : Glass.light;

  const session = useStore((s) => s.session);
  const activeParking = useStore((s) => s.activeParking);
  const setActiveParking = useStore((s) => s.setActiveParking);
  const clearActiveParking = useStore((s) => s.clearActiveParking);

  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [elapsedTime, setElapsedTime] = useState('');
  const [distance, setDistance] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Animation values
  const buttonScale = useSharedValue(1);
  const successOpacity = useSharedValue(0);

  const requestLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({});
        setUserLocation({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        });
        return { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
      }
    } catch {
      // Location unavailable
    }
    return null;
  }, []);

  // Fetch active parking on mount
  useEffect(() => {
    (async () => {
      try {
        if (!session?.user?.id) return;
        const { data } = await supabase
          .from('parked_cars')
          .select('*')
          .eq('user_id', session.user.id)
          .eq('is_active', true)
          .order('parked_at', { ascending: false })
          .limit(1);
        if (data && data.length > 0) {
          setActiveParking(data[0] as DBParkedCar);
        }
      } catch {
        // Silently handle
      } finally {
        setInitialLoading(false);
      }
    })();
  }, [session, setActiveParking]);

  // Get location
  useEffect(() => {
    requestLocation();
  }, [requestLocation]);

  // Calculate distance to parked car
  useEffect(() => {
    if (activeParking && userLocation) {
      const d = getDistance(
        userLocation.latitude,
        userLocation.longitude,
        activeParking.latitude,
        activeParking.longitude
      );
      setDistance(d);
    } else {
      setDistance(null);
    }
  }, [activeParking, userLocation]);

  // Elapsed time ticker
  useEffect(() => {
    if (!activeParking) {
      setElapsedTime('');
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    const tick = () => {
      const ms = Date.now() - new Date(activeParking.parked_at).getTime();
      const totalSec = Math.floor(ms / 1000);
      const hrs = Math.floor(totalSec / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      const secs = totalSec % 60;
      setElapsedTime(
        `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
      );
    };

    tick();
    timerRef.current = setInterval(tick, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [activeParking]);

  const handleParkIt = async () => {
    if (loading) return;
    setLoading(true);

    try {
      // Get fresh location
      const loc = await requestLocation();
      if (!loc) {
        Alert.alert('Location Required', 'Please enable location services to park your car.');
        setLoading(false);
        return;
      }

      // Reverse geocode
      let address = '';
      try {
        const [result] = await Location.reverseGeocodeAsync(loc);
        if (result) {
          const parts = [result.streetNumber, result.street, result.city, result.region].filter(Boolean);
          address = parts.join(', ') || `${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)}`;
        }
      } catch {
        address = `${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)}`;
      }

      // Deactivate previous records for this user
      await supabase
        .from('parked_cars')
        .update({ is_active: false })
        .eq('user_id', session?.user?.id)
        .eq('is_active', true);

      // Insert new parking record
      const { data, error } = await supabase
        .from('parked_cars')
        .insert({
          user_id: session?.user?.id,
          latitude: loc.latitude,
          longitude: loc.longitude,
          address,
          is_active: true,
        })
        .select()
        .single();

      if (error) {
        Alert.alert('Error', 'Failed to save parking location.');
        return;
      }

      // Success feedback
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      buttonScale.value = withSequence(
        withSpring(0.9, { damping: 10, stiffness: 400 }),
        withSpring(1, { damping: 8, stiffness: 300 })
      );
      successOpacity.value = withSequence(
        withTiming(1, { duration: 200 }),
        withTiming(0, { duration: 1500 })
      );

      setActiveParking(data as DBParkedCar);
    } catch {
      Alert.alert('Error', 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleFindMyCar = () => {
    if (!activeParking) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const url = Platform.select({
      ios: `maps:0,0?daddr=${activeParking.latitude},${activeParking.longitude}`,
      default: `https://www.google.com/maps/dir/?api=1&destination=${activeParking.latitude},${activeParking.longitude}`,
    });
    Linking.openURL(url);
  };

  const handleClearParking = () => {
    Alert.alert(
      'Clear Parking',
      'Mark your car as retrieved?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          onPress: async () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            if (activeParking) {
              await supabase
                .from('parked_cars')
                .update({ is_active: false })
                .eq('id', activeParking.id);
            }
            clearActiveParking();
          },
        },
      ]
    );
  };

  const buttonAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  const successAnimStyle = useAnimatedStyle(() => ({
    opacity: successOpacity.value,
  }));

  if (initialLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={TabColors.park} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <Animated.View entering={FadeIn.duration(400)} style={styles.header}>
        <Text style={[styles.logo, { color: colors.text }]}>Park It</Text>
        {userLocation && (
          <View style={[styles.locationPill, { backgroundColor: TabColors.park + '12' }]}>
            <Ionicons name="location" size={12} color={TabColors.park} />
            <Text style={[styles.locationText, { color: TabColors.park }]}>
              {userLocation.latitude.toFixed(3)}, {userLocation.longitude.toFixed(3)}
            </Text>
          </View>
        )}
      </Animated.View>

      <View style={styles.content}>
        {activeParking ? (
          /* ── Car is parked ── */
          <Animated.View entering={FadeInUp.duration(500)} style={styles.parkedContainer}>
            {/* Status badge */}
            <Animated.View entering={FadeInDown.delay(80).duration(400)}>
              <View
                style={[
                  styles.statusCard,
                  {
                    backgroundColor: glass.background,
                    borderColor: colors.success + '30',
                  },
                ]}
              >
                <View style={[styles.statusDot, { backgroundColor: colors.success }]} />
                <Text style={[styles.statusText, { color: colors.success }]}>Car Parked</Text>
              </View>
            </Animated.View>

            {/* Timer */}
            <Text style={[styles.timer, { color: colors.text }]}>{elapsedTime}</Text>
            <Text style={[styles.timerLabel, { color: colors.textSecondary }]}>Time parked</Text>

            {/* Address — glass card */}
            <Animated.View entering={FadeInDown.delay(160).duration(400).springify()}>
              <View
                style={[
                  styles.addressCard,
                  {
                    backgroundColor: glass.background,
                    borderColor: glass.border,
                  },
                ]}
              >
                <View style={[styles.addressIcon, { backgroundColor: TabColors.park + '12' }]}>
                  <Ionicons name="location-outline" size={20} color={TabColors.park} />
                </View>
                <Text style={[styles.addressText, { color: colors.text }]} numberOfLines={2}>
                  {activeParking.address || `${activeParking.latitude.toFixed(4)}, ${activeParking.longitude.toFixed(4)}`}
                </Text>
              </View>
            </Animated.View>

            {/* Distance */}
            {distance !== null && (
              <Text style={[styles.distanceText, { color: colors.textSecondary }]}>
                {formatDistance(distance)} away
              </Text>
            )}

            {/* Find My Car Button */}
            <Animated.View entering={FadeInDown.delay(240).duration(400).springify()}>
              <AnimatedPressable
                onPress={handleFindMyCar}
                style={({ pressed }) => [
                  styles.findButton,
                  {
                    backgroundColor: TabColors.park,
                    transform: [{ scale: pressed ? 0.97 : 1 }],
                  },
                ]}
              >
                <Ionicons name="navigate" size={22} color="#FFFFFF" />
                <Text style={styles.findButtonText}>Find My Car</Text>
              </AnimatedPressable>
            </Animated.View>

            {/* Clear Button */}
            <Pressable onPress={handleClearParking} style={styles.clearButton}>
              <Text style={[styles.clearButtonText, { color: colors.textSecondary }]}>
                Mark as Retrieved
              </Text>
            </Pressable>
          </Animated.View>
        ) : (
          /* ── No car parked ── */
          <Animated.View entering={FadeInUp.duration(500)} style={styles.parkContainer}>
            <Text style={[styles.prompt, { color: colors.textSecondary }]}>
              Tap to save your parking location
            </Text>

            {/* Park It Button */}
            <Animated.View style={buttonAnimStyle}>
              <AnimatedPressable
                onPress={handleParkIt}
                disabled={loading}
                style={({ pressed }) => [
                  styles.parkButton,
                  {
                    backgroundColor: TabColors.park,
                    transform: [{ scale: pressed ? 0.95 : 1 }],
                    opacity: loading ? 0.7 : 1,
                  },
                ]}
              >
                {loading ? (
                  <ActivityIndicator size="large" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="car" size={48} color="#FFFFFF" />
                    <Text style={styles.parkButtonText}>PARK IT</Text>
                  </>
                )}
              </AnimatedPressable>
            </Animated.View>

            {/* Success flash */}
            <Animated.View style={[styles.successFlash, successAnimStyle]} pointerEvents="none">
              <Ionicons name="checkmark-circle" size={64} color={colors.success} />
              <Text style={[styles.successText, { color: colors.success }]}>Parked!</Text>
            </Animated.View>
          </Animated.View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  logo: {
    fontSize: Typography.largeTitle.fontSize,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  locationText: {
    fontSize: 11,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },

  // ── Park state ──
  parkContainer: {
    alignItems: 'center',
    gap: Spacing.xxl,
  },
  prompt: {
    fontSize: Typography.body.fontSize,
    fontWeight: '500',
    textAlign: 'center',
  },
  parkButton: {
    width: 200,
    height: 200,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    ...Shadows.xl,
  },
  parkButtonText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 2,
  },
  successFlash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  successText: {
    fontSize: Typography.title2.fontSize,
    fontWeight: '800',
  },

  // ── Parked state ──
  parkedContainer: {
    alignItems: 'center',
    gap: Spacing.md,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  timer: {
    fontSize: 56,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: Spacing.lg,
  },
  timerLabel: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '500',
    marginTop: -Spacing.sm,
  },
  addressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    marginTop: Spacing.md,
    width: '100%',
  },
  addressIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addressText: {
    flex: 1,
    fontSize: Typography.body.fontSize,
    fontWeight: '500',
  },
  distanceText: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '600',
  },
  findButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    width: '100%',
    height: 56,
    borderRadius: BorderRadius.lg,
    marginTop: Spacing.lg,
    ...Shadows.md,
  },
  findButtonText: {
    color: '#FFFFFF',
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },
  clearButton: {
    paddingVertical: Spacing.md,
  },
  clearButtonText: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '600',
  },
});
