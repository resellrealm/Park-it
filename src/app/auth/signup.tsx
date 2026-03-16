import { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
  useColorScheme,
} from 'react-native';
import Animated, {
  FadeInDown,
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { Colors, Typography, Spacing, BorderRadius } from '../../constants/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function SignUpScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;

  const [step, setStep] = useState<'account' | 'vehicle'>('account');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Vehicle fields
  const [plate, setPlate] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');

  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const stepProgress = useSharedValue(0);

  const progressStyle = useAnimatedStyle(() => ({
    width: `${stepProgress.value}%` as any,
  }));

  const handleSignUp = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      setError('Please fill in all fields');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    setError(null);
    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const { error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: name.trim(),
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setStep('vehicle');
        stepProgress.value = withSpring(100, { damping: 15, stiffness: 100 });
      }
    } catch (e: any) {
      setError(e.message ?? 'An unexpected error occurred');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddVehicle = async () => {
    if (!plate.trim()) {
      setError('Please enter at least a license plate');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    setError(null);
    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.user) {
        const { error: vehicleError } = await supabase.from('vehicles').insert({
          user_id: session.user.id,
          plate_number: plate.trim().toUpperCase(),
          make: make.trim(),
          model: model.trim(),
          color: vehicleColor.trim(),
        });

        if (vehicleError) {
          setError(vehicleError.message);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          return;
        }
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/(tabs)');
    } catch (e: any) {
      setError(e.message ?? 'An unexpected error occurred');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  const handleSkipVehicle = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.replace('/(tabs)');
  };

  const renderAccountStep = () => (
    <Animated.View entering={FadeInDown.duration(500)} style={styles.form}>
      {error && (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={18} color={colors.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <View>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Full Name</Text>
        <View
          style={[
            styles.inputContainer,
            {
              backgroundColor: isDark ? '#1F1F1F' : '#F5F5F5',
              borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
            },
          ]}
        >
          <Ionicons name="person-outline" size={20} color={colors.textSecondary} />
          <TextInput
            style={[styles.input, { color: colors.text }]}
            value={name}
            onChangeText={setName}
            placeholder="John Doe"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="words"
            returnKeyType="next"
            onSubmitEditing={() => emailRef.current?.focus()}
          />
        </View>
      </View>

      <View>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Email</Text>
        <View
          style={[
            styles.inputContainer,
            {
              backgroundColor: isDark ? '#1F1F1F' : '#F5F5F5',
              borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
            },
          ]}
        >
          <Ionicons name="mail-outline" size={20} color={colors.textSecondary} />
          <TextInput
            ref={emailRef}
            style={[styles.input, { color: colors.text }]}
            value={email}
            onChangeText={setEmail}
            placeholder="your@email.com"
            placeholderTextColor={colors.textSecondary}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
        </View>
      </View>

      <View>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Password</Text>
        <View
          style={[
            styles.inputContainer,
            {
              backgroundColor: isDark ? '#1F1F1F' : '#F5F5F5',
              borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
            },
          ]}
        >
          <Ionicons name="lock-closed-outline" size={20} color={colors.textSecondary} />
          <TextInput
            ref={passwordRef}
            style={[styles.input, { color: colors.text }]}
            value={password}
            onChangeText={setPassword}
            placeholder="Min 6 characters"
            placeholderTextColor={colors.textSecondary}
            secureTextEntry={!showPassword}
            returnKeyType="done"
            onSubmitEditing={handleSignUp}
          />
          <Pressable onPress={() => setShowPassword(!showPassword)}>
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={colors.textSecondary}
            />
          </Pressable>
        </View>
      </View>

      <AnimatedPressable
        onPress={handleSignUp}
        disabled={loading}
        style={({ pressed }) => [
          styles.primaryButton,
          {
            backgroundColor: colors.primary,
            opacity: loading ? 0.7 : pressed ? 0.9 : 1,
            transform: [{ scale: pressed ? 0.97 : 1 }],
          },
        ]}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" size="small" />
        ) : (
          <Text style={styles.primaryButtonText}>Create Account</Text>
        )}
      </AnimatedPressable>

      <View style={styles.loginRow}>
        <Text style={[styles.loginText, { color: colors.textSecondary }]}>
          Already have an account?{' '}
        </Text>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.replace('/auth/login');
          }}
        >
          <Text style={[styles.loginLink, { color: colors.primary }]}>Sign In</Text>
        </Pressable>
      </View>
    </Animated.View>
  );

  const renderVehicleStep = () => (
    <Animated.View entering={FadeInDown.duration(500)} style={styles.form}>
      <View style={styles.vehicleHeader}>
        <View style={styles.vehicleIconCircle}>
          <Ionicons name="car-sport" size={32} color={colors.primary} />
        </View>
        <Text style={[styles.vehicleTitle, { color: colors.text }]}>Add Your Vehicle</Text>
        <Text style={[styles.vehicleSubtitle, { color: colors.textSecondary }]}>
          This helps with bookings and spot verification
        </Text>
      </View>

      {error && (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={18} color={colors.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <View>
        <Text style={[styles.label, { color: colors.textSecondary }]}>License Plate *</Text>
        <View
          style={[
            styles.inputContainer,
            {
              backgroundColor: isDark ? '#1F1F1F' : '#F5F5F5',
              borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
            },
          ]}
        >
          <Ionicons name="card-outline" size={20} color={colors.textSecondary} />
          <TextInput
            style={[styles.input, { color: colors.text }]}
            value={plate}
            onChangeText={setPlate}
            placeholder="ABC 1234"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="characters"
          />
        </View>
      </View>

      <View style={styles.row}>
        <View style={styles.halfField}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Make</Text>
          <View
            style={[
              styles.inputContainer,
              {
                backgroundColor: isDark ? '#1F1F1F' : '#F5F5F5',
                borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
              },
            ]}
          >
            <TextInput
              style={[styles.input, { color: colors.text }]}
              value={make}
              onChangeText={setMake}
              placeholder="Toyota"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="words"
            />
          </View>
        </View>
        <View style={styles.halfField}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Model</Text>
          <View
            style={[
              styles.inputContainer,
              {
                backgroundColor: isDark ? '#1F1F1F' : '#F5F5F5',
                borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
              },
            ]}
          >
            <TextInput
              style={[styles.input, { color: colors.text }]}
              value={model}
              onChangeText={setModel}
              placeholder="Camry"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="words"
            />
          </View>
        </View>
      </View>

      <View>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Color</Text>
        <View
          style={[
            styles.inputContainer,
            {
              backgroundColor: isDark ? '#1F1F1F' : '#F5F5F5',
              borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
            },
          ]}
        >
          <Ionicons name="color-palette-outline" size={20} color={colors.textSecondary} />
          <TextInput
            style={[styles.input, { color: colors.text }]}
            value={vehicleColor}
            onChangeText={setVehicleColor}
            placeholder="Silver"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="words"
          />
        </View>
      </View>

      <AnimatedPressable
        onPress={handleAddVehicle}
        disabled={loading}
        style={({ pressed }) => [
          styles.primaryButton,
          {
            backgroundColor: colors.primary,
            opacity: loading ? 0.7 : pressed ? 0.9 : 1,
            transform: [{ scale: pressed ? 0.97 : 1 }],
          },
        ]}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" size="small" />
        ) : (
          <Text style={styles.primaryButtonText}>Save Vehicle</Text>
        )}
      </AnimatedPressable>

      <Pressable onPress={handleSkipVehicle} style={styles.skipButton}>
        <Text style={[styles.skipText, { color: colors.textSecondary }]}>Skip for now</Text>
      </Pressable>
    </Animated.View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <Animated.View entering={FadeInUp.duration(500)} style={styles.header}>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                if (step === 'vehicle') {
                  handleSkipVehicle();
                } else {
                  router.back();
                }
              }}
              style={styles.backButton}
            >
              <Ionicons name="chevron-back" size={28} color={colors.text} />
            </Pressable>

            {/* Progress bar */}
            <View style={[styles.progressBar, { backgroundColor: isDark ? '#2E2E2E' : '#E5E5E5' }]}>
              <Animated.View style={[styles.progressFill, { backgroundColor: colors.primary }, progressStyle]} />
            </View>

            <Text style={[styles.title, { color: colors.text }]}>
              {step === 'account' ? 'Create Account' : 'Almost Done!'}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {step === 'account'
                ? 'Join Park-It and never circle the block again'
                : 'Add your vehicle details'}
            </Text>
          </Animated.View>

          {step === 'account' ? renderAccountStep() : renderVehicleStep()}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxl,
  },
  header: {
    paddingTop: Spacing.md,
    marginBottom: Spacing.xl,
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -Spacing.sm,
    marginBottom: Spacing.md,
  },
  progressBar: {
    height: 4,
    borderRadius: 2,
    marginBottom: Spacing.lg,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: Typography.body.fontSize,
    marginTop: Spacing.xs,
  },
  form: {
    gap: Spacing.lg,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.light.error + '15',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  errorText: {
    color: Colors.light.error,
    fontSize: Typography.footnote.fontSize,
    fontWeight: '500',
    flex: 1,
  },
  label: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '600',
    marginBottom: Spacing.xs,
    marginLeft: Spacing.xs,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: Typography.body.fontSize,
    height: '100%',
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  halfField: {
    flex: 1,
  },
  primaryButton: {
    height: 56,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  loginText: {
    fontSize: Typography.footnote.fontSize,
  },
  loginLink: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '700',
  },
  vehicleHeader: {
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  vehicleIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.light.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  vehicleTitle: {
    fontSize: Typography.title1.fontSize,
    fontWeight: '700',
  },
  vehicleSubtitle: {
    fontSize: Typography.footnote.fontSize,
    marginTop: Spacing.xs,
  },
  skipButton: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  skipText: {
    fontSize: Typography.body.fontSize,
    fontWeight: '600',
  },
});
