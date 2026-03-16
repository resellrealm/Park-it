import React, { useCallback, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  interpolate,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../hooks/useTheme';
import {
  Typography,
  Spacing,
  BorderRadius,
  Springs,
} from '../../constants/theme';

interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onCancel?: () => void;
  onSubmit?: () => void;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function SearchBar({
  value,
  onChangeText,
  placeholder = 'Search parking...',
  onCancel,
  onSubmit,
}: SearchBarProps) {
  const colors = useTheme();
  const inputRef = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const cancelProgress = useSharedValue(0);

  const handleFocus = useCallback(() => {
    setFocused(true);
    cancelProgress.value = withSpring(1, Springs.snappy);
  }, [cancelProgress]);

  const handleBlur = useCallback(() => {
    setFocused(false);
    if (!value) {
      cancelProgress.value = withSpring(0, Springs.snappy);
    }
  }, [cancelProgress, value]);

  const handleCancel = useCallback(() => {
    onChangeText('');
    inputRef.current?.blur();
    cancelProgress.value = withSpring(0, Springs.snappy);
    onCancel?.();
  }, [onChangeText, cancelProgress, onCancel]);

  const handleClear = useCallback(() => {
    onChangeText('');
    inputRef.current?.focus();
  }, [onChangeText]);

  const barAnimatedStyle = useAnimatedStyle(() => ({
    marginRight: interpolate(cancelProgress.value, [0, 1], [0, 72]),
  }));

  const cancelAnimatedStyle = useAnimatedStyle(() => ({
    opacity: cancelProgress.value,
    transform: [
      { translateX: interpolate(cancelProgress.value, [0, 1], [72, 0]) },
    ],
  }));

  return (
    <View style={styles.wrapper}>
      <Animated.View
        style={[
          styles.bar,
          {
            backgroundColor: colors.surfaceSecondary,
            borderRadius: BorderRadius.md,
          },
          barAnimatedStyle,
        ]}
      >
        <Ionicons
          name="search"
          size={18}
          color={colors.textTertiary}
          style={styles.searchIcon}
        />

        <TextInput
          ref={inputRef}
          style={[Typography.body, { flex: 1, color: colors.text, paddingVertical: Spacing.sm }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textTertiary}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onSubmitEditing={onSubmit}
          returnKeyType="search"
          autoCorrect={false}
        />

        {value.length > 0 && (
          <Pressable onPress={handleClear} style={styles.clearButton} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
          </Pressable>
        )}
      </Animated.View>

      <AnimatedPressable
        onPress={handleCancel}
        style={[styles.cancelButton, cancelAnimatedStyle]}
      >
        <Text style={[Typography.body, { color: colors.primary }]}>Cancel</Text>
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    height: 40,
  },
  searchIcon: {
    marginRight: Spacing.sm,
  },
  clearButton: {
    marginLeft: Spacing.xs,
    padding: Spacing.xs,
  },
  cancelButton: {
    position: 'absolute',
    right: 0,
  },
});
