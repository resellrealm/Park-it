import React, { useRef, useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, View, useColorScheme } from 'react-native';
import MapView, { Region, type MapViewProps } from 'react-native-maps';
import { useStore } from '../../lib/store';
import type { Coordinates } from '../../types';
import ParkingMarker from './ParkingMarker';
import SpotMarker from './SpotMarker';
import GroupMemberMarker from './GroupMemberMarker';
import FavoriteMarker from './FavoriteMarker';
import RouteOverlay from './RouteOverlay';

interface MapContainerProps {
  showRoute?: boolean;
  initialRegion?: Region;
  onMarkerPress?: (type: string, data: unknown) => void;
  onMapPress?: () => void;
  fitToRoute?: boolean;
  children?: React.ReactNode;
}

const DEFAULT_DELTA = 0.02;
const FOCUSED_DELTA = 0.01;
const DEFAULT_REGION: Region = {
  latitude: 37.7749,
  longitude: -122.4194,
  latitudeDelta: DEFAULT_DELTA,
  longitudeDelta: DEFAULT_DELTA,
};

const MapContainer = React.forwardRef<MapView, MapContainerProps>(
  ({ showRoute, initialRegion, onMarkerPress, onMapPress, fitToRoute, children }, ref) => {
    const mapRef = useRef<MapView>(null);
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';

    // Expose ref
    React.useImperativeHandle(ref, () => mapRef.current!, []);

    const userLocation = useStore((s) => s.userLocation);
    const activeParking = useStore((s) => s.activeParking);
    const nearbySpots = useStore((s) => s.nearbySpots);
    const groupMemberParkings = useStore((s) => s.groupMemberParkings);
    const favoriteLocations = useStore((s) => s.favoriteLocations);

    const computedRegion = useMemo<Region>(() => {
      if (initialRegion) return initialRegion;
      if (activeParking) {
        return {
          latitude: activeParking.latitude,
          longitude: activeParking.longitude,
          latitudeDelta: FOCUSED_DELTA,
          longitudeDelta: FOCUSED_DELTA,
        };
      }
      if (userLocation) {
        return {
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
          latitudeDelta: DEFAULT_DELTA,
          longitudeDelta: DEFAULT_DELTA,
        };
      }
      return DEFAULT_REGION;
    }, [initialRegion, activeParking, userLocation]);

    // Fit to route (user + car) when requested
    useEffect(() => {
      if (fitToRoute && userLocation && activeParking && mapRef.current) {
        mapRef.current.fitToCoordinates(
          [
            { latitude: userLocation.latitude, longitude: userLocation.longitude },
            { latitude: activeParking.latitude, longitude: activeParking.longitude },
          ],
          { edgePadding: { top: 80, right: 60, bottom: 200, left: 60 }, animated: true },
        );
      }
    }, [fitToRoute, userLocation, activeParking]);

    const handleMarkerPress = useCallback(
      (type: string, data: unknown) => {
        onMarkerPress?.(type, data);
      },
      [onMarkerPress],
    );

    return (
      <View style={styles.container}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={computedRegion}
          showsUserLocation
          showsMyLocationButton={false}
          showsCompass={false}
          mapType="mutedStandard"
          userInterfaceStyle={isDark ? 'dark' : 'light'}
          onPress={onMapPress}
        >
          {activeParking && (
            <ParkingMarker
              coordinate={{ latitude: activeParking.latitude, longitude: activeParking.longitude }}
              onPress={() => handleMarkerPress('parking', activeParking)}
            />
          )}

          {nearbySpots.map((spot) => (
            <SpotMarker
              key={spot.id}
              spot={spot}
              onPress={() => handleMarkerPress('spot', spot)}
            />
          ))}

          {groupMemberParkings.map((member) => (
            <GroupMemberMarker
              key={member.user_id}
              member={member}
              onPress={() => handleMarkerPress('member', member)}
            />
          ))}

          {favoriteLocations.map((fav) => (
            <FavoriteMarker
              key={fav.id}
              location={fav}
              onPress={() => handleMarkerPress('favorite', fav)}
            />
          ))}

          {showRoute && userLocation && activeParking && (
            <RouteOverlay
              origin={userLocation}
              destination={{ latitude: activeParking.latitude, longitude: activeParking.longitude }}
            />
          )}
        </MapView>
        {children}
      </View>
    );
  },
);

MapContainer.displayName = 'MapContainer';
export default MapContainer;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
});
