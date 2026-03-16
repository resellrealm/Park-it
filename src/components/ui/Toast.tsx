import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeInUp,
  FadeOutUp,
  Layout,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, type ThemeColors } from '../../hooks/useTheme';
import { useHaptics } from '../../hooks/useHaptics';
import {
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '../../constants/theme';

// ── Types ───────────────────────────────────

type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  show: (message: string, type?: ToastType) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  warning: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

// ── Single toast ────────────────────────────

function getToastStyle(type: ToastType, colors: ThemeColors) {
  const map: Record<ToastType, { bg: string; fg: string; icon: keyof typeof Ionicons.glyphMap }> = {
    success: { bg: colors.successLight, fg: colors.success, icon: 'checkmark-circle' },
    error: { bg: colors.errorLight, fg: colors.error, icon: 'alert-circle' },
    warning: { bg: colors.warningLight, fg: colors.warning, icon: 'warning' },
    info: { bg: colors.surfaceSecondary, fg: colors.primary, icon: 'information-circle' },
  };
  return map[type];
}

function ToastItem({ toast }: { toast: ToastMessage }) {
  const colors = useTheme();
  const { bg, fg, icon } = getToastStyle(toast.type, colors);

  return (
    <Animated.View
      entering={FadeInUp.springify().damping(18).stiffness(200)}
      exiting={FadeOutUp.duration(200)}
      layout={Layout.springify()}
      style={[
        styles.toast,
        Shadows.md,
        { backgroundColor: bg, borderRadius: BorderRadius.md },
      ]}
    >
      <Ionicons name={icon} size={20} color={fg} />
      <Text
        style={[
          Typography.subheadline,
          { color: colors.text, marginLeft: Spacing.sm, flex: 1, fontWeight: '500' },
        ]}
        numberOfLines={2}
      >
        {toast.message}
      </Text>
    </Animated.View>
  );
}

// ── Provider ────────────────────────────────

const DURATION = 3000;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const counter = useRef(0);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    (message: string, type: ToastType = 'info') => {
      const id = String(++counter.current);
      setToasts((prev) => [...prev, { id, message, type }]);

      if (type === 'error') haptics.error();
      else if (type === 'warning') haptics.warning();
      else if (type === 'success') haptics.success();
      else haptics.light();

      setTimeout(() => dismiss(id), DURATION);
    },
    [dismiss, haptics],
  );

  const ctx: ToastContextValue = {
    show,
    success: (m) => show(m, 'success'),
    error: (m) => show(m, 'error'),
    warning: (m) => show(m, 'warning'),
    info: (m) => show(m, 'info'),
  };

  return (
    <ToastContext.Provider value={ctx}>
      {children}
      <View style={[styles.container, { top: insets.top + Spacing.sm }]} pointerEvents="box-none">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} />
        ))}
      </View>
    </ToastContext.Provider>
  );
}

// ── Hook ────────────────────────────────────

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    zIndex: 9999,
    gap: Spacing.sm,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
  },
});
