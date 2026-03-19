import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Marker } from 'react-native-maps';
import type { GroupMemberParking } from '../../lib/store';

interface GroupMemberMarkerProps {
  member: GroupMemberParking;
  onPress: () => void;
}

function getInitials(member: GroupMemberParking): string {
  const name = member.user_name || member.user_email || '?';
  const parts = name.split(/[\s@]+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
}

function GroupMemberMarker({ member, onPress }: GroupMemberMarkerProps) {
  const initials = getInitials(member);
  const displayName = member.user_name || member.user_email?.split('@')[0] || 'Member';

  return (
    <Marker
      coordinate={{ latitude: member.latitude, longitude: member.longitude }}
      onPress={onPress}
      tracksViewChanges={false}
    >
      <View style={styles.container}>
        <View style={styles.avatar}>
          <Text style={styles.initials}>{initials}</Text>
        </View>
        <Text style={styles.name} numberOfLines={1}>{displayName}</Text>
      </View>
    </Marker>
  );
}

export default React.memo(GroupMemberMarker);

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 2,
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  initials: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  name: {
    fontSize: 9,
    fontWeight: '600',
    color: '#111827',
    maxWidth: 60,
    textAlign: 'center',
  },
});
