import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import type { DBFavoriteLocation } from '../../lib/store';

interface FavoriteMarkerProps {
  location: DBFavoriteLocation;
  onPress: () => void;
}

function FavoriteMarker({ location, onPress }: FavoriteMarkerProps) {
  return (
    <Marker
      coordinate={{ latitude: location.latitude, longitude: location.longitude }}
      onPress={onPress}
      tracksViewChanges={false}
    >
      <View style={styles.pin}>
        <Ionicons name="star" size={16} color="#FFFFFF" />
      </View>
    </Marker>
  );
}

export default React.memo(FavoriteMarker);

const styles = StyleSheet.create({
  pin: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
});
