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
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useStore, type DBParkedCar } from '../../lib/store';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '../../constants/theme';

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
  if (miles < 0.1) return `${Math.round(miles * 5280)} ft`;
  return `${miles.toFixed(1)} mi`;
}

export default function FindMyCarScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;

  const clearActiveParking = useStore((s) => s.clearActiveParking);

  const [car, setCar] = useState<DBParkedCar | null>(null);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [elapsedTime, setElapsedTime] = useState('');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase
          .from('parked_cars')
          .select('*')
          .eq('id', id)
          .single();
        if (data) setCar(data as DBParkedCar);
      } catch {
        // Handle error
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({});
          setUserLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
        }
      } catch {
        // Location unavailable
      }
    })();
  }, []);

  useEffect(() => {
    if (car && userLocation) {
      setDistance(getDistance(userLocation.latitude, userLocation.longitude, car.latitude, car.longitude));
    }
  }, [car, userLocation]);

  useEffect(() => {
    if (!car) {
      setElapsedTime('');
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    const tick = () => {
      const ms = Date.now() - new Date(car.parked_at).getTime();
      const totalSec = Math.floor(ms / 1000);
      const hrs = Math.floor(totalSec / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      setElapsedTime(
        hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`
      );
    };
    tick();
    timerRef.current = setInterval(tick, 60000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [car]);

  const handleDirections = () => {
    if (!car) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const url = Platform.select({
      ios: `maps:0,0?daddr=${car.latitude},${car.longitude}`,
      default: `https://www.google.com/maps/dir/?api=1&destination=${car.latitude},${car.longitude}`,
    });
    Linking.openURL(url);
  };

  const handleClear = () => {
    Alert.alert('Clear Parking', 'Mark your car as retrieved?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        onPress: async () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          if (car) {
            await supabase.from('parked_cars').update({ is_active: false }).eq('id', car.id);
          }
          clearActiveParking();
          router.back();
        },
      },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!car) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.centered}>
          <Ionicons name="car-outline" size={48} color={colors.textTertiary} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            Parking record not found
          </Text>
          <Pressable onPress={() => router.back()}>
            <Text style={[styles.backLink, { color: colors.primary }]}>Go Back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text }]}>Find My Car</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.content}>
        {/* Distance */}
        {distance !== null && (
          <Animated.View entering={FadeInUp.duration(400)} style={styles.distanceContainer}>
            <Text style={[styles.distanceValue, { color: colors.text }]}>
              {formatDistance(distance)}
            </Text>
            <Text style={[styles.distanceLabel, { color: colors.textSecondary }]}>away</Text>
          </Animated.View>
        )}

        {/* Info Card */}
        <Animated.View
          entering={FadeInUp.delay(100).duration(400)}
          style={[styles.infoCard, { backgroundColor: isDark ? '#1F1F1F' : '#F5F5F5', borderColor: isDark ? '#2E2E2E' : '#E5E5E5' }]}
        >
          <View style={styles.infoRow}>
            <Ionicons name="location-outline" size={20} color={colors.textSecondary} />
            <Text style={[styles.infoText, { color: colors.text }]} numberOfLines={2}>
              {car.address || `${car.latitude.toFixed(4)}, ${car.longitude.toFixed(4)}`}
            </Text>
          </View>
          <View style={[styles.infoDivider, { backgroundColor: isDark ? '#2E2E2E' : '#E5E5E5' }]} />
          <View style={styles.infoRow}>
            <Ionicons name="time-outline" size={20} color={colors.textSecondary} />
            <Text style={[styles.infoText, { color: colors.text }]}>
              Parked {elapsedTime} ago
            </Text>
          </View>
          {car.note && (
            <>
              <View style={[styles.infoDivider, { backgroundColor: isDark ? '#2E2E2E' : '#E5E5E5' }]} />
              <View style={styles.infoRow}>
                <Ionicons name="document-text-outline" size={20} color={colors.textSecondary} />
                <Text style={[styles.infoText, { color: colors.text }]}>{car.note}</Text>
              </View>
            </>
          )}
        </Animated.View>

        {/* Directions Button */}
        <Animated.View entering={FadeInUp.delay(200).duration(400)}>
          <Pressable
            onPress={handleDirections}
            style={({ pressed }) => [
              styles.directionsButton,
              {
                backgroundColor: colors.primary,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}
          >
            <Ionicons name="navigate" size={22} color={isDark ? '#0A0A0A' : '#FFFFFF'} />
            <Text style={[styles.directionsText, { color: isDark ? '#0A0A0A' : '#FFFFFF' }]}>
              Get Directions
            </Text>
          </Pressable>
        </Animated.View>

        {/* Clear Button */}
        {car.is_active && (
          <Animated.View entering={FadeInUp.delay(300).duration(400)}>
            <Pressable onPress={handleClear} style={styles.clearButton}>
              <Text style={[styles.clearText, { color: colors.error }]}>Mark as Retrieved</Text>
            </Pressable>
          </Animated.View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  emptyText: { fontSize: Typography.body.fontSize, fontWeight: '500' },
  backLink: { fontSize: Typography.body.fontSize, fontWeight: '600', marginTop: Spacing.sm },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xxl,
    gap: Spacing.lg,
  },
  distanceContainer: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  distanceValue: {
    fontSize: 64,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  distanceLabel: {
    fontSize: Typography.body.fontSize,
    fontWeight: '500',
  },
  infoCard: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  infoText: {
    flex: 1,
    fontSize: Typography.body.fontSize,
    fontWeight: '500',
  },
  infoDivider: {
    height: 1,
    marginLeft: Spacing.lg + 20 + Spacing.md,
  },
  directionsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    height: 56,
    borderRadius: BorderRadius.lg,
    ...Shadows.md,
  },
  directionsText: {
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },
  clearButton: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  clearText: {
    fontSize: Typography.body.fontSize,
    fontWeight: '600',
  },
});
