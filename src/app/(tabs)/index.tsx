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
  withRepeat,
  withDelay,
  FadeIn,
  FadeInUp,
  FadeInDown,
  Easing,
  interpolate,
  cancelAnimation,
  runOnJS,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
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
  const R = 3959;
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

function RippleRing({ delay: ringDelay, scale: ringScale }: { delay: number; scale: number }) {
  const opacity = useSharedValue(0);
  const scale = useSharedValue(1);

  useEffect(() => {
    opacity.value = withDelay(
      ringDelay,
      withRepeat(
        withSequence(
          withTiming(0.3, { duration: 0 }),
          withTiming(0, { duration: 2000, easing: Easing.out(Easing.ease) }),
        ),
        -1,
        false,
      ),
    );
    scale.value = withDelay(
      ringDelay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 0 }),
          withTiming(ringScale, { duration: 2000, easing: Easing.out(Easing.ease) }),
        ),
        -1,
        false,
      ),
    );
  }, [ringDelay, ringScale, opacity, scale]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          width: 200,
          height: 200,
          borderRadius: 100,
          borderWidth: 2,
          borderColor: TabColors.park,
        },
        animStyle,
      ]}
      pointerEvents="none"
    />
  );
}

function ElapsedTimer({ parkedAt, colors }: { parkedAt: string; colors: typeof Colors.light | typeof Colors.dark }) {
  const [elapsed, setElapsed] = useState({ hrs: '00', mins: '00', secs: '00' });

  useEffect(() => {
    const tick = () => {
      const ms = Date.now() - new Date(parkedAt).getTime();
      const totalSec = Math.floor(ms / 1000);
      const hrs = Math.floor(totalSec / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      const secs = totalSec % 60;
      setElapsed({
        hrs: hrs.toString().padStart(2, '0'),
        mins: mins.toString().padStart(2, '0'),
        secs: secs.toString().padStart(2, '0'),
      });
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [parkedAt]);

  return (
    <View style={styles.timerRow}>
      <TimerDigit value={elapsed.hrs} label="hr" colors={colors} />
      <Text style={[styles.timerSeparator, { color: colors.textTertiary }]}>:</Text>
      <TimerDigit value={elapsed.mins} label="min" colors={colors} />
      <Text style={[styles.timerSeparator, { color: colors.textTertiary }]}>:</Text>
      <TimerDigit value={elapsed.secs} label="sec" colors={colors} />
    </View>
  );
}

function TimerDigit({ value, label, colors }: { value: string; label: string; colors: typeof Colors.light | typeof Colors.dark }) {
  return (
    <View style={styles.timerDigitGroup}>
      <View style={[styles.timerDigitBox, { backgroundColor: colors.surfaceSecondary }]}>
        <Text style={[styles.timerDigitText, { color: colors.text }]}>{value}</Text>
      </View>
      <Text style={[styles.timerDigitLabel, { color: colors.textTertiary }]}>{label}</Text>
    </View>
  );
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
  const [distance, setDistance] = useState<number | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  const buttonScale = useSharedValue(1);
  const buttonGlow = useSharedValue(0);
  const successScale = useSharedValue(0);
  const successOpacity = useSharedValue(0);
  const checkScale = useSharedValue(0);

  // Idle breathing animation for the park button
  useEffect(() => {
    if (!activeParking && !loading) {
      buttonGlow.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      );
    } else {
      cancelAnimation(buttonGlow);
      buttonGlow.value = 0;
    }
  }, [activeParking, loading, buttonGlow]);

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
    } catch (err) {
      console.warn('Location unavailable:', err);
      Alert.alert('Location Error', 'Unable to retrieve your location. Please check your settings.');
    }
    return null;
  }, []);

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

  useEffect(() => {
    requestLocation();
  }, [requestLocation]);

  useEffect(() => {
    if (activeParking && userLocation) {
      const d = getDistance(
        userLocation.latitude,
        userLocation.longitude,
        activeParking.latitude,
        activeParking.longitude,
      );
      setDistance(d);
    } else {
      setDistance(null);
    }
  }, [activeParking, userLocation]);

  const dismissSuccess = useCallback(() => {
    setShowSuccess(false);
  }, []);

  const handleParkIt = async () => {
    if (loading) return;
    setLoading(true);

    try {
      const loc = await requestLocation();
      if (!loc) {
        Alert.alert('Location Required', 'Please enable location services to park your car.');
        setLoading(false);
        return;
      }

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

      if (!session?.user?.id) {
        Alert.alert('Error', 'You must be logged in to park.');
        setLoading(false);
        return;
      }

      await supabase
        .from('parked_cars')
        .update({ is_active: false })
        .eq('user_id', session.user.id)
        .eq('is_active', true);

      const { data, error } = await supabase
        .from('parked_cars')
        .insert({
          user_id: session.user.id,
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

      // Success animation sequence
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      buttonScale.value = withSequence(
        withSpring(0.85, { damping: 8, stiffness: 400 }),
        withSpring(1.05, { damping: 6, stiffness: 300 }),
        withSpring(1, Springs.gentle),
      );

      setShowSuccess(true);
      successScale.value = 0;
      successOpacity.value = 0;
      checkScale.value = 0;

      successOpacity.value = withTiming(1, { duration: 200 });
      successScale.value = withSpring(1, { damping: 12, stiffness: 200 });
      checkScale.value = withDelay(200, withSpring(1, { damping: 10, stiffness: 250 }));

      setTimeout(() => {
        successOpacity.value = withTiming(0, { duration: 400 });
        successScale.value = withTiming(0.8, { duration: 400 });
        setTimeout(dismissSuccess, 400);
      }, 1500);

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
      ],
    );
  };

  const buttonAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  const buttonGlowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(buttonGlow.value, [0, 1], [0, 0.15]),
    transform: [{ scale: interpolate(buttonGlow.value, [0, 1], [1, 1.15]) }],
  }));

  const successOverlayStyle = useAnimatedStyle(() => ({
    opacity: successOpacity.value,
    transform: [{ scale: successScale.value }],
  }));

  const checkAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
  }));

  const parkTap = Gesture.Tap()
    .enabled(!loading)
    .onBegin(() => {
      buttonScale.value = withSpring(0.92, { damping: 15, stiffness: 400 });
    })
    .onFinalize(() => {
      buttonScale.value = withSpring(1, Springs.bouncy);
    })
    .onEnd(() => {
      runOnJS(handleParkIt)();
    });

  if (initialLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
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
          <Animated.View entering={FadeInUp.duration(500)} style={styles.parkedContainer}>
            <Animated.View entering={FadeInDown.delay(80).duration(400)}>
              <View
                style={[
                  styles.statusCard,
                  {
                    backgroundColor: colors.successLight,
                    borderColor: colors.success + '30',
                  },
                ]}
              >
                <View style={[styles.statusDot, { backgroundColor: colors.success }]} />
                <Text style={[styles.statusText, { color: colors.success }]}>Car Parked</Text>
              </View>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(120).duration(400).springify()}>
              <ElapsedTimer parkedAt={activeParking.parked_at} colors={colors} />
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(200).duration(400).springify()} style={{ width: '100%' }}>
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
                <View style={styles.addressContent}>
                  <Text style={[styles.addressText, { color: colors.text }]} numberOfLines={2}>
                    {activeParking.address || `${activeParking.latitude.toFixed(4)}, ${activeParking.longitude.toFixed(4)}`}
                  </Text>
                  {distance !== null && (
                    <Text style={[styles.distanceText, { color: colors.textSecondary }]}>
                      {formatDistance(distance)} away
                    </Text>
                  )}
                </View>
              </View>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(280).duration(400).springify()} style={{ width: '100%' }}>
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

            <Animated.View entering={FadeInDown.delay(360).duration(300)}>
              <Pressable onPress={handleClearParking} style={styles.clearButton}>
                <Text style={[styles.clearButtonText, { color: colors.textSecondary }]}>
                  Mark as Retrieved
                </Text>
              </Pressable>
            </Animated.View>
          </Animated.View>
        ) : (
          <Animated.View entering={FadeInUp.duration(500)} style={styles.parkContainer}>
            <Animated.View entering={FadeInDown.delay(100).duration(400)}>
              <Text style={[styles.prompt, { color: colors.textSecondary }]}>
                Tap to save your parking location
              </Text>
            </Animated.View>

            <View style={styles.buttonWrapper}>
              <RippleRing delay={0} scale={1.4} />
              <RippleRing delay={700} scale={1.4} />
              <RippleRing delay={1400} scale={1.4} />

              <Animated.View
                style={[
                  styles.buttonGlow,
                  { backgroundColor: TabColors.park },
                  buttonGlowStyle,
                ]}
                pointerEvents="none"
              />

              <GestureDetector gesture={parkTap}>
                <Animated.View
                  style={[
                    styles.parkButton,
                    { backgroundColor: TabColors.park },
                    buttonAnimStyle,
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
                </Animated.View>
              </GestureDetector>
            </View>

            <Animated.View entering={FadeInUp.delay(200).duration(400)}>
              <Text style={[styles.hint, { color: colors.textTertiary }]}>
                GPS location will be saved automatically
              </Text>
            </Animated.View>
          </Animated.View>
        )}
      </View>

      {showSuccess && (
        <Animated.View
          style={[
            styles.successOverlay,
            { backgroundColor: colors.background },
            successOverlayStyle,
          ]}
          pointerEvents="none"
        >
          <Animated.View style={checkAnimStyle}>
            <View style={[styles.successCircle, { borderColor: colors.success }]}>
              <Ionicons name="checkmark" size={56} color={colors.success} />
            </View>
          </Animated.View>
          <Text style={[styles.successTitle, { color: colors.text }]}>Parked!</Text>
          <Text style={[styles.successSubtitle, { color: colors.textSecondary }]}>
            Location saved successfully
          </Text>
        </Animated.View>
      )}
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

  parkContainer: {
    alignItems: 'center',
    gap: Spacing.xxl,
  },
  prompt: {
    fontSize: Typography.body.fontSize,
    fontWeight: '500',
    textAlign: 'center',
  },
  hint: {
    fontSize: Typography.caption1.fontSize,
    fontWeight: '500',
    textAlign: 'center',
  },
  buttonWrapper: {
    width: 200,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonGlow: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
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

  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.lg,
    marginBottom: Spacing.xs,
  },
  timerDigitGroup: {
    alignItems: 'center',
    gap: 4,
  },
  timerDigitBox: {
    width: 64,
    height: 72,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerDigitText: {
    fontSize: 36,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  timerDigitLabel: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  timerSeparator: {
    fontSize: 28,
    fontWeight: '300',
    marginHorizontal: 6,
    marginBottom: 18,
  },

  addressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    marginTop: Spacing.sm,
  },
  addressIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addressContent: {
    flex: 1,
    gap: 2,
  },
  addressText: {
    fontSize: Typography.body.fontSize,
    fontWeight: '500',
  },
  distanceText: {
    fontSize: Typography.caption1.fontSize,
    fontWeight: '600',
  },
  findButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    height: 56,
    borderRadius: BorderRadius.lg,
    marginTop: Spacing.md,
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

  successOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
  },
  successCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {
    fontSize: Typography.title1.fontSize,
    fontWeight: '800',
  },
  successSubtitle: {
    fontSize: Typography.body.fontSize,
    fontWeight: '500',
  },
});
