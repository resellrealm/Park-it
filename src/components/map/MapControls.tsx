import React from 'react';
import { View, Pressable, StyleSheet, useColorScheme } from 'react-native';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Shadows } from '../../constants/theme';

interface MapControlsProps {
  onCenterUser: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
}

function ControlButton({
  icon,
  onPress,
  color,
  tint,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  color: string;
  tint: 'light' | 'dark';
}) {
  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  return (
    <Pressable onPress={handlePress}>
      <BlurView intensity={80} tint={tint} style={styles.button}>
        <Ionicons name={icon} size={20} color={color} />
      </BlurView>
    </Pressable>
  );
}

export default function MapControls({ onCenterUser, onZoomIn, onZoomOut }: MapControlsProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;
  const tint = isDark ? 'dark' : 'light';

  return (
    <Animated.View entering={FadeInRight.duration(300)} style={styles.container}>
      <ControlButton icon="locate" onPress={onCenterUser} color={colors.text} tint={tint} />
      <ControlButton icon="add" onPress={onZoomIn} color={colors.text} tint={tint} />
      <ControlButton icon="remove" onPress={onZoomOut} color={colors.text} tint={tint} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    right: 16,
    bottom: 160,
    gap: 8,
  },
  button: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...Shadows.sm,
  },
});
