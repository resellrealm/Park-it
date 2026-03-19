import React, { useCallback, useMemo, useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  useColorScheme,
  Linking,
  Platform,
  Alert,
} from 'react-native';
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import type { DBParkedCar, DBParkingSpot, GroupMemberParking, DBFavoriteLocation } from '../../lib/store';
import { Colors, Typography, Spacing, BorderRadius, Shadows, Glass } from '../../constants/theme';
import type { Coordinates } from '../../types';

export type SelectedMapItem =
  | { type: 'parking'; data: DBParkedCar }
  | { type: 'spot'; data: DBParkingSpot }
  | { type: 'member'; data: GroupMemberParking }
  | { type: 'favorite'; data: DBFavoriteLocation };

interface MapBottomSheetProps {
  selectedItem: SelectedMapItem | null;
  activeParking: DBParkedCar | null;
  userLocation: Coordinates | null;
  onDismiss: () => void;
  onParkIt: () => void;
  onFindMyCar?: () => void;
  onClearParking?: () => void;
  loading?: boolean;
}

function haversineDistance(c1: Coordinates, c2: Coordinates): number {
  const R = 3959;
  const dLat = ((c2.latitude - c1.latitude) * Math.PI) / 180;
  const dLon = ((c2.longitude - c1.longitude) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((c1.latitude * Math.PI) / 180) *
      Math.cos((c2.latitude * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDistance(miles: number): string {
  if (miles < 0.1) return `${Math.round(miles * 5280)} ft`;
  return `${miles.toFixed(1)} mi`;
}

function openDirections(lat: number, lng: number) {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  const url = Platform.select({
    ios: `maps:0,0?daddr=${lat},${lng}`,
    default: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
  });
  if (url) Linking.openURL(url);
}

function ElapsedBadge({ parkedAt }: { parkedAt: string }) {
  const [text, setText] = useState('');

  useEffect(() => {
    const tick = () => {
      const ms = Date.now() - new Date(parkedAt).getTime();
      const totalMin = Math.floor(ms / 60000);
      const hrs = Math.floor(totalMin / 60);
      const mins = totalMin % 60;
      setText(hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`);
    };
    tick();
    const interval = setInterval(tick, 60000);
    return () => clearInterval(interval);
  }, [parkedAt]);

  return <Text style={styles.elapsed}>{text} ago</Text>;
}

export default function MapBottomSheet({
  selectedItem,
  activeParking,
  userLocation,
  onDismiss,
  onParkIt,
  onFindMyCar,
  onClearParking,
  loading,
}: MapBottomSheetProps) {
  const bottomSheetRef = useRef<BottomSheet>(null);
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;
  const glass = isDark ? Glass.dark : Glass.light;

  const snapPoints = useMemo(() => ['15%', '50%', '90%'], []);

  const handleSheetChanges = useCallback(
    (index: number) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (index === 0 && selectedItem) {
        onDismiss();
      }
    },
    [selectedItem, onDismiss],
  );

  useEffect(() => {
    if (selectedItem) {
      bottomSheetRef.current?.snapToIndex(1);
    } else {
      bottomSheetRef.current?.snapToIndex(0);
    }
  }, [selectedItem]);

  const distanceTo = useCallback(
    (lat: number, lng: number): string | null => {
      if (!userLocation) return null;
      const d = haversineDistance(userLocation, { latitude: lat, longitude: lng });
      return formatDistance(d);
    },
    [userLocation],
  );

  const renderContent = () => {
    if (selectedItem) {
      switch (selectedItem.type) {
        case 'parking':
          return renderParking(selectedItem.data);
        case 'spot':
          return renderSpot(selectedItem.data);
        case 'member':
          return renderMember(selectedItem.data);
        case 'favorite':
          return renderFavorite(selectedItem.data);
      }
    }

    // Default collapsed content
    if (activeParking) {
      return renderActiveParking();
    }
    return renderParkItButton();
  };

  const renderParkItButton = () => (
    <View style={styles.defaultContent}>
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          onParkIt();
        }}
        disabled={loading}
        style={({ pressed }) => [
          styles.parkItButton,
          { opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
        ]}
      >
        <Ionicons name="car" size={24} color="#FFFFFF" />
        <Text style={styles.parkItText}>PARK IT</Text>
      </Pressable>
    </View>
  );

  const renderActiveParking = () => {
    const dist = distanceTo(activeParking!.latitude, activeParking!.longitude);
    return (
      <View style={styles.defaultContent}>
        <View style={styles.row}>
          <View style={[styles.statusDot, { backgroundColor: colors.success }]} />
          <Text style={[styles.statusLabel, { color: colors.success }]}>Car Parked</Text>
          <ElapsedBadge parkedAt={activeParking!.parked_at} />
        </View>
        {dist && (
          <Text style={[styles.subText, { color: colors.textSecondary }]}>{dist} away</Text>
        )}
        <View style={styles.buttonRow}>
          {onFindMyCar && (
            <Pressable
              onPress={onFindMyCar}
              style={[styles.actionButton, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="navigate" size={16} color={isDark ? '#0A0A0A' : '#FFFFFF'} />
              <Text style={[styles.actionText, { color: isDark ? '#0A0A0A' : '#FFFFFF' }]}>
                Find My Car
              </Text>
            </Pressable>
          )}
          {onClearParking && (
            <Pressable onPress={onClearParking} style={styles.secondaryButton}>
              <Text style={[styles.secondaryText, { color: colors.textSecondary }]}>Retrieved</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  const renderParking = (car: DBParkedCar) => {
    const dist = distanceTo(car.latitude, car.longitude);
    return (
      <View style={styles.detailContent}>
        <View style={styles.row}>
          <Ionicons name="car" size={20} color={colors.text} />
          <Text style={[styles.detailTitle, { color: colors.text }]}>Your Parked Car</Text>
        </View>
        <Text style={[styles.detailAddress, { color: colors.textSecondary }]} numberOfLines={2}>
          {car.address || `${car.latitude.toFixed(4)}, ${car.longitude.toFixed(4)}`}
        </Text>
        <ElapsedBadge parkedAt={car.parked_at} />
        {dist && (
          <Text style={[styles.subText, { color: colors.textSecondary }]}>{dist} away</Text>
        )}
        <View style={styles.buttonRow}>
          <Pressable
            onPress={() => openDirections(car.latitude, car.longitude)}
            style={[styles.actionButton, { backgroundColor: colors.primary }]}
          >
            <Ionicons name="navigate" size={16} color={isDark ? '#0A0A0A' : '#FFFFFF'} />
            <Text style={[styles.actionText, { color: isDark ? '#0A0A0A' : '#FFFFFF' }]}>
              Get Directions
            </Text>
          </Pressable>
          {onClearParking && (
            <Pressable onPress={onClearParking} style={styles.secondaryButton}>
              <Text style={[styles.secondaryText, { color: colors.error }]}>Mark Retrieved</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  const renderSpot = (spot: DBParkingSpot) => {
    const dist = distanceTo(spot.latitude, spot.longitude);
    const ratio = spot.available_spots / Math.max(spot.total_spots, 1);
    const statusColor = ratio <= 0 ? colors.occupied : ratio <= 0.25 ? colors.limited : colors.available;
    const statusText = ratio <= 0 ? 'Full' : ratio <= 0.25 ? 'Limited' : 'Available';

    return (
      <View style={styles.detailContent}>
        <Text style={[styles.detailTitle, { color: colors.text }]}>{spot.name}</Text>
        <Text style={[styles.detailAddress, { color: colors.textSecondary }]}>{spot.address}</Text>
        <View style={styles.row}>
          <View style={[styles.badge, { backgroundColor: statusColor + '20' }]}>
            <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
            <Text style={[styles.badgeText, { color: statusColor }]}>{statusText}</Text>
          </View>
          {dist && <Text style={[styles.subText, { color: colors.textSecondary }]}>{dist}</Text>}
          <Text style={[styles.subText, { color: colors.textSecondary }]}>
            ${spot.price_per_hour}/hr
          </Text>
        </View>
        <Pressable
          onPress={() => openDirections(spot.latitude, spot.longitude)}
          style={[styles.actionButton, { backgroundColor: colors.primary, alignSelf: 'stretch' }]}
        >
          <Ionicons name="navigate" size={16} color={isDark ? '#0A0A0A' : '#FFFFFF'} />
          <Text style={[styles.actionText, { color: isDark ? '#0A0A0A' : '#FFFFFF' }]}>
            Get Directions
          </Text>
        </Pressable>
      </View>
    );
  };

  const renderMember = (member: GroupMemberParking) => {
    const name = member.user_name || member.user_email?.split('@')[0] || 'Member';
    const dist = distanceTo(member.latitude, member.longitude);
    return (
      <View style={styles.detailContent}>
        <Text style={[styles.detailTitle, { color: colors.text }]}>{name}</Text>
        <Text style={[styles.detailAddress, { color: colors.textSecondary }]} numberOfLines={2}>
          {member.address || `${member.latitude.toFixed(4)}, ${member.longitude.toFixed(4)}`}
        </Text>
        {dist && (
          <Text style={[styles.subText, { color: colors.textSecondary }]}>{dist} away</Text>
        )}
        <Pressable
          onPress={() => openDirections(member.latitude, member.longitude)}
          style={[styles.actionButton, { backgroundColor: colors.primary, alignSelf: 'stretch' }]}
        >
          <Ionicons name="navigate" size={16} color={isDark ? '#0A0A0A' : '#FFFFFF'} />
          <Text style={[styles.actionText, { color: isDark ? '#0A0A0A' : '#FFFFFF' }]}>
            Get Directions
          </Text>
        </Pressable>
      </View>
    );
  };

  const renderFavorite = (fav: DBFavoriteLocation) => {
    const dist = distanceTo(fav.latitude, fav.longitude);
    return (
      <View style={styles.detailContent}>
        <View style={styles.row}>
          <Ionicons name="star" size={18} color="#D97706" />
          <Text style={[styles.detailTitle, { color: colors.text }]}>{fav.name}</Text>
        </View>
        <Text style={[styles.detailAddress, { color: colors.textSecondary }]} numberOfLines={2}>
          {fav.address || `${fav.latitude.toFixed(4)}, ${fav.longitude.toFixed(4)}`}
        </Text>
        {dist && (
          <Text style={[styles.subText, { color: colors.textSecondary }]}>{dist} away</Text>
        )}
        <Pressable
          onPress={() => openDirections(fav.latitude, fav.longitude)}
          style={[styles.actionButton, { backgroundColor: colors.primary, alignSelf: 'stretch' }]}
        >
          <Ionicons name="navigate" size={16} color={isDark ? '#0A0A0A' : '#FFFFFF'} />
          <Text style={[styles.actionText, { color: isDark ? '#0A0A0A' : '#FFFFFF' }]}>
            Navigate
          </Text>
        </Pressable>
      </View>
    );
  };

  return (
    <BottomSheet
      ref={bottomSheetRef}
      index={0}
      snapPoints={snapPoints}
      onChange={handleSheetChanges}
      enableDynamicSizing={false}
      handleIndicatorStyle={styles.handle}
      backgroundStyle={[styles.background, { backgroundColor: glass.backgroundStrong }]}
      style={styles.sheet}
    >
      <BottomSheetView style={styles.contentContainer}>
        {renderContent()}
      </BottomSheetView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    ...Shadows.lg,
  },
  background: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
  },
  contentContainer: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
  },
  defaultContent: {
    gap: Spacing.md,
  },
  detailContent: {
    gap: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLabel: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  elapsed: {
    fontSize: Typography.caption1.fontSize,
    fontWeight: '500',
    color: '#6B7280',
  },
  subText: {
    fontSize: Typography.caption1.fontSize,
    fontWeight: '500',
  },
  detailTitle: {
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },
  detailAddress: {
    fontSize: Typography.body.fontSize,
    fontWeight: '400',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xxs,
    borderRadius: BorderRadius.full,
  },
  badgeText: {
    fontSize: Typography.caption1.fontSize,
    fontWeight: '600',
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  parkItButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    height: 52,
    borderRadius: BorderRadius.lg,
    backgroundColor: '#111827',
    ...Shadows.md,
  },
  parkItText: {
    color: '#FFFFFF',
    fontSize: Typography.headline.fontSize,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    height: 48,
    borderRadius: BorderRadius.md,
    ...Shadows.sm,
  },
  actionText: {
    fontSize: Typography.headline.fontSize,
    fontWeight: '600',
  },
  secondaryButton: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  secondaryText: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '600',
  },
});
