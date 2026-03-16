import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  cancelAnimation,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '../../hooks/useTheme';
import { useHaptics } from '../../hooks/useHaptics';
import {
  Typography,
  Spacing,
  BorderRadius,
} from '../../constants/theme';

interface TimerProps {
  /** ISO 8601 end time of the booking */
  endTime: string;
  /** Callback when timer reaches zero */
  onExpire?: () => void;
}

function pad(n: number): string {
  return n.toString().padStart(2, '0');
}

function computeRemaining(endTime: string): number {
  return Math.max(0, new Date(endTime).getTime() - Date.now());
}

function formatTime(ms: number): { hours: string; minutes: string; seconds: string } {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { hours: pad(hours), minutes: pad(minutes), seconds: pad(seconds) };
}

export function Timer({ endTime, onExpire }: TimerProps) {
  const colors = useTheme();
  const haptics = useHaptics();
  const [remaining, setRemaining] = useState(() => computeRemaining(endTime));
  const pulse = useSharedValue(1);
  const hasWarned = useRef(false);
  const hasExpired = useRef(false);

  const isUrgent = remaining > 0 && remaining <= 10 * 60 * 1000; // under 10 minutes

  // Start / stop pulse animation
  useEffect(() => {
    if (isUrgent) {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.06, { duration: 600, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 600, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      );
      if (!hasWarned.current) {
        hasWarned.current = true;
        haptics.warning();
      }
    } else {
      cancelAnimation(pulse);
      pulse.value = 1;
    }
  }, [isUrgent, pulse, haptics]);

  // Tick every second
  useEffect(() => {
    const interval = setInterval(() => {
      const r = computeRemaining(endTime);
      setRemaining(r);
      if (r === 0 && !hasExpired.current) {
        hasExpired.current = true;
        haptics.error();
        onExpire?.();
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [endTime, onExpire, haptics]);

  const { hours, minutes, seconds } = formatTime(remaining);

  const textColor = remaining === 0
    ? colors.occupied
    : isUrgent
      ? colors.accent
      : colors.text;

  const bgColor = remaining === 0
    ? colors.errorLight
    : isUrgent
      ? colors.warningLight
      : colors.surfaceSecondary;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  return (
    <Animated.View
      style={[
        styles.container,
        { backgroundColor: bgColor, borderRadius: BorderRadius.lg },
        animatedStyle,
      ]}
    >
      <Text style={[Typography.caption1, { color: colors.textSecondary, marginBottom: Spacing.xs }]}>
        {remaining === 0 ? 'Expired' : 'Time remaining'}
      </Text>

      <View style={styles.digits}>
        <TimerDigitGroup value={hours} label="hr" color={textColor} />
        <Text style={[styles.separator, { color: textColor }]}>:</Text>
        <TimerDigitGroup value={minutes} label="min" color={textColor} />
        <Text style={[styles.separator, { color: textColor }]}>:</Text>
        <TimerDigitGroup value={seconds} label="sec" color={textColor} />
      </View>
    </Animated.View>
  );
}

function TimerDigitGroup({
  value,
  label,
  color,
}: {
  value: string;
  label: string;
  color: string;
}) {
  const colors = useTheme();
  return (
    <View style={styles.digitGroup}>
      <Text style={[styles.digitText, { color }]}>{value}</Text>
      <Text style={[Typography.caption2, { color: colors.textTertiary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    padding: Spacing.xl,
  },
  digits: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  digitGroup: {
    alignItems: 'center',
  },
  digitText: {
    fontSize: 40,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: 1,
    lineHeight: 48,
  },
  separator: {
    fontSize: 36,
    fontWeight: '700',
    marginHorizontal: Spacing.xs,
    lineHeight: 48,
  },
});
