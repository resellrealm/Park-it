import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Marker } from 'react-native-maps';
import { Colors } from '../../constants/theme';
import type { DBParkingSpot } from '../../lib/store';

interface SpotMarkerProps {
  spot: DBParkingSpot;
  onPress: () => void;
}

function getSpotColor(spot: DBParkingSpot): string {
  const ratio = spot.available_spots / Math.max(spot.total_spots, 1);
  if (ratio <= 0) return Colors.light.occupied;
  if (ratio <= 0.25) return Colors.light.limited;
  return Colors.light.available;
}

function SpotMarker({ spot, onPress }: SpotMarkerProps) {
  const color = getSpotColor(spot);

  return (
    <Marker
      coordinate={{ latitude: spot.latitude, longitude: spot.longitude }}
      onPress={onPress}
      tracksViewChanges={false}
    >
      <View style={[styles.dot, { backgroundColor: color }]} />
    </Marker>
  );
}

export default React.memo(SpotMarker);

const styles = StyleSheet.create({
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
});
