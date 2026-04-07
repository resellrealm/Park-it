import { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  StyleSheet,
  useColorScheme,
  Alert,
} from 'react-native';
import MapView from 'react-native-maps';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useStore, type DBParkedCar } from '../../lib/store';
import { Colors } from '../../constants/theme';
import { MapContainer, MapBottomSheet, MapControls } from '../../components/map';
import type { SelectedMapItem } from '../../components/map';

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export default function ParkScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;

  const mapRef = useRef<MapView>(null);

  const user = useStore((s) => s.user);
  const activeParking = useStore((s) => s.activeParking);
  const setActiveParking = useStore((s) => s.setActiveParking);
  const clearActiveParking = useStore((s) => s.clearActiveParking);
  const parkingHistory = useStore((s) => s.parkingHistory);
  const setParkingHistory = useStore((s) => s.setParkingHistory);
  const userLocation = useStore((s) => s.userLocation);
  const setUserLocation = useStore((s) => s.setUserLocation);

  const [loading, setLoading] = useState(false);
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

      // Deactivate any existing active parking in history
      if (activeParking) {
        const updated = parkingHistory.map((p) =>
          p.id === activeParking.id ? { ...p, is_active: false } : p,
        );
        setParkingHistory(updated);
      }

      const newParking: DBParkedCar = {
        id: generateId(),
        user_id: user?.id ?? 'local',
        latitude: coords.latitude,
        longitude: coords.longitude,
        address,
        note: null,
        parked_at: new Date().toISOString(),
        is_active: true,
        created_at: new Date().toISOString(),
        photo_url: null,
        floor_note: null,
        timer_minutes: null,
        vehicle_id: null,
      };

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setActiveParking(newParking);
    } catch {
      Alert.alert('Error', 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [loading, user, activeParking, parkingHistory, setActiveParking, setParkingHistory, setUserLocation]);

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
        onPress: () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          if (activeParking) {
            // Move to history as inactive
            const deactivated = { ...activeParking, is_active: false };
            setParkingHistory([deactivated, ...parkingHistory]);
          }
          clearActiveParking();
          setSelectedItem(null);
        },
      },
    ]);
  }, [activeParking, clearActiveParking, parkingHistory, setParkingHistory]);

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
});
