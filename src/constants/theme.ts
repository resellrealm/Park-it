import { Dimensions } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Park-It — Premium minimalist parking app palette
// Inspired by Apple.com, Uber — black & off-white
export const Colors = {
  light: {
    primary: '#111827',        // Near-black
    primaryLight: '#374151',
    primaryDark: '#030712',
    secondary: '#059669',      // Muted green for available
    secondaryLight: '#6EE7B7',
    accent: '#EA580C',         // Muted orange for urgency/timers
    accentLight: '#FB923C',
    background: '#FAFAFA',
    surface: '#FFFFFF',
    surfaceSecondary: '#F3F4F6',
    text: '#0A0A0A',
    textSecondary: '#6B7280',
    textTertiary: '#9CA3AF',
    border: '#E5E7EB',
    borderLight: '#F3F4F6',
    error: '#DC2626',
    errorLight: '#FEF2F2',
    warning: '#D97706',
    warningLight: '#FFFBEB',
    success: '#059669',
    successLight: '#ECFDF5',
    available: '#059669',      // Parking-specific
    occupied: '#DC2626',
    limited: '#D97706',
    overlay: 'rgba(0, 0, 0, 0.4)',
    card: '#FFFFFF',
    skeleton: '#E5E7EB',
    mapPin: '#111827',
    mapPinAvailable: '#059669',
    mapPinFull: '#DC2626',
  },
  dark: {
    primary: '#F9FAFB',
    primaryLight: '#E5E7EB',
    primaryDark: '#FFFFFF',
    secondary: '#6EE7B7',
    secondaryLight: '#059669',
    accent: '#FB923C',
    accentLight: '#EA580C',
    background: '#0A0A0A',
    surface: '#171717',
    surfaceSecondary: '#262626',
    text: '#F9FAFB',
    textSecondary: '#9CA3AF',
    textTertiary: '#4B5563',
    border: '#374151',
    borderLight: '#262626',
    error: '#F87171',
    errorLight: '#1C1111',
    warning: '#FBBF24',
    warningLight: '#1C1A0E',
    success: '#6EE7B7',
    successLight: '#0F1F17',
    available: '#6EE7B7',
    occupied: '#F87171',
    limited: '#FBBF24',
    overlay: 'rgba(0, 0, 0, 0.6)',
    card: '#171717',
    skeleton: '#262626',
    mapPin: '#F9FAFB',
    mapPinAvailable: '#6EE7B7',
    mapPinFull: '#F87171',
  },
} as const;

export const Typography = {
  largeTitle: {
    fontSize: 34,
    fontWeight: '700' as const,
    letterSpacing: 0.37,
    lineHeight: 41,
  },
  title1: {
    fontSize: 28,
    fontWeight: '700' as const,
    letterSpacing: 0.36,
    lineHeight: 34,
  },
  title2: {
    fontSize: 22,
    fontWeight: '700' as const,
    letterSpacing: 0.35,
    lineHeight: 28,
  },
  title3: {
    fontSize: 20,
    fontWeight: '600' as const,
    letterSpacing: 0.38,
    lineHeight: 25,
  },
  headline: {
    fontSize: 17,
    fontWeight: '600' as const,
    letterSpacing: -0.41,
    lineHeight: 22,
  },
  body: {
    fontSize: 17,
    fontWeight: '400' as const,
    letterSpacing: -0.41,
    lineHeight: 22,
  },
  callout: {
    fontSize: 16,
    fontWeight: '400' as const,
    letterSpacing: -0.32,
    lineHeight: 21,
  },
  subheadline: {
    fontSize: 15,
    fontWeight: '400' as const,
    letterSpacing: -0.24,
    lineHeight: 20,
  },
  footnote: {
    fontSize: 13,
    fontWeight: '400' as const,
    letterSpacing: -0.08,
    lineHeight: 18,
  },
  caption1: {
    fontSize: 12,
    fontWeight: '400' as const,
    letterSpacing: 0,
    lineHeight: 16,
  },
  caption2: {
    fontSize: 11,
    fontWeight: '400' as const,
    letterSpacing: 0.07,
    lineHeight: 13,
  },
} as const;

export const Spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  massive: 48,
} as const;

export const BorderRadius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 9999,
} as const;

export const Shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
  xl: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 10,
  },
} as const;

export const Springs = {
  gentle: { damping: 20, stiffness: 150, mass: 1 },
  bouncy: { damping: 12, stiffness: 200, mass: 0.8 },
  snappy: { damping: 15, stiffness: 300, mass: 0.8 },
  quick: { damping: 20, stiffness: 400, mass: 0.8 },
} as const;

export const Layout = {
  screenWidth: SCREEN_WIDTH,
  screenHeight: SCREEN_HEIGHT,
  isSmallDevice: SCREEN_WIDTH < 375,
  contentPadding: 20,
  tabBarHeight: 85,
  mapBottomSheetSnap: ['15%', '50%', '90%'],
} as const;
