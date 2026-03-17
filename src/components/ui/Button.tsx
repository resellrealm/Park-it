import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  type ViewStyle,
  type TextStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useTheme } from '../../hooks/useTheme';
import { useHaptics } from '../../hooks/useHaptics';
import {
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
  Springs,
} from '../../constants/theme';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
}

const HEIGHT: Record<ButtonSize, number> = { sm: 36, md: 48, lg: 56 };
const FONT: Record<ButtonSize, TextStyle> = {
  sm: Typography.footnote,
  md: Typography.headline,
  lg: Typography.headline,
};
const ICON_GAP: Record<ButtonSize, number> = {
  sm: Spacing.xs,
  md: Spacing.sm,
  lg: Spacing.sm,
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  style,
}: ButtonProps) {
  const colors = useTheme();
  const haptics = useHaptics();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = useCallback(() => {
    if (disabled || loading) return;
    haptics.light();
    onPress();
  }, [disabled, loading, haptics, onPress]);

  const tap = Gesture.Tap()
    .enabled(!disabled && !loading)
    .onBegin(() => {
      scale.value = withSpring(0.96, Springs.snappy);
    })
    .onFinalize(() => {
      scale.value = withSpring(1, Springs.bouncy);
    })
    .onEnd(() => {
      runOnJS(handlePress)();
    });

  const bgColor = (() => {
    if (disabled) return colors.surfaceSecondary;
    switch (variant) {
      case 'primary':
        return colors.primary;
      case 'secondary':
        return 'transparent';
      case 'ghost':
        return 'transparent';
      case 'danger':
        return colors.error;
    }
  })();

  const textColor = (() => {
    if (disabled) return colors.textTertiary;
    switch (variant) {
      case 'primary':
        return '#FFFFFF';
      case 'secondary':
        return colors.primary;
      case 'ghost':
        return colors.primary;
      case 'danger':
        return '#FFFFFF';
    }
  })();

  const borderColor =
    variant === 'secondary' && !disabled ? colors.primary : 'transparent';

  const indicatorColor = variant === 'primary' || variant === 'danger'
    ? '#FFFFFF'
    : colors.primary;

  return (
    <GestureDetector gesture={tap}>
      <Animated.View
        style={[
          styles.base,
          {
            height: HEIGHT[size],
            backgroundColor: bgColor,
            borderColor,
            borderRadius: BorderRadius.md,
            paddingHorizontal: size === 'sm' ? Spacing.md : Spacing.xl,
          },
          variant !== 'ghost' && Shadows.sm,
          animatedStyle,
          style,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={indicatorColor} size="small" />
        ) : (
          <>
            {icon && (
              <Animated.View style={{ marginRight: ICON_GAP[size] }}>
                {icon}
              </Animated.View>
            )}
            <Text
              style={[
                FONT[size],
                { color: textColor, fontWeight: '600' },
              ]}
              numberOfLines={1}
            >
              {title}
            </Text>
          </>
        )}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
});
