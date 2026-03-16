import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  SafeAreaView,
  FlatList,
  useColorScheme,
  RefreshControl,
  ActivityIndicator,
  Linking,
  Platform,
  Alert,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
  interpolate,
  Extrapolation,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useStore, type DBParkedCar } from '../../lib/store';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Glass,
  Springs,
  TabColors,
} from '../../constants/theme';

function formatDuration(parkedAt: string, endTime?: string): string {
  const end = endTime ? new Date(endTime).getTime() : Date.now();
  const ms = end - new Date(parkedAt).getTime();
  const totalMin = Math.floor(ms / 60000);
  if (totalMin < 60) return `${totalMin}m`;
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hrs < 24) return `${hrs}h ${mins}m`;
  const days = Math.floor(hrs / 24);
  return `${days}d ${hrs % 24}h`;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;

  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

const SWIPE_THRESHOLD = -80;

function HistoryCard({
  item,
  index,
  colors,
  glass,
  onPress,
  onDelete,
}: {
  item: DBParkedCar;
  index: number;
  colors: (typeof Colors)['light'] | (typeof Colors)['dark'];
  glass: (typeof Glass)['light'] | (typeof Glass)['dark'];
  onPress: () => void;
  onDelete: () => void;
}) {
  const scale = useSharedValue(1);
  const translateX = useSharedValue(0);

  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { translateX: translateX.value }],
  }));

  const deleteActionStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [0, SWIPE_THRESHOLD], [0, 1], Extrapolation.CLAMP),
    transform: [
      {
        scale: interpolate(translateX.value, [0, SWIPE_THRESHOLD], [0.5, 1], Extrapolation.CLAMP),
      },
    ],
  }));

  const pan = Gesture.Pan()
    .activeOffsetX([-15, 15])
    .onUpdate((e) => {
      if (e.translationX < 0) {
        translateX.value = Math.max(e.translationX, SWIPE_THRESHOLD * 1.5);
      }
    })
    .onEnd((e) => {
      if (e.translationX < SWIPE_THRESHOLD) {
        runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Medium);
        runOnJS(onDelete)();
      }
      translateX.value = withSpring(0, Springs.snappy);
    });

  const tap = Gesture.Tap()
    .onBegin(() => {
      scale.value = withSpring(0.97, Springs.button);
    })
    .onFinalize(() => {
      scale.value = withSpring(1, Springs.button);
    })
    .onEnd(() => {
      runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Light);
      runOnJS(onPress)();
    });

  const composed = Gesture.Race(pan, tap);

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 60).duration(350).springify()}
    >
      <View style={styles.swipeContainer}>
        {/* Delete action behind card */}
        <Animated.View style={[styles.deleteAction, { backgroundColor: colors.error }, deleteActionStyle]}>
          <Ionicons name="trash-outline" size={22} color="#FFFFFF" />
        </Animated.View>

        <GestureDetector gesture={composed}>
          <Animated.View
            style={[
              styles.card,
              {
                backgroundColor: glass.background,
                borderColor: glass.border,
              },
              cardAnimStyle,
            ]}
          >
            <View style={[styles.cardIcon, { backgroundColor: TabColors.park + '12' }]}>
              <Ionicons name="location-outline" size={22} color={TabColors.park} />
            </View>

            <View style={styles.cardContent}>
              <Text style={[styles.cardAddress, { color: colors.text }]} numberOfLines={1}>
                {item.address || `${item.latitude.toFixed(4)}, ${item.longitude.toFixed(4)}`}
              </Text>
              <View style={styles.cardMeta}>
                <Text style={[styles.cardMetaText, { color: colors.textSecondary }]}>
                  {formatDate(item.parked_at)} at {formatTime(item.parked_at)}
                </Text>
              </View>
              {item.note ? (
                <Text style={[styles.cardNote, { color: colors.textTertiary }]} numberOfLines={1}>
                  {item.note}
                </Text>
              ) : null}
            </View>

            <View style={styles.cardRight}>
              <Text style={[styles.cardDuration, { color: TabColors.park }]}>
                {formatDuration(item.parked_at, !item.is_active ? item.created_at : undefined)}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
            </View>
          </Animated.View>
        </GestureDetector>
      </View>
    </Animated.View>
  );
}

function EmptyState({ colors }: { colors: (typeof Colors)['light'] | (typeof Colors)['dark'] }) {
  return (
    <Animated.View entering={FadeInUp.delay(200).duration(500)} style={styles.emptyContainer}>
      <View style={[styles.emptyIconRing, { borderColor: colors.border }]}>
        <Ionicons name="car-outline" size={48} color={colors.textTertiary} />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>No parking history yet</Text>
      <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
        Your past parking sessions will appear here.{'\n'}Go park your car to get started!
      </Text>
    </Animated.View>
  );
}

export default function HistoryScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;
  const glass = isDark ? Glass.dark : Glass.light;

  const parkingHistory = useStore((s) => s.parkingHistory);
  const setParkingHistory = useStore((s) => s.setParkingHistory);
  const session = useStore((s) => s.session);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchHistory = useCallback(async () => {
    if (!session) return;
    try {
      const { data, error } = await supabase
        .from('parked_cars')
        .select('*')
        .eq('user_id', session.user.id)
        .eq('is_active', false)
        .order('parked_at', { ascending: false })
        .limit(100);

      if (!error && data) {
        setParkingHistory(data);
      }
    } catch {
      // Silently handle
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session, setParkingHistory]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    fetchHistory();
  }, [fetchHistory]);

  const openDirections = useCallback((lat: number, lng: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const url = Platform.select({
      ios: `maps:0,0?q=${lat},${lng}`,
      default: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
    });
    Linking.openURL(url);
  }, []);

  const handleDelete = useCallback(
    (item: DBParkedCar) => {
      Alert.alert('Delete Entry', 'Remove this parking session from history?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            await supabase.from('parked_cars').delete().eq('id', item.id);
            setParkingHistory(parkingHistory.filter((p) => p.id !== item.id));
          },
        },
      ]);
    },
    [parkingHistory, setParkingHistory],
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <Animated.View entering={FadeIn.duration(400)} style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>History</Text>
        {parkingHistory.length > 0 && (
          <View style={[styles.countBadge, { backgroundColor: TabColors.history + '15' }]}>
            <Text style={[styles.countText, { color: TabColors.history }]}>
              {parkingHistory.length} sessions
            </Text>
          </View>
        )}
      </Animated.View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={TabColors.park} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Loading history...
          </Text>
        </View>
      ) : (
        <FlatList
          data={parkingHistory}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <HistoryCard
              item={item}
              index={index}
              colors={colors}
              glass={glass}
              onPress={() => openDirections(item.latitude, item.longitude)}
              onDelete={() => handleDelete(item)}
            />
          )}
          contentContainerStyle={[
            styles.listContent,
            parkingHistory.length === 0 && styles.listContentEmpty,
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={TabColors.park}
            />
          }
          ListEmptyComponent={<EmptyState colors={colors} />}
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  title: {
    fontSize: Typography.largeTitle.fontSize,
    fontWeight: '700',
    letterSpacing: Typography.largeTitle.letterSpacing,
  },
  countBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  countText: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 120,
  },
  listContentEmpty: {
    flex: 1,
  },

  // Swipe container
  swipeContainer: {
    marginBottom: Spacing.sm,
  },
  deleteAction: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 80,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Card
  card: {
    flexDirection: 'row',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    alignItems: 'center',
  },
  cardIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  cardContent: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  cardAddress: {
    fontSize: Typography.body.fontSize,
    fontWeight: '600',
  },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  cardMetaText: {
    fontSize: Typography.caption1.fontSize,
  },
  cardNote: {
    fontSize: Typography.caption2.fontSize,
    marginTop: 2,
    fontStyle: 'italic',
  },
  cardRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  cardDuration: {
    fontSize: Typography.headline.fontSize,
    fontWeight: '700',
  },

  // Loading
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
    gap: Spacing.sm,
  },
  loadingText: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '500',
  },

  // Empty state
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xxl,
    gap: Spacing.md,
  },
  emptyIconRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  emptyTitle: {
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: Typography.body.fontSize,
    fontWeight: '400',
    textAlign: 'center',
    lineHeight: 22,
  },
});
