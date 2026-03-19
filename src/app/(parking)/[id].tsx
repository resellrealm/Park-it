import { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  useColorScheme,
  ActivityIndicator,
  Alert,
} from 'react-native';
import MapView from 'react-native-maps';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useStore, type DBParkedCar } from '../../lib/store';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { MapContainer, MapControls, MapBottomSheet } from '../../components/map';
import type { SelectedMapItem } from '../../components/map';

export default function FindMyCarScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;

  const mapRef = useRef<MapView>(null);

  const clearActiveParking = useStore((s) => s.clearActiveParking);
  const setActiveParking = useStore((s) => s.setActiveParking);
  const userLocation = useStore((s) => s.userLocation);
  const setUserLocation = useStore((s) => s.setUserLocation);

  const [car, setCar] = useState<DBParkedCar | null>(null);
  const [loading, setLoading] = useState(true);

  // Load the parked car and set it as activeParking for MapContainer
  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase
          .from('parked_cars')
          .select('*')
          .eq('id', id)
          .single();
        if (data) {
          const parkedCar = data as DBParkedCar;
          setCar(parkedCar);
          setActiveParking(parkedCar);
        }
      } catch {
        // Handle error
      } finally {
        setLoading(false);
      }
    })();
  }, [id, setActiveParking]);

  // Get and watch user location
  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;
        const loc = await Location.getCurrentPositionAsync({});
        setUserLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });

        sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, distanceInterval: 10, timeInterval: 5000 },
          (pos) => {
            setUserLocation({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            });
          },
        );
      } catch {
        // Location unavailable
      }
    })();
    return () => { sub?.remove(); };
  }, [setUserLocation]);

  const handleClear = useCallback(() => {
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
  }, [car, clearActiveParking, router]);

  const handleCenterUser = useCallback(() => {
    if (userLocation && mapRef.current) {
      mapRef.current.animateToRegion(
        { ...userLocation, latitudeDelta: 0.01, longitudeDelta: 0.01 },
        300,
      );
    }
  }, [userLocation]);

  const handleZoomIn = useCallback(() => {
    mapRef.current?.getCamera().then((camera) => {
      if (camera.zoom != null) {
        mapRef.current?.animateCamera({ zoom: camera.zoom + 1 }, { duration: 200 });
      }
    });
  }, []);

  const handleZoomOut = useCallback(() => {
    mapRef.current?.getCamera().then((camera) => {
      if (camera.zoom != null) {
        mapRef.current?.animateCamera({ zoom: camera.zoom - 1 }, { duration: 200 });
      }
    });
  }, []);

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  if (!car) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.centered}>
          <Ionicons name="car-outline" size={48} color={colors.textTertiary} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            Parking record not found
          </Text>
          <Pressable onPress={() => router.back()}>
            <Text style={[styles.backLink, { color: colors.primary }]}>Go Back</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Back header overlaid on map */}
      <View style={styles.headerOverlay}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text }]}>Find My Car</Text>
        <View style={{ width: 44 }} />
      </View>

      <MapContainer
        ref={mapRef}
        showRoute
        fitToRoute
      >
        <MapControls
          onCenterUser={handleCenterUser}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
        />
        <MapBottomSheet
          selectedItem={{ type: 'parking', data: car }}
          activeParking={car}
          userLocation={userLocation}
          onDismiss={() => {}}
          onParkIt={() => {}}
          onClearParking={handleClear}
        />
      </MapContainer>
    </View>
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
    gap: Spacing.sm,
  },
  emptyText: {
    fontSize: Typography.body.fontSize,
    fontWeight: '500',
  },
  backLink: {
    fontSize: Typography.body.fontSize,
    fontWeight: '600',
    marginTop: Spacing.sm,
  },
  headerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: 56,
    paddingBottom: Spacing.md,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.sm,
  },
  title: {
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },
});
