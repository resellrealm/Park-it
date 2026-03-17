import React from 'react';
import { StyleSheet, Pressable, View, useColorScheme, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  FadeInDown,
  runOnJS,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Glass, BorderRadius, Springs } from '../../constants/theme';
import { useHaptics } from '../../hooks/useHaptics';

interface GlassCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
  /** Stagger delay in ms for FadeInDown animation */
  delay?: number;
  /** Skip entry animation */
  noAnimation?: boolean;
  /** Blur intensity (default 40) */
  intensity?: number;
}

export function GlassCard({
  children,
  style,
  onPress,
  delay = 0,
  noAnimation,
  intensity = 40,
}: GlassCardProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const glass = isDark ? Glass.dark : Glass.light;
  const haptics = useHaptics();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const tap = Gesture.Tap()
    .enabled(!!onPress)
    .onBegin(() => {
      scale.value = withSpring(0.98, Springs.button);
    })
    .onFinalize(() => {
      scale.value = withSpring(1, Springs.button);
    })
    .onEnd(() => {
      if (onPress) {
        runOnJS(haptics.light)();
        runOnJS(onPress)();
      }
    });

  const entering = noAnimation
    ? undefined
    : FadeInDown.delay(delay).duration(400).springify();

  return (
    <GestureDetector gesture={tap}>
      <Animated.View
        entering={entering}
        style={[
          styles.card,
          { borderColor: glass.border },
          animatedStyle,
          style,
        ]}
      >
        <BlurView
          intensity={intensity}
          tint={isDark ? 'dark' : 'light'}
          style={styles.blur}
        >
          <View style={[styles.fallback, { backgroundColor: glass.background }]}>
            {children}
          </View>
        </BlurView>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  blur: {
    overflow: 'hidden',
  },
  fallback: {
    padding: 14,
  },
});
