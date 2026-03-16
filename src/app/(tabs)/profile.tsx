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
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useStore } from '../../lib/store';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '../../constants/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Vehicle = {
  id: string;
  plate_number: string;
  make: string;
  model: string;
  color: string;
};

export default function ProfileScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;

  const session = useStore((s) => s.session);
  const user = useStore((s) => s.user);
  const favorites = useStore((s) => s.favorites);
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

  // Settings
  const [notifications, setNotifications] = useState(true);
  const [locationTracking, setLocationTracking] = useState(true);
  const [darkModeOverride, setDarkModeOverride] = useState(false);

  const userName = (user as any)?.user_metadata?.full_name ?? 'User';
  const userEmail = user?.email ?? '';
  const initials = userName
    .split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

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
      ]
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

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        {/* Header */}
        <Animated.View entering={FadeInUp.duration(400)} style={styles.header}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Profile</Text>
        </Animated.View>

        {/* Avatar / User Info */}
        <Animated.View entering={FadeInDown.delay(100).duration(400)} style={styles.profileSection}>
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <Text style={[styles.userName, { color: colors.text }]}>{userName}</Text>
          <Text style={[styles.userEmail, { color: colors.textSecondary }]}>{userEmail}</Text>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.text }]}>{vehicles.length}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Vehicles</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: isDark ? '#2E2E2E' : '#E5E5E5' }]} />
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.text }]}>
                {favorites?.length ?? 0}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Favorites</Text>
            </View>
          </View>
        </Animated.View>

        {/* My Vehicles */}
        <Animated.View entering={FadeInDown.delay(200).duration(400)}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>My Vehicles</Text>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setShowAddVehicle(true);
              }}
              style={[styles.addButton, { backgroundColor: colors.primary + '15' }]}
            >
              <Ionicons name="add" size={18} color={colors.primary} />
              <Text style={[styles.addButtonText, { color: colors.primary }]}>Add</Text>
            </Pressable>
          </View>

          {vehicles.length === 0 ? (
            <View
              style={[
                styles.emptyVehicles,
                {
                  backgroundColor: isDark ? '#1F1F1F' : '#F5F5F5',
                  borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
                },
              ]}
            >
              <Ionicons name="car-outline" size={32} color={colors.textSecondary} />
              <Text style={[styles.emptyVehiclesText, { color: colors.textSecondary }]}>
                No vehicles added yet
              </Text>
            </View>
          ) : (
            vehicles.map((vehicle) => (
              <Pressable
                key={vehicle.id}
                onLongPress={() => handleDeleteVehicle(vehicle)}
                style={[
                  styles.vehicleCard,
                  {
                    backgroundColor: isDark ? '#1F1F1F' : '#FFFFFF',
                    borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
                  },
                ]}
              >
                <View
                  style={[styles.vehicleIcon, { backgroundColor: colors.primary + '15' }]}
                >
                  <Ionicons name="car-sport" size={22} color={colors.primary} />
                </View>
                <View style={styles.vehicleInfo}>
                  <Text style={[styles.vehicleName, { color: colors.text }]}>
                    {vehicle.make} {vehicle.model}
                  </Text>
                  <Text style={[styles.vehiclePlate, { color: colors.textSecondary }]}>
                    {vehicle.plate_number}
                    {vehicle.color ? ` - ${vehicle.color}` : ''}
                  </Text>
                </View>
                <Pressable
                  onPress={() => handleDeleteVehicle(vehicle)}
                  hitSlop={8}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.error} />
                </Pressable>
              </Pressable>
            ))
          )}
        </Animated.View>

        {/* Settings */}
        <Animated.View entering={FadeInDown.delay(300).duration(400)}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Settings</Text>
          </View>

          <View
            style={[
              styles.settingsCard,
              {
                backgroundColor: isDark ? '#1F1F1F' : '#FFFFFF',
                borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
              },
            ]}
          >
            <View style={styles.settingRow}>
              <View style={styles.settingLeft}>
                <Ionicons name="notifications-outline" size={20} color={colors.textSecondary} />
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Push Notifications
                </Text>
              </View>
              <Switch
                value={notifications}
                onValueChange={(v) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setNotifications(v);
                }}
                trackColor={{ false: isDark ? '#2E2E2E' : '#E5E5E5', true: colors.primary + '60' }}
                thumbColor={notifications ? colors.primary : isDark ? '#525252' : '#D4D4D4'}
              />
            </View>

            <View style={[styles.settingDivider, { backgroundColor: isDark ? '#2E2E2E' : '#F0F0F0' }]} />

            <View style={styles.settingRow}>
              <View style={styles.settingLeft}>
                <Ionicons name="location-outline" size={20} color={colors.textSecondary} />
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Location Services
                </Text>
              </View>
              <Switch
                value={locationTracking}
                onValueChange={(v) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setLocationTracking(v);
                }}
                trackColor={{ false: isDark ? '#2E2E2E' : '#E5E5E5', true: colors.primary + '60' }}
                thumbColor={locationTracking ? colors.primary : isDark ? '#525252' : '#D4D4D4'}
              />
            </View>

            <View style={[styles.settingDivider, { backgroundColor: isDark ? '#2E2E2E' : '#F0F0F0' }]} />

            <View style={styles.settingRow}>
              <View style={styles.settingLeft}>
                <Ionicons name="moon-outline" size={20} color={colors.textSecondary} />
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Dark Mode Override
                </Text>
              </View>
              <Switch
                value={darkModeOverride}
                onValueChange={(v) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setDarkModeOverride(v);
                }}
                trackColor={{ false: isDark ? '#2E2E2E' : '#E5E5E5', true: colors.primary + '60' }}
                thumbColor={darkModeOverride ? colors.primary : isDark ? '#525252' : '#D4D4D4'}
              />
            </View>
          </View>
        </Animated.View>

        {/* Sign Out */}
        <Animated.View entering={FadeInDown.delay(400).duration(400)} style={styles.signOutSection}>
          <AnimatedPressable
            onPress={handleSignOut}
            style={({ pressed }) => [
              styles.signOutButton,
              {
                backgroundColor: colors.error + '10',
                borderColor: colors.error + '30',
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}
          >
            <Ionicons name="log-out-outline" size={20} color={colors.error} />
            <Text style={styles.signOutText}>Sign Out</Text>
          </AnimatedPressable>

          <Text style={[styles.version, { color: colors.textSecondary }]}>
            Park-It v1.0.0
          </Text>
        </Animated.View>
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
                    backgroundColor: isDark ? '#1F1F1F' : '#F5F5F5',
                    borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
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
                      backgroundColor: isDark ? '#1F1F1F' : '#F5F5F5',
                      borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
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
                      backgroundColor: isDark ? '#1F1F1F' : '#F5F5F5',
                      borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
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
                  value={newColor}
                  onChangeText={setNewColor}
                  placeholder="Silver"
                  placeholderTextColor={colors.textSecondary}
                />
              </View>
            </View>

            <Pressable
              onPress={handleAddVehicle}
              disabled={addingVehicle}
              style={[
                styles.saveButton,
                {
                  backgroundColor: colors.primary,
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  header: {
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  // Profile
  profileSection: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
  },
  userName: {
    fontSize: Typography.title1.fontSize,
    fontWeight: '700',
  },
  userEmail: {
    fontSize: Typography.footnote.fontSize,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.lg,
    gap: Spacing.xl,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: Typography.title1.fontSize,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: Typography.caption2.fontSize,
    fontWeight: '500',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 32,
  },
  // Sections
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.xs,
  },
  sectionTitle: {
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  addButtonText: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '600',
  },
  // Vehicles
  emptyVehicles: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    gap: Spacing.sm,
  },
  emptyVehiclesText: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '500',
  },
  vehicleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    marginBottom: Spacing.sm,
  },
  vehicleIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  vehicleInfo: {
    flex: 1,
  },
  vehicleName: {
    fontSize: Typography.body.fontSize,
    fontWeight: '700',
  },
  vehiclePlate: {
    fontSize: Typography.caption2.fontSize,
    marginTop: 2,
  },
  // Settings
  settingsCard: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    minHeight: 52,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  settingLabel: {
    fontSize: Typography.body.fontSize,
    fontWeight: '500',
  },
  settingDivider: {
    height: 1,
    marginLeft: Spacing.md + 20 + Spacing.md,
  },
  // Sign Out
  signOutSection: {
    alignItems: 'center',
    marginTop: Spacing.xxl,
    gap: Spacing.md,
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    width: '100%',
    height: 52,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
  },
  signOutText: {
    color: Colors.light.error,
    fontSize: Typography.body.fontSize,
    fontWeight: '700',
  },
  version: {
    fontSize: Typography.caption2.fontSize,
  },
  // Modal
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
