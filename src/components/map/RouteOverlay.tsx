import React from 'react';
import { View, Text, StyleSheet, useColorScheme } from 'react-native';
import { Polyline, Marker } from 'react-native-maps';
import { BlurView } from 'expo-blur';
import type { Coordinates } from '../../types';
import { Colors, Typography, Glass } from '../../constants/theme';

interface RouteOverlayProps {
  origin: Coordinates;
  destination: Coordinates;
}

function haversineDistance(c1: Coordinates, c2: Coordinates): number {
  const R = 3959; // miles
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

function formatWalkTime(miles: number): string {
  const minutes = Math.round((miles / 3) * 60); // ~3 mph walking
  if (minutes < 1) return '<1 min';
  return `~${minutes} min`;
}

function RouteOverlay({ origin, destination }: RouteOverlayProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;

  const dist = haversineDistance(origin, destination);
  const midpoint: Coordinates = {
    latitude: (origin.latitude + destination.latitude) / 2,
    longitude: (origin.longitude + destination.longitude) / 2,
  };

  return (
    <>
      <Polyline
        coordinates={[origin, destination]}
        strokeColor="#111827"
        strokeWidth={3}
        lineDashPattern={[8, 6]}
      />
      <Marker coordinate={midpoint} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
        <BlurView
          intensity={80}
          tint={isDark ? 'dark' : 'light'}
          style={styles.badge}
        >
          <Text style={[styles.distance, { color: colors.text }]}>
            {formatDistance(dist)}
          </Text>
          <Text style={[styles.walkTime, { color: colors.textSecondary }]}>
            {formatWalkTime(dist)}
          </Text>
        </BlurView>
      </Marker>
    </>
  );
}

export default React.memo(RouteOverlay);

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    alignItems: 'center',
    overflow: 'hidden',
  },
  distance: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '700',
  },
  walkTime: {
    fontSize: Typography.caption2.fontSize,
    fontWeight: '500',
  },
});
