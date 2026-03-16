import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, BorderRadius } from '../../constants/theme';

type BadgeVariant = 'available' | 'limited' | 'full' | 'default';

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  style?: ViewStyle;
}

export function Badge({ label, variant = 'default', style }: BadgeProps) {
  const colors = useTheme();

  const variantStyles: Record<BadgeVariant, { bg: string; text: string }> = {
    available: { bg: colors.successLight, text: colors.available },
    limited: { bg: colors.warningLight, text: colors.limited },
    full: { bg: colors.errorLight, text: colors.occupied },
    default: { bg: colors.surfaceSecondary, text: colors.textSecondary },
  };

  const { bg, text } = variantStyles[variant];

  return (
    <View style={[styles.badge, { backgroundColor: bg, borderRadius: BorderRadius.full }, style]}>
      <Text style={[Typography.caption1, { color: text, fontWeight: '600' }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xxs,
  },
});
