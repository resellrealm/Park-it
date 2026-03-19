import { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  StyleSheet,
  useColorScheme,
  ActivityIndicator,
  Alert,
} from 'react-native';
import MapView from 'react-native-maps';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useStore, type DBParkedCar } from '../../lib/store';
import { Colors } from '../../constants/theme';
import { MapContainer, MapBottomSheet, MapControls } from '../../components/map';
import type { SelectedMapItem } from '../../components/map';

export default function ParkScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;

  const mapRef = useRef<MapView>(null);

  const session = useStore((s) => s.session);
  const activeParking = useStore((s) => s.activeParking);
  const setActiveParking = useStore((s) => s.setActiveParking);
  const clearActiveParking = useStore((s) => s.clearActiveParking);
  const userLocation = useStore((s) => s.userLocation);
  const setUserLocation = useStore((s) => s.setUserLocation);

  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<SelectedMapItem | null>(null);

  // Request location and update store
  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({});
          setUserLocation({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
          });
        }
      } catch {
        // Location unavailable
      }
    })();
  }, [setUserLocation]);

  // Watch location updates
  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    (async () => {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status !== 'granted') return;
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
        // Watch unavailable
      }
    })();
    return () => { sub?.remove(); };
  }, [setUserLocation]);

  // Load active parking from Supabase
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

  const handleParkIt = useCallback(async () => {
    if (loading) return;
    setLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Location Required', 'Please enable location services to park your car.');
        setLoading(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({});
      const coords = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
      setUserLocation(coords);

      let address = '';
      try {
        const [result] = await Location.reverseGeocodeAsync(coords);
        if (result) {
          const parts = [result.streetNumber, result.street, result.city, result.region].filter(Boolean);
          address = parts.join(', ') || `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`;
        }
      } catch {
        address = `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`;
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
          latitude: coords.latitude,
          longitude: coords.longitude,
          address,
          is_active: true,
        })
        .select()
        .single();

      if (error) {
        Alert.alert('Error', 'Failed to save parking location.');
        return;
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setActiveParking(data as DBParkedCar);
    } catch {
      Alert.alert('Error', 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [loading, session, setActiveParking, setUserLocation]);

  const handleFindMyCar = useCallback(() => {
    if (!activeParking) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push(`/(parking)/${activeParking.id}`);
  }, [activeParking, router]);

  const handleClearParking = useCallback(() => {
    Alert.alert('Clear Parking', 'Mark your car as retrieved?', [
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
          setSelectedItem(null);
        },
      },
    ]);
  }, [activeParking, clearActiveParking]);

  const handleMarkerPress = useCallback(
    (type: string, data: unknown) => {
      setSelectedItem({ type, data } as SelectedMapItem);
    },
    [],
  );

  const handleMapPress = useCallback(() => {
    setSelectedItem(null);
  }, []);

  const handleCenterUser = useCallback(() => {
    if (userLocation && mapRef.current) {
      mapRef.current.animateToRegion(
        {
          ...userLocation,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        },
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

  if (initialLoading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapContainer
        ref={mapRef}
        onMarkerPress={handleMarkerPress}
        onMapPress={handleMapPress}
      >
        <MapControls
          onCenterUser={handleCenterUser}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
        />
        <MapBottomSheet
          selectedItem={selectedItem}
          activeParking={activeParking}
          userLocation={userLocation}
          onDismiss={() => setSelectedItem(null)}
          onParkIt={handleParkIt}
          onFindMyCar={handleFindMyCar}
          onClearParking={handleClearParking}
          loading={loading}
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
  },
});
