import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import { useHaptics } from '../../hooks/useHaptics';
import { Badge } from '../ui/Badge';
import {
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
  Springs,
} from '../../constants/theme';
import type { AvailabilityStatus, ParkingFeature, ParkingSpot } from '../../types';

interface ParkingSpotCardProps {
  spot: ParkingSpot;
  onPress?: (spot: ParkingSpot) => void;
}

const FEATURE_ICONS: Record<ParkingFeature, { icon: string; label: string }> = {
  covered: { icon: 'umbrella', label: 'Covered' },
  ev_charging: { icon: 'flash', label: 'EV' },
  handicap: { icon: 'accessibility', label: 'Accessible' },
  valet: { icon: 'person', label: 'Valet' },
  security: { icon: 'shield-checkmark', label: 'Security' },
  cctv: { icon: 'videocam', label: 'CCTV' },
  lighting: { icon: 'sunny', label: 'Lit' },
  restrooms: { icon: 'water', label: 'Restrooms' },
  car_wash: { icon: 'car-sport', label: 'Car Wash' },
  wheelchair_accessible: { icon: 'accessibility', label: 'Wheelchair' },
  overnight: { icon: 'moon', label: 'Overnight' },
};

function formatDistance(meters?: number): string {
  if (meters == null) return '';
  if (meters < 1000) return `${Math.round(meters)}m`;
  return `${(meters / 1000).toFixed(1)}km`;
}

function availabilityVariant(status: AvailabilityStatus) {
  const map: Record<AvailabilityStatus, 'available' | 'limited' | 'full'> = {
    available: 'available',
    limited: 'limited',
    full: 'full',
  };
  return map[status];
}

function availabilityLabel(status: AvailabilityStatus, count: number): string {
  if (status === 'full') return 'Full';
  if (status === 'limited') return `${count} left`;
  return `${count} spots`;
}

export function ParkingSpotCard({ spot, onPress }: ParkingSpotCardProps) {
  const colors = useTheme();
  const haptics = useHaptics();
  const scale = useSharedValue(1);

  const displayFeatures = useMemo(
    () => spot.features.slice(0, 4),
    [spot.features],
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const tap = Gesture.Tap()
    .enabled(!!onPress)
    .onBegin(() => {
      scale.value = withSpring(0.97, Springs.snappy);
    })
    .onFinalize(() => {
      scale.value = withSpring(1, Springs.bouncy);
    })
    .onEnd(() => {
      runOnJS(haptics.medium)();
      if (onPress) {
        runOnJS(onPress)(spot);
      }
    });

  const distanceText = formatDistance(spot.distance);

  return (
    <GestureDetector gesture={tap}>
      <Animated.View
        style={[
          styles.card,
          Shadows.md,
          {
            backgroundColor: colors.card,
            borderColor: colors.borderLight,
            borderRadius: BorderRadius.lg,
          },
          animatedStyle,
        ]}
      >
        {/* Header row */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Text
              style={[Typography.headline, { color: colors.text }]}
              numberOfLines={1}
            >
              {spot.name}
            </Text>
            <Text
              style={[
                Typography.footnote,
                { color: colors.textSecondary, marginTop: Spacing.xxs },
              ]}
              numberOfLines={1}
            >
              {spot.address}
            </Text>
          </View>
          <Badge
            label={availabilityLabel(spot.availability, spot.availableSpots)}
            variant={availabilityVariant(spot.availability)}
          />
        </View>

        {/* Info row */}
        <View style={styles.infoRow}>
          <View style={styles.infoItem}>
            <Ionicons name="pricetag" size={14} color={colors.primary} />
            <Text style={[Typography.subheadline, { color: colors.text, fontWeight: '600', marginLeft: Spacing.xs }]}>
              ${spot.pricePerHour.toFixed(2)}
              <Text style={[Typography.caption1, { color: colors.textSecondary, fontWeight: '400' }]}>/hr</Text>
            </Text>
          </View>

          {distanceText ? (
            <View style={styles.infoItem}>
              <Ionicons name="navigate" size={14} color={colors.textSecondary} />
              <Text style={[Typography.subheadline, { color: colors.textSecondary, marginLeft: Spacing.xs }]}>
                {distanceText}
              </Text>
            </View>
          ) : null}

          {spot.rating > 0 && (
            <View style={styles.infoItem}>
              <Ionicons name="star" size={14} color={colors.warning} />
              <Text style={[Typography.subheadline, { color: colors.textSecondary, marginLeft: Spacing.xxs }]}>
                {spot.rating.toFixed(1)}
              </Text>
            </View>
          )}
        </View>

        {/* Features row */}
        {displayFeatures.length > 0 && (
          <View style={styles.featuresRow}>
            {displayFeatures.map((f) => {
              const info = FEATURE_ICONS[f];
              return (
                <View key={f} style={[styles.featureChip, { backgroundColor: colors.surfaceSecondary, borderRadius: BorderRadius.full }]}>
                  <Ionicons name={info.icon as any} size={12} color={colors.textSecondary} />
                  <Text style={[Typography.caption2, { color: colors.textSecondary, marginLeft: Spacing.xxs }]}>
                    {info.label}
                  </Text>
                </View>
              );
            })}
            {spot.features.length > 4 && (
              <Text style={[Typography.caption2, { color: colors.textTertiary, alignSelf: 'center' }]}>
                +{spot.features.length - 4}
              </Text>
            )}
          </View>
        )}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    marginHorizontal: Spacing.lg,
    marginVertical: Spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  headerLeft: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.md,
    gap: Spacing.lg,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  featuresRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  featureChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xxs,
  },
});
