import React, { useCallback, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../hooks/useTheme';
import {
  Typography,
  Spacing,
  BorderRadius,
} from '../../constants/theme';

interface InputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  placeholder?: string;
  secureTextEntry?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: ViewStyle;
}

export function Input({
  label,
  value,
  onChangeText,
  error,
  placeholder,
  secureTextEntry,
  leftIcon,
  rightIcon,
  style,
  ...rest
}: InputProps) {
  const colors = useTheme();
  const [focused, setFocused] = useState(false);
  const borderProgress = useSharedValue(0);
  const inputRef = useRef<TextInput>(null);

  const handleFocus = useCallback(() => {
    setFocused(true);
    borderProgress.value = withTiming(1, { duration: 200 });
  }, [borderProgress]);

  const handleBlur = useCallback(() => {
    setFocused(false);
    borderProgress.value = withTiming(0, { duration: 200 });
  }, [borderProgress]);

  const borderColor = error
    ? colors.error
    : focused
      ? colors.primary
      : colors.border;

  const animatedBorder = useAnimatedStyle(() => ({
    borderWidth: 1 + borderProgress.value * 0.5,
  }));

  return (
    <View style={[styles.wrapper, style]}>
      {label && (
        <Text style={[Typography.subheadline, { color: colors.textSecondary, marginBottom: Spacing.xs, fontWeight: '500' }]}>
          {label}
        </Text>
      )}

      <Animated.View
        style={[
          styles.inputContainer,
          {
            backgroundColor: colors.surface,
            borderColor,
            borderRadius: BorderRadius.md,
          },
          animatedBorder,
        ]}
      >
        {leftIcon && <View style={styles.iconLeft}>{leftIcon}</View>}

        <TextInput
          ref={inputRef}
          style={[
            styles.input,
            Typography.body,
            {
              color: colors.text,
              paddingLeft: leftIcon ? 0 : Spacing.lg,
              paddingRight: rightIcon ? 0 : Spacing.lg,
            },
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textTertiary}
          secureTextEntry={secureTextEntry}
          onFocus={handleFocus}
          onBlur={handleBlur}
          autoCapitalize="none"
          {...rest}
        />

        {rightIcon && <View style={styles.iconRight}>{rightIcon}</View>}
      </Animated.View>

      {error && (
        <Text
          style={[
            Typography.caption1,
            { color: colors.error, marginTop: Spacing.xs },
          ]}
        >
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: Spacing.lg,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
  },
  input: {
    flex: 1,
    paddingVertical: Spacing.md,
  },
  iconLeft: {
    paddingLeft: Spacing.md,
    paddingRight: Spacing.sm,
  },
  iconRight: {
    paddingRight: Spacing.md,
    paddingLeft: Spacing.sm,
  },
});
