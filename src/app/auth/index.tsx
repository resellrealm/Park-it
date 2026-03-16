import { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  SafeAreaView,
  useColorScheme,
  Dimensions,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withDelay,
  withTiming,
  FadeIn,
  FadeInUp,
  FadeInDown,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius, Springs } from '../../constants/theme';

const { width } = Dimensions.get('window');

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function WelcomeScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;

  const logoScale = useSharedValue(0.3);
  const logoOpacity = useSharedValue(0);

  useEffect(() => {
    logoOpacity.value = withTiming(1, { duration: 600 });
    logoScale.value = withSpring(1, { damping: 12, stiffness: 100 });
  }, [logoScale, logoOpacity]);

  const logoAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }],
    opacity: logoOpacity.value,
  }));

  const handleGetStarted = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/auth/signup');
  };

  const handleLogin = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/auth/login');
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        {/* Logo Section */}
        <Animated.View style={[styles.logoSection, logoAnimatedStyle]}>
          <View style={styles.logoIcon}>
            <Ionicons name="car-sport" size={64} color={colors.primary} />
          </View>
          <Text style={[styles.logoText, { color: colors.primary }]}>Park-It</Text>
          <Animated.Text
            entering={FadeInUp.delay(400).duration(600)}
            style={[styles.tagline, { color: colors.textSecondary }]}
          >
            Find and book parking in seconds
          </Animated.Text>
        </Animated.View>

        {/* Illustration Placeholder */}
        <Animated.View
          entering={FadeIn.delay(600).duration(800)}
          style={[styles.illustrationContainer, { backgroundColor: isDark ? '#1F1F1F' : '#F0F0F0' }]}
        >
          <Ionicons name="location" size={48} color={colors.primary} style={{ marginBottom: 8 }} />
          <View style={styles.illustrationRow}>
            <Ionicons name="car" size={32} color={isDark ? '#737373' : '#9CA3AF'} />
            <View style={[styles.parkingSlot, { borderColor: isDark ? '#737373' : '#9CA3AF' }]}>
              <Text style={{ color: isDark ? '#737373' : '#9CA3AF', fontSize: 12, fontWeight: '600' }}>P</Text>
            </View>
            <Ionicons name="car" size={32} color={isDark ? '#737373' : '#9CA3AF'} />
          </View>
          <View style={styles.illustrationRow}>
            {[1, 2, 3, 4, 5].map((i) => (
              <View
                key={i}
                style={[
                  styles.miniSlot,
                  {
                    backgroundColor: i === 3 ? colors.primary + '30' : isDark ? '#2E2E2E' : '#D4D4D4',
                    borderColor: i === 3 ? colors.primary : 'transparent',
                  },
                ]}
              />
            ))}
          </View>
        </Animated.View>

        {/* Buttons */}
        <Animated.View
          entering={FadeInDown.delay(800).duration(600).springify()}
          style={styles.buttonSection}
        >
          <AnimatedPressable
            onPress={handleGetStarted}
            style={({ pressed }) => [
              styles.primaryButton,
              { backgroundColor: colors.primary, opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
            ]}
          >
            <Text style={styles.primaryButtonText}>Get Started</Text>
            <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
          </AnimatedPressable>

          <AnimatedPressable
            onPress={handleLogin}
            style={({ pressed }) => [
              styles.secondaryButton,
              {
                borderColor: colors.primary,
                opacity: pressed ? 0.8 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}
          >
            <Text style={[styles.secondaryButtonText, { color: colors.primary }]}>
              I have an account
            </Text>
          </AnimatedPressable>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    justifyContent: 'space-between',
    paddingTop: Spacing.xxl,
    paddingBottom: Spacing.xl,
  },
  logoSection: {
    alignItems: 'center',
    paddingTop: Spacing.xl,
  },
  logoIcon: {
    width: 100,
    height: 100,
    borderRadius: 25,
    backgroundColor: Colors.light.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  logoText: {
    fontSize: 48,
    fontWeight: '800',
    letterSpacing: -1,
  },
  tagline: {
    fontSize: Typography.title3.fontSize,
    fontWeight: '500',
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
  illustrationContainer: {
    height: 180,
    borderRadius: BorderRadius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: Spacing.md,
    gap: 16,
  },
  illustrationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  parkingSlot: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniSlot: {
    width: 36,
    height: 24,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  buttonSection: {
    gap: Spacing.md,
  },
  primaryButton: {
    height: 56,
    borderRadius: BorderRadius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },
  secondaryButton: {
    height: 56,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },
});
