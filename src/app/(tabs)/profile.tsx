import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  SafeAreaView,
  ScrollView,
  Switch,
  Alert,
  useColorScheme,
  RefreshControl,
  TextInput,
  Modal,
  ActivityIndicator,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useStore } from '../../lib/store';
import { Colors, Typography, Spacing, BorderRadius, Glass, Springs, TabColors, Shadows } from '../../constants/theme';
import { GlassCard } from '../../components/ui/GlassCard';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Vehicle = {
  id: string;
  plate_number: string;
  make: string;
  model: string;
  color: string;
};

const COLOR_MAP: Record<string, string> = {
  black: '#111827',
  white: '#F9FAFB',
  silver: '#9CA3AF',
  gray: '#6B7280',
  grey: '#6B7280',
  red: '#DC2626',
  blue: '#2563EB',
  green: '#059669',
  yellow: '#EAB308',
  orange: '#EA580C',
  brown: '#92400E',
  gold: '#D97706',
  beige: '#D2B48C',
  navy: '#1E3A5F',
  maroon: '#7F1D1D',
  purple: '#7C3AED',
  pink: '#EC4899',
  teal: '#0D9488',
  tan: '#D2B48C',
};

function getColorHex(colorName: string): string | null {
  if (!colorName) return null;
  const lower = colorName.toLowerCase().trim();
  return COLOR_MAP[lower] || null;
}

export default function ProfileScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;
  const glass = isDark ? Glass.dark : Glass.light;

  const session = useStore((s) => s.session);
  const user = useStore((s) => s.user);
  const favorites = useStore((s) => s.favorites);
  const parkingHistory = useStore((s) => s.parkingHistory);
  const setSession = useStore((s) => s.setSession);
  const setUser = useStore((s) => s.setUser);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [newPlate, setNewPlate] = useState('');
  const [newMake, setNewMake] = useState('');
  const [newModel, setNewModel] = useState('');
  const [newColor, setNewColor] = useState('');
  const [addingVehicle, setAddingVehicle] = useState(false);

  const themePreference = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);

  const [notifications, setNotifications] = useState(true);
  const [locationTracking, setLocationTracking] = useState(true);
  const darkModeOverride = themePreference === 'dark';

  const userName = (user as any)?.user_metadata?.full_name ?? 'User';
  const userEmail = user?.email ?? '';
  const initials = userName
    .split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
    : '';

  const fetchVehicles = useCallback(async () => {
    if (!session?.user?.id) return;

    try {
      const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false });

      if (!error && data) {
        setVehicles(data);
      }
    } catch (e) {
      // Handle error
    } finally {
      setRefreshing(false);
    }
  }, [session?.user?.id]);

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

  const onRefresh = () => {
    setRefreshing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    fetchVehicles();
  };

  const handleAddVehicle = async () => {
    if (!newPlate.trim()) {
      Alert.alert('Error', 'Please enter a license plate');
      return;
    }

    setAddingVehicle(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const { error } = await supabase.from('vehicles').insert({
        user_id: session?.user?.id,
        plate_number: newPlate.trim().toUpperCase(),
        make: newMake.trim(),
        model: newModel.trim(),
        color: newColor.trim(),
      });

      if (error) {
        Alert.alert('Error', error.message);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setShowAddVehicle(false);
        setNewPlate('');
        setNewMake('');
        setNewModel('');
        setNewColor('');
        fetchVehicles();
      }
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setAddingVehicle(false);
    }
  };

  const handleDeleteVehicle = (vehicle: Vehicle) => {
    Alert.alert(
      'Remove Vehicle',
      `Remove ${vehicle.make} ${vehicle.model} (${vehicle.plate_number})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            await supabase.from('vehicles').delete().eq('id', vehicle.id);
            fetchVehicles();
          },
        },
      ],
    );
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          await supabase.auth.signOut();
          setSession(null);
          setUser(null);
          router.replace('/auth');
        },
      },
    ]);
  };

  const signOutScale = useSharedValue(1);
  const signOutAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: signOutScale.value }],
  }));

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={TabColors.profile} />
        }
      >
        {/* Header */}
        <Animated.View entering={FadeInUp.duration(400)} style={styles.header}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Profile</Text>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
            hitSlop={8}
            style={[styles.gearButton, { backgroundColor: glass.background, borderColor: glass.border }]}
          >
            <Ionicons name="settings-outline" size={20} color={colors.textSecondary} />
          </Pressable>
        </Animated.View>

        {/* Avatar + User Info */}
        <Animated.View entering={FadeInDown.delay(80).duration(400)} style={styles.profileSection}>
          <View style={styles.avatarRing}>
            <LinearGradient
              colors={['#111827', '#374151', '#111827']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.avatarGradientRing}
            >
              <View style={[styles.avatarInner, { backgroundColor: colors.background }]}>
                <View style={[styles.avatar, { backgroundColor: TabColors.profile }]}>
                  <Text style={styles.avatarText}>{initials}</Text>
                </View>
              </View>
            </LinearGradient>
          </View>

          <Text style={[styles.userName, { color: colors.text }]}>{userName}</Text>
          {userEmail ? (
            <Text style={[styles.userEmail, { color: colors.textSecondary }]}>{userEmail}</Text>
          ) : null}
          {memberSince ? (
            <View style={[styles.memberBadge, { backgroundColor: TabColors.park + '15' }]}>
              <Ionicons name="calendar-outline" size={12} color={TabColors.park} />
              <Text style={[styles.memberBadgeText, { color: TabColors.park }]}>
                Member since {memberSince}
              </Text>
            </View>
          ) : null}

          {/* Stats row */}
          <View style={[styles.statsRow, { backgroundColor: glass.background, borderColor: glass.border }]}>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.text }]}>
                {parkingHistory?.length ?? 0}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total Parks</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: glass.border }]} />
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.text }]}>{vehicles.length}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Vehicles</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: glass.border }]} />
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.text }]}>
                {favorites?.length ?? 0}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Favorites</Text>
            </View>
          </View>
        </Animated.View>

        {/* My Vehicles */}
        <GlassCard delay={160} style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionLeft}>
              <Ionicons name="car-sport" size={18} color={TabColors.park} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>My Vehicles</Text>
            </View>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setShowAddVehicle(true);
              }}
              style={[styles.addButton, { backgroundColor: TabColors.park + '15' }]}
            >
              <Ionicons name="add" size={16} color={TabColors.park} />
              <Text style={[styles.addButtonText, { color: TabColors.park }]}>Add</Text>
            </Pressable>
          </View>

          {vehicles.length === 0 ? (
            <View style={[styles.emptyVehicles, { borderColor: glass.border }]}>
              <Ionicons name="car-outline" size={28} color={colors.textTertiary} />
              <Text style={[styles.emptyVehiclesText, { color: colors.textSecondary }]}>
                No vehicles added yet
              </Text>
            </View>
          ) : (
            vehicles.map((vehicle, idx) => {
              const colorHex = getColorHex(vehicle.color);
              return (
                <Pressable
                  key={vehicle.id}
                  onLongPress={() => handleDeleteVehicle(vehicle)}
                  style={[
                    styles.vehicleRow,
                    idx < vehicles.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: glass.border,
                    },
                  ]}
                >
                  <View style={[styles.vehicleIcon, { backgroundColor: TabColors.park + '12' }]}>
                    <Ionicons name="car-sport" size={20} color={TabColors.park} />
                  </View>
                  <View style={styles.vehicleInfo}>
                    <View style={styles.vehicleNameRow}>
                      <Text style={[styles.vehicleName, { color: colors.text }]}>
                        {vehicle.make} {vehicle.model}
                      </Text>
                      {colorHex && (
                        <View
                          style={[
                            styles.colorSwatch,
                            {
                              backgroundColor: colorHex,
                              borderColor: colorHex === '#F9FAFB' || colorHex === '#D2B48C'
                                ? colors.border
                                : colorHex,
                            },
                          ]}
                        />
                      )}
                    </View>
                    <Text style={[styles.vehiclePlate, { color: colors.textSecondary }]}>
                      {vehicle.plate_number}
                      {vehicle.color ? ` \u00B7 ${vehicle.color}` : ''}
                    </Text>
                  </View>
                  <Pressable onPress={() => handleDeleteVehicle(vehicle)} hitSlop={8}>
                    <Ionicons name="trash-outline" size={16} color={colors.error} />
                  </Pressable>
                </Pressable>
              );
            })
          )}
        </GlassCard>

        {/* Settings */}
        <GlassCard delay={240} style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionLeft}>
              <Ionicons name="cog-outline" size={18} color={TabColors.history} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Settings</Text>
            </View>
          </View>

          <SettingToggle
            icon="moon-outline"
            label="Dark Mode"
            value={darkModeOverride}
            onValueChange={(v) => {
              Haptics.selectionAsync();
              setTheme(v ? 'dark' : 'system');
            }}
            colors={colors}
            isDark={isDark}
            accentColor={TabColors.profile}
            glass={glass}
          />
          <SettingToggle
            icon="notifications-outline"
            label="Notifications"
            value={notifications}
            onValueChange={(v) => {
              Haptics.selectionAsync();
              setNotifications(v);
            }}
            colors={colors}
            isDark={isDark}
            accentColor={TabColors.park}
            glass={glass}
            showDivider
          />
          <SettingToggle
            icon="location-outline"
            label="Location Services"
            value={locationTracking}
            onValueChange={(v) => {
              Haptics.selectionAsync();
              setLocationTracking(v);
            }}
            colors={colors}
            isDark={isDark}
            accentColor={TabColors.park}
            glass={glass}
            showDivider
          />
        </GlassCard>

        {/* Support */}
        <GlassCard delay={320} style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionLeft}>
              <Ionicons name="help-buoy-outline" size={18} color={TabColors.profile} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Support</Text>
            </View>
          </View>

          <SupportRow icon="help-circle-outline" label="Help Center" colors={colors} glass={glass} />
          <SupportRow icon="document-text-outline" label="Terms of Service" colors={colors} glass={glass} showDivider />
          <SupportRow icon="shield-checkmark-outline" label="Privacy Policy" colors={colors} glass={glass} showDivider />
        </GlassCard>

        {/* Sign Out */}
        <Animated.View entering={FadeInDown.delay(400).duration(400)}>
          <Pressable
            onPressIn={() => {
              signOutScale.value = withSpring(0.97, Springs.button);
            }}
            onPressOut={() => {
              signOutScale.value = withSpring(1, Springs.button);
            }}
            onPress={handleSignOut}
          >
            <Animated.View
              style={[
                styles.signOutCard,
                {
                  backgroundColor: isDark ? 'rgba(220, 38, 38, 0.12)' : 'rgba(220, 38, 38, 0.06)',
                  borderColor: isDark ? 'rgba(220, 38, 38, 0.25)' : 'rgba(220, 38, 38, 0.15)',
                },
                signOutAnimStyle,
              ]}
            >
              <Ionicons name="log-out-outline" size={20} color={colors.error} />
              <Text style={[styles.signOutText, { color: colors.error }]}>Sign Out</Text>
            </Animated.View>
          </Pressable>
        </Animated.View>

        <Text style={[styles.version, { color: colors.textTertiary }]}>
          Park-It v1.0.0
        </Text>
      </ScrollView>

      {/* Add Vehicle Modal */}
      <Modal visible={showAddVehicle} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={styles.modalHeader}>
            <Pressable
              onPress={() => setShowAddVehicle(false)}
              style={styles.modalClose}
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Add Vehicle</Text>
            <View style={{ width: 44 }} />
          </View>

          <View style={styles.modalContent}>
            <View>
              <Text style={[styles.label, { color: colors.textSecondary }]}>License Plate *</Text>
              <View
                style={[
                  styles.inputContainer,
                  {
                    backgroundColor: glass.background,
                    borderColor: glass.border,
                  },
                ]}
              >
                <TextInput
                  style={[styles.input, { color: colors.text }]}
                  value={newPlate}
                  onChangeText={setNewPlate}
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
                      backgroundColor: glass.background,
                      borderColor: glass.border,
                    },
                  ]}
                >
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    value={newMake}
                    onChangeText={setNewMake}
                    placeholder="Toyota"
                    placeholderTextColor={colors.textSecondary}
                  />
                </View>
              </View>
              <View style={styles.halfField}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Model</Text>
                <View
                  style={[
                    styles.inputContainer,
                    {
                      backgroundColor: glass.background,
                      borderColor: glass.border,
                    },
                  ]}
                >
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    value={newModel}
                    onChangeText={setNewModel}
                    placeholder="Camry"
                    placeholderTextColor={colors.textSecondary}
                  />
                </View>
              </View>
            </View>

            <View>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Color</Text>
              <View style={styles.colorInputRow}>
                <View
                  style={[
                    styles.inputContainer,
                    styles.colorInput,
                    {
                      backgroundColor: glass.background,
                      borderColor: glass.border,
                    },
                  ]}
                >
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    value={newColor}
                    onChangeText={setNewColor}
                    placeholder="Silver"
                    placeholderTextColor={colors.textSecondary}
                  />
                </View>
                {getColorHex(newColor) && (
                  <View
                    style={[
                      styles.colorPreview,
                      {
                        backgroundColor: getColorHex(newColor)!,
                        borderColor: colors.border,
                      },
                    ]}
                  />
                )}
              </View>
            </View>

            <Pressable
              onPress={handleAddVehicle}
              disabled={addingVehicle}
              style={[
                styles.saveButton,
                {
                  backgroundColor: TabColors.park,
                  opacity: addingVehicle ? 0.7 : 1,
                },
              ]}
            >
              {addingVehicle ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.saveButtonText}>Save Vehicle</Text>
              )}
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function SettingToggle({
  icon,
  label,
  value,
  onValueChange,
  colors,
  isDark,
  accentColor,
  glass,
  showDivider,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  colors: any;
  isDark: boolean;
  accentColor: string;
  glass: any;
  showDivider?: boolean;
}) {
  return (
    <>
      {showDivider && (
        <View style={[styles.settingDivider, { backgroundColor: glass.border }]} />
      )}
      <View style={styles.settingRow}>
        <View style={styles.settingLeft}>
          <View style={[styles.iconCircle, { backgroundColor: accentColor + '15' }]}>
            <Ionicons name={icon} size={20} color={accentColor} />
          </View>
          <Text style={[styles.settingLabel, { color: colors.text }]}>{label}</Text>
        </View>
        <Switch
          value={value}
          onValueChange={onValueChange}
          trackColor={{ false: isDark ? '#2E2E2E' : '#E5E5E5', true: accentColor + '50' }}
          thumbColor={value ? accentColor : isDark ? '#525252' : '#D4D4D4'}
        />
      </View>
    </>
  );
}

function SupportRow({
  icon,
  label,
  colors,
  glass,
  showDivider,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  colors: any;
  glass: any;
  showDivider?: boolean;
}) {
  return (
    <>
      {showDivider && (
        <View style={[styles.settingDivider, { backgroundColor: glass.border }]} />
      )}
      <Pressable
        style={styles.supportRow}
        onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
      >
        <View style={styles.settingLeft}>
          <View style={[styles.iconCircle, { backgroundColor: TabColors.profile + '15' }]}>
            <Ionicons name={icon} size={20} color={TabColors.profile} />
          </View>
          <Text style={[styles.settingLabel, { color: colors.text }]}>{label}</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  gearButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },

  profileSection: {
    alignItems: 'center',
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  avatarRing: {
    marginBottom: Spacing.md,
  },
  avatarGradientRing: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInner: {
    width: 106,
    height: 106,
    borderRadius: 53,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 36,
    fontWeight: '800',
  },
  userName: {
    fontSize: Typography.title2.fontSize,
    fontWeight: '700',
    marginBottom: 2,
  },
  userEmail: {
    fontSize: Typography.caption1.fontSize,
    fontWeight: '500',
    marginBottom: 6,
  },
  memberBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
    marginBottom: Spacing.lg,
  },
  memberBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },

  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    width: '100%',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 28,
  },

  sectionCard: {
    marginTop: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: Typography.headline.fontSize,
    fontWeight: '700',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  addButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },

  emptyVehicles: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.lg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    gap: 6,
  },
  emptyVehiclesText: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '500',
  },
  vehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  vehicleIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  vehicleInfo: {
    flex: 1,
  },
  vehicleNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  vehicleName: {
    fontSize: 15,
    fontWeight: '600',
  },
  vehiclePlate: {
    fontSize: 12,
    marginTop: 1,
  },
  colorSwatch: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
  },

  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    minHeight: 44,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: '500',
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 56,
  },

  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    minHeight: 44,
  },

  signOutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    marginTop: 12,
  },
  signOutText: {
    fontSize: 16,
    fontWeight: '700',
  },
  version: {
    textAlign: 'center',
    fontSize: 11,
    marginTop: Spacing.md,
  },

  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  modalClose: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },
  modalContent: {
    paddingHorizontal: Spacing.xl,
    gap: Spacing.lg,
    paddingTop: Spacing.md,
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
  colorInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  colorInput: {
    flex: 1,
  },
  colorPreview: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
  },
  saveButton: {
    height: 56,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },
});
