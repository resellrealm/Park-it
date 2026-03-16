import { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  SafeAreaView,
  FlatList,
  ScrollView,
  useColorScheme,
  ActivityIndicator,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '../../constants/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type SpotType = 'all' | 'garage' | 'lot' | 'street' | 'valet';
type Feature = {
  key: string;
  label: string;
  icon: string;
};

const SPOT_TYPES: { key: SpotType; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'garage', label: 'Garage' },
  { key: 'lot', label: 'Lot' },
  { key: 'street', label: 'Street' },
  { key: 'valet', label: 'Valet' },
];

const FEATURES: Feature[] = [
  { key: 'ev_charging', label: 'EV Charging', icon: 'flash-outline' },
  { key: 'covered', label: 'Covered', icon: 'umbrella-outline' },
  { key: '24hr', label: '24 Hours', icon: 'time-outline' },
  { key: 'security', label: 'Security', icon: 'shield-checkmark-outline' },
  { key: 'handicap', label: 'Accessible', icon: 'accessibility-outline' },
  { key: 'valet', label: 'Valet', icon: 'person-outline' },
];

const PRICE_RANGES = [
  { label: 'Any', min: 0, max: 999 },
  { label: '$0-5', min: 0, max: 5 },
  { label: '$5-10', min: 5, max: 10 },
  { label: '$10-20', min: 10, max: 20 },
  { label: '$20+', min: 20, max: 999 },
];

type ParkingSpot = {
  id: string;
  name: string;
  address: string;
  price_per_hour: number;
  total_spots: number;
  available_spots: number;
  type: string;
  features: string[];
  rating: number;
  image_url?: string;
};

export default function SearchScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;

  const [query, setQuery] = useState('');
  const [selectedType, setSelectedType] = useState<SpotType>('all');
  const [selectedPriceRange, setSelectedPriceRange] = useState(0);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [results, setResults] = useState<ParkingSpot[]>([]);
  const [loading, setLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const fetchResults = useCallback(async () => {
    setLoading(true);
    try {
      let queryBuilder = supabase
        .from('parking_locations')
        .select('*')
        .eq('is_active', true);

      if (query.trim()) {
        const sanitized = query.trim().replace(/[%_(),.*]/g, '');
        if (sanitized) {
          queryBuilder = queryBuilder.or(
            `name.ilike.%${sanitized}%,address.ilike.%${sanitized}%`
          );
        }
      }

      if (selectedType !== 'all') {
        queryBuilder = queryBuilder.eq('type', selectedType);
      }

      const priceRange = PRICE_RANGES[selectedPriceRange];
      queryBuilder = queryBuilder
        .gte('price_per_hour', priceRange.min)
        .lte('price_per_hour', priceRange.max);

      if (selectedFeatures.length > 0) {
        queryBuilder = queryBuilder.contains('features', selectedFeatures);
      }

      queryBuilder = queryBuilder.order('rating', { ascending: false }).limit(30);

      const { data, error } = await queryBuilder;

      if (!error && data) {
        setResults(data);
      }
    } catch (e) {
      // Handle error silently
    } finally {
      setLoading(false);
    }
  }, [query, selectedType, selectedPriceRange, selectedFeatures]);

  useEffect(() => {
    const debounce = setTimeout(() => {
      fetchResults();
    }, 400);
    return () => clearTimeout(debounce);
  }, [fetchResults]);

  const toggleFeature = (key: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedFeatures((prev) =>
      prev.includes(key) ? prev.filter((f) => f !== key) : [...prev, key]
    );
  };

  const handleSpotPress = (spot: ParkingSpot) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push(`/(parking)/${spot.id}`);
  };

  const renderSpotCard = ({ item }: { item: ParkingSpot }) => {
    const availability = item.available_spots / item.total_spots;
    const availabilityColor =
      availability > 0.5 ? colors.success : availability > 0.2 ? colors.warning : colors.error;

    return (
      <AnimatedPressable
        entering={FadeInDown.duration(300)}
        onPress={() => handleSpotPress(item)}
        style={({ pressed }) => [
          styles.resultCard,
          {
            backgroundColor: isDark ? '#1F1F1F' : '#FFFFFF',
            borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
            transform: [{ scale: pressed ? 0.98 : 1 }],
          },
        ]}
      >
        {/* Image Placeholder */}
        <View style={[styles.resultImage, { backgroundColor: isDark ? '#141414' : '#F0F0F0' }]}>
          <Ionicons
            name={
              item.type === 'garage'
                ? 'business'
                : item.type === 'lot'
                ? 'grid'
                : item.type === 'valet'
                ? 'person'
                : 'car'
            }
            size={28}
            color={colors.primary}
          />
        </View>

        <View style={styles.resultInfo}>
          <View style={styles.resultHeader}>
            <Text style={[styles.resultName, { color: colors.text }]} numberOfLines={1}>
              {item.name}
            </Text>
            <View style={styles.ratingBadge}>
              <Ionicons name="star" size={12} color="#FFB800" />
              <Text style={styles.ratingText}>{item.rating?.toFixed(1) ?? '--'}</Text>
            </View>
          </View>
          <Text style={[styles.resultAddress, { color: colors.textSecondary }]} numberOfLines={1}>
            {item.address}
          </Text>

          <View style={styles.resultFooter}>
            <Text style={[styles.resultPrice, { color: colors.primary }]}>
              ${item.price_per_hour.toFixed(2)}/hr
            </Text>
            <View style={styles.availabilityRow}>
              <View
                style={[styles.availabilityDot, { backgroundColor: availabilityColor }]}
              />
              <Text style={[styles.availabilityText, { color: availabilityColor }]}>
                {item.available_spots}/{item.total_spots}
              </Text>
            </View>
          </View>

          {item.features && item.features.length > 0 && (
            <View style={styles.featureTags}>
              {item.features.slice(0, 3).map((f) => (
                <View
                  key={f}
                  style={[styles.featureTag, { backgroundColor: isDark ? '#141414' : '#F0F0F0' }]}
                >
                  <Text style={[styles.featureTagText, { color: colors.textSecondary }]}>
                    {f.replace(/_/g, ' ')}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </AnimatedPressable>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Search Bar */}
      <Animated.View entering={FadeInUp.duration(400)} style={styles.searchSection}>
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: isDark ? '#1F1F1F' : '#F5F5F5',
              borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
            },
          ]}
        >
          <Ionicons name="search" size={20} color={colors.textSecondary} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            value={query}
            onChangeText={setQuery}
            placeholder="Search parking spots..."
            placeholderTextColor={colors.textSecondary}
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
        </View>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setShowFilters(!showFilters);
          }}
          style={[
            styles.filterButton,
            {
              backgroundColor: showFilters ? colors.primary : isDark ? '#1F1F1F' : '#F5F5F5',
              borderColor: showFilters ? colors.primary : isDark ? '#2E2E2E' : '#E5E5E5',
            },
          ]}
        >
          <Ionicons
            name="options-outline"
            size={20}
            color={showFilters ? '#FFFFFF' : colors.textSecondary}
          />
        </Pressable>
      </Animated.View>

      {/* Type Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsContainer}
      >
        {SPOT_TYPES.map((type) => (
          <Pressable
            key={type.key}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setSelectedType(type.key);
            }}
            style={[
              styles.chip,
              {
                backgroundColor:
                  selectedType === type.key ? colors.primary : isDark ? '#1F1F1F' : '#F5F5F5',
                borderColor:
                  selectedType === type.key ? colors.primary : isDark ? '#2E2E2E' : '#E5E5E5',
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                {
                  color: selectedType === type.key ? '#FFFFFF' : colors.textSecondary,
                },
              ]}
            >
              {type.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Expanded Filters */}
      {showFilters && (
        <Animated.View entering={FadeIn.duration(300)} style={styles.filtersSection}>
          {/* Price Range */}
          <Text style={[styles.filterTitle, { color: colors.text }]}>Price Range</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.priceChipsContainer}
          >
            {PRICE_RANGES.map((range, i) => (
              <Pressable
                key={range.label}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedPriceRange(i);
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      selectedPriceRange === i ? colors.primary : isDark ? '#1F1F1F' : '#F5F5F5',
                    borderColor:
                      selectedPriceRange === i ? colors.primary : isDark ? '#2E2E2E' : '#E5E5E5',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: selectedPriceRange === i ? '#FFFFFF' : colors.textSecondary,
                    },
                  ]}
                >
                  {range.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Features */}
          <Text style={[styles.filterTitle, { color: colors.text, marginTop: Spacing.md }]}>
            Features
          </Text>
          <View style={styles.featuresGrid}>
            {FEATURES.map((feature) => {
              const isSelected = selectedFeatures.includes(feature.key);
              return (
                <Pressable
                  key={feature.key}
                  onPress={() => toggleFeature(feature.key)}
                  style={[
                    styles.featureChip,
                    {
                      backgroundColor: isSelected
                        ? colors.primary + '15'
                        : isDark
                        ? '#1F1F1F'
                        : '#F5F5F5',
                      borderColor: isSelected ? colors.primary : isDark ? '#2E2E2E' : '#E5E5E5',
                    },
                  ]}
                >
                  <Ionicons
                    name={feature.icon as any}
                    size={16}
                    color={isSelected ? colors.primary : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.featureChipText,
                      { color: isSelected ? colors.primary : colors.textSecondary },
                    ]}
                  >
                    {feature.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      )}

      {/* Results */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          renderItem={renderSpotCard}
          contentContainerStyle={styles.resultsList}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="search-outline" size={48} color={colors.textSecondary} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No results found</Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                Try adjusting your filters or search query
              </Text>
            </View>
          }
          ListHeaderComponent={
            <Text style={[styles.resultsCount, { color: colors.textSecondary }]}>
              {results.length} {results.length === 1 ? 'result' : 'results'}
            </Text>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchSection: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: Typography.body.fontSize,
    height: '100%',
  },
  filterButton: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsContainer: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    marginRight: Spacing.sm,
  },
  chipText: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '600',
  },
  filtersSection: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  filterTitle: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '700',
    marginBottom: Spacing.sm,
  },
  priceChipsContainer: {
    gap: Spacing.sm,
  },
  featuresGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  featureChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  featureChipText: {
    fontSize: Typography.caption2.fontSize,
    fontWeight: '600',
  },
  resultsList: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  resultsCount: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '500',
    marginBottom: Spacing.sm,
  },
  resultCard: {
    flexDirection: 'row',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    marginBottom: Spacing.md,
    overflow: 'hidden',
  },
  resultImage: {
    width: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultInfo: {
    flex: 1,
    padding: Spacing.md,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resultName: {
    fontSize: Typography.body.fontSize,
    fontWeight: '700',
    flex: 1,
    marginRight: Spacing.sm,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFB800',
  },
  resultAddress: {
    fontSize: Typography.caption2.fontSize,
    marginTop: 2,
  },
  resultFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.sm,
  },
  resultPrice: {
    fontSize: Typography.body.fontSize,
    fontWeight: '800',
  },
  availabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  availabilityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  availabilityText: {
    fontSize: 11,
    fontWeight: '600',
  },
  featureTags: {
    flexDirection: 'row',
    gap: 4,
    marginTop: Spacing.sm,
  },
  featureTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  featureTagText: {
    fontSize: 10,
    fontWeight: '500',
    textTransform: 'capitalize',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: Spacing.xxl * 2,
    gap: Spacing.sm,
  },
  emptyTitle: {
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },
  emptySubtitle: {
    fontSize: Typography.footnote.fontSize,
  },
});
