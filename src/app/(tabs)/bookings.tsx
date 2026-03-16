import { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  SafeAreaView,
  SectionList,
  useColorScheme,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useStore } from '../../lib/store';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '../../constants/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Booking = {
  id: string;
  location_id: string;
  start_time: string;
  end_time: string;
  status: 'active' | 'completed' | 'cancelled' | 'upcoming';
  total_cost: number;
  booking_code: string;
  parking_location?: {
    name: string;
    address: string;
    type: string;
  };
};

function CountdownTimer({
  endTime,
  colors,
}: {
  endTime: string;
  colors: any;
}) {
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    const update = () => {
      const now = new Date().getTime();
      const end = new Date(endTime).getTime();
      const diff = end - now;

      if (diff <= 0) {
        setTimeLeft('Expired');
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft(
        `${hours.toString().padStart(2, '0')}:${minutes
          .toString()
          .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
      );
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [endTime]);

  return (
    <View style={styles.countdownContainer}>
      <Text style={styles.countdownLabel}>Time Remaining</Text>
      <Text style={[styles.countdownValue, { color: colors.text }]}>{timeLeft}</Text>
    </View>
  );
}

export default function BookingsScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;

  const session = useStore((s) => s.session);
  const activeBooking = useStore((s) => s.activeBooking);
  const setActiveBooking = useStore((s) => s.setActiveBooking);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchBookings = useCallback(async () => {
    if (!session?.user?.id) return;

    try {
      const { data, error } = await supabase
        .from('bookings')
        .select(
          `
          *,
          parking_location:parking_locations!location_id (
            name,
            address,
            type
          )
        `
        )
        .eq('user_id', session.user.id)
        .order('start_time', { ascending: false });

      if (!error && data) {
        setBookings(data);

        const active = data.find(
          (b: Booking) => b.status === 'active' || b.status === 'upcoming'
        );
        if (active) {
          setActiveBooking(active);
        }
      }
    } catch (e) {
      // Handle error
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session?.user?.id, setActiveBooking]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const onRefresh = () => {
    setRefreshing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    fetchBookings();
  };

  const activeBookings = bookings.filter(
    (b) => b.status === 'active' || b.status === 'upcoming'
  );
  const historyBookings = bookings.filter(
    (b) => b.status === 'completed' || b.status === 'cancelled'
  );

  const sections = [
    ...(activeBookings.length > 0
      ? [{ title: 'Active', data: activeBookings }]
      : []),
    ...(historyBookings.length > 0
      ? [{ title: 'History', data: historyBookings }]
      : []),
  ];

  const handleBookingPress = (booking: Booking) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push(`/(parking)/${booking.location_id}`);
  };

  const renderActiveCard = (booking: Booking) => (
    <AnimatedPressable
      entering={FadeInDown.duration(400)}
      onPress={() => handleBookingPress(booking)}
      style={({ pressed }) => [
        styles.activeCard,
        {
          backgroundColor: colors.primary,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <View style={styles.activeCardHeader}>
        <View style={styles.activeCardLeft}>
          <View style={styles.activeStatusBadge}>
            <View style={styles.activePulse} />
            <Text style={styles.activeStatusText}>
              {booking.status === 'active' ? 'In Progress' : 'Upcoming'}
            </Text>
          </View>
          <Text style={styles.activeLocationName} numberOfLines={1}>
            {booking.parking_location?.name ?? 'Parking Location'}
          </Text>
          <Text style={styles.activeAddress} numberOfLines={1}>
            {booking.parking_location?.address ?? ''}
          </Text>
        </View>
      </View>

      <CountdownTimer endTime={booking.end_time} colors={{ text: '#FFFFFF' }} />

      <View style={styles.activeCardFooter}>
        <View style={styles.bookingCodeContainer}>
          <Ionicons name="qr-code-outline" size={16} color="rgba(255,255,255,0.8)" />
          <Text style={styles.bookingCodeText}>{booking.booking_code}</Text>
        </View>
        <Text style={styles.activePrice}>${booking.total_cost.toFixed(2)}</Text>
      </View>

      <View style={styles.activeTimeRow}>
        <View style={styles.timeBlock}>
          <Text style={styles.timeLabel}>Start</Text>
          <Text style={styles.timeValue}>
            {new Date(booking.start_time).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        </View>
        <View style={styles.timeDivider}>
          <Ionicons name="arrow-forward" size={16} color="rgba(255,255,255,0.6)" />
        </View>
        <View style={styles.timeBlock}>
          <Text style={styles.timeLabel}>End</Text>
          <Text style={styles.timeValue}>
            {new Date(booking.end_time).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        </View>
      </View>
    </AnimatedPressable>
  );

  const renderHistoryCard = (booking: Booking) => (
    <AnimatedPressable
      entering={FadeInDown.duration(300)}
      onPress={() => handleBookingPress(booking)}
      style={({ pressed }) => [
        styles.historyCard,
        {
          backgroundColor: isDark ? '#1F1F1F' : '#FFFFFF',
          borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <View style={styles.historyCardLeft}>
        <View
          style={[
            styles.historyIcon,
            {
              backgroundColor:
                booking.status === 'completed'
                  ? colors.success + '15'
                  : colors.error + '15',
            },
          ]}
        >
          <Ionicons
            name={
              booking.status === 'completed'
                ? 'checkmark-circle'
                : 'close-circle'
            }
            size={22}
            color={booking.status === 'completed' ? colors.success : colors.error}
          />
        </View>
      </View>

      <View style={styles.historyCardCenter}>
        <Text style={[styles.historyName, { color: colors.text }]} numberOfLines={1}>
          {booking.parking_location?.name ?? 'Parking Location'}
        </Text>
        <Text style={[styles.historyDate, { color: colors.textSecondary }]}>
          {new Date(booking.start_time).toLocaleDateString([], {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
        </Text>
      </View>

      <View style={styles.historyCardRight}>
        <Text style={[styles.historyPrice, { color: colors.text }]}>
          ${booking.total_cost.toFixed(2)}
        </Text>
        <Text
          style={[
            styles.historyStatus,
            {
              color:
                booking.status === 'completed' ? colors.success : colors.error,
            },
          ]}
        >
          {booking.status === 'completed' ? 'Completed' : 'Cancelled'}
        </Text>
      </View>
    </AnimatedPressable>
  );

  const renderItem = ({ item, section }: { item: Booking; section: { title: string } }) => {
    if (section.title === 'Active') {
      return renderActiveCard(item);
    }
    return renderHistoryCard(item);
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <Animated.View entering={FadeInUp.duration(400)} style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>My Bookings</Text>
      </Animated.View>

      {sections.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View
            style={[styles.emptyIcon, { backgroundColor: isDark ? '#1F1F1F' : '#F0F0F0' }]}
          >
            <Ionicons name="time-outline" size={48} color={colors.textSecondary} />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>No Bookings Yet</Text>
          <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
            Find a parking spot and make your first booking
          </Text>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              router.push('/(tabs)/search');
            }}
            style={[styles.emptyButton, { backgroundColor: colors.primary }]}
          >
            <Ionicons name="search" size={18} color="#FFFFFF" />
            <Text style={styles.emptyButtonText}>Find Parking</Text>
          </Pressable>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          renderSectionHeader={({ section: { title } }) => (
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
            </View>
          )}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }
          stickySectionHeadersEnabled={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  sectionHeader: {
    paddingVertical: Spacing.sm,
    marginTop: Spacing.md,
  },
  sectionTitle: {
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },
  // Active card
  activeCard: {
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    gap: Spacing.md,
  },
  activeCardHeader: {
    flexDirection: 'row',
  },
  activeCardLeft: {
    flex: 1,
  },
  activeStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: Spacing.sm,
  },
  activePulse: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#7CF5A5',
  },
  activeStatusText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: Typography.caption2.fontSize,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  activeLocationName: {
    color: '#FFFFFF',
    fontSize: Typography.title1.fontSize,
    fontWeight: '800',
  },
  activeAddress: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: Typography.footnote.fontSize,
    marginTop: 2,
  },
  countdownContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
    backgroundColor: 'rgba(0,0,0,0.15)',
    borderRadius: BorderRadius.lg,
  },
  countdownLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: Typography.caption2.fontSize,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  countdownValue: {
    fontSize: 36,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: '#FFFFFF',
  },
  activeCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bookingCodeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.15)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  bookingCodeText: {
    color: '#FFFFFF',
    fontSize: Typography.footnote.fontSize,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: 1,
  },
  activePrice: {
    color: '#FFFFFF',
    fontSize: Typography.title1.fontSize,
    fontWeight: '800',
  },
  activeTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
  },
  timeBlock: {
    alignItems: 'center',
  },
  timeLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  timeValue: {
    color: '#FFFFFF',
    fontSize: Typography.body.fontSize,
    fontWeight: '700',
    marginTop: 2,
  },
  timeDivider: {
    paddingTop: 12,
  },
  // History card
  historyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    marginBottom: Spacing.sm,
  },
  historyCardLeft: {
    marginRight: Spacing.md,
  },
  historyIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyCardCenter: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  historyName: {
    fontSize: Typography.body.fontSize,
    fontWeight: '700',
  },
  historyDate: {
    fontSize: Typography.caption2.fontSize,
    marginTop: 2,
  },
  historyCardRight: {
    alignItems: 'flex-end',
  },
  historyPrice: {
    fontSize: Typography.body.fontSize,
    fontWeight: '700',
  },
  historyStatus: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  // Empty state
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    gap: Spacing.md,
  },
  emptyIcon: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  emptyTitle: {
    fontSize: Typography.title1.fontSize,
    fontWeight: '700',
  },
  emptySubtitle: {
    fontSize: Typography.body.fontSize,
    textAlign: 'center',
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginTop: Spacing.md,
  },
  emptyButtonText: {
    color: '#FFFFFF',
    fontSize: Typography.body.fontSize,
    fontWeight: '700',
  },
});
