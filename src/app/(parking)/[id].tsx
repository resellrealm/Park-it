import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  SafeAreaView,
  ScrollView,
  useColorScheme,
  ActivityIndicator,
  Alert,
  Modal,
  FlatList,
  Dimensions,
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
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useStore } from '../../lib/store';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '../../constants/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type ParkingLocation = {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  price_per_hour: number;
  total_spots: number;
  available_spots: number;
  type: string;
  features: string[];
  rating: number;
  review_count: number;
  operating_hours: Record<string, { open: string; close: string }> | string;
  description: string;
  image_url?: string;
};

type Vehicle = {
  id: string;
  plate_number: string;
  make: string;
  model: string;
  color: string;
};

type Review = {
  id: string;
  user_id: string;
  rating: number;
  comment: string;
  created_at: string;
  user_name?: string;
};

const FEATURE_ICONS: Record<string, string> = {
  ev_charging: 'flash-outline',
  covered: 'umbrella-outline',
  '24hr': 'time-outline',
  security: 'shield-checkmark-outline',
  handicap: 'accessibility-outline',
  valet: 'person-outline',
  cctv: 'videocam-outline',
  restroom: 'water-outline',
  elevator: 'swap-vertical-outline',
  lighting: 'bulb-outline',
};

const DURATION_OPTIONS = [
  { label: '1 hour', hours: 1 },
  { label: '2 hours', hours: 2 },
  { label: '3 hours', hours: 3 },
  { label: '4 hours', hours: 4 },
  { label: '6 hours', hours: 6 },
  { label: '8 hours', hours: 8 },
  { label: '12 hours', hours: 12 },
  { label: '24 hours', hours: 24 },
];

function StarRating({ rating, size = 16 }: { rating: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Ionicons
          key={star}
          name={star <= Math.round(rating) ? 'star' : 'star-outline'}
          size={size}
          color="#FFB800"
        />
      ))}
    </View>
  );
}

export default function ParkingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;

  const session = useStore((s) => s.session);
  const user = useStore((s) => s.user);
  const setActiveBooking = useStore((s) => s.setActiveBooking);

  const [location, setLocation] = useState<ParkingLocation | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);

  // Booking flow
  const [showBooking, setShowBooking] = useState(false);
  const [bookingStep, setBookingStep] = useState<'duration' | 'vehicle' | 'confirm'>('duration');
  const [selectedDuration, setSelectedDuration] = useState(1);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [bookingLoading, setBookingLoading] = useState(false);

  const bookButtonScale = useSharedValue(1);
  const bookButtonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: bookButtonScale.value }],
  }));

  const fetchLocation = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('parking_locations')
        .select('*')
        .eq('id', id)
        .single();

      if (!error && data) {
        setLocation(data);
      }
    } catch (e) {
      // Handle error
    } finally {
      setLoading(false);
    }
  }, [id]);

  const fetchReviews = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('reviews')
        .select('*')
        .eq('location_id', id)
        .order('created_at', { ascending: false })
        .limit(10);

      if (!error && data) {
        setReviews(data);
      }
    } catch (e) {
      // Handle error
    }
  }, [id]);

  const fetchVehicles = useCallback(async () => {
    if (!user?.id) return;

    try {
      const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .eq('user_id', user.id);

      if (!error && data) {
        setVehicles(data);
        if (data.length > 0) {
          setSelectedVehicle(data[0]);
        }
      }
    } catch (e) {
      // Handle error
    }
  }, [user?.id]);

  useEffect(() => {
    fetchLocation();
    fetchReviews();
    fetchVehicles();
  }, [fetchLocation, fetchReviews, fetchVehicles]);

  const totalPrice = location ? location.price_per_hour * selectedDuration : 0;

  const handleBookNow = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    bookButtonScale.value = withSpring(0.95, { damping: 10 }, () => {
      bookButtonScale.value = withSpring(1, { damping: 12 });
    });
    setShowBooking(true);
    setBookingStep('duration');
  };

  const handleConfirmBooking = async () => {
    if (!user?.id || !location) return;

    setBookingLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    const startTime = new Date();
    const endTime = new Date(startTime.getTime() + selectedDuration * 60 * 60 * 1000);
    const bookingCode = `PK-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    try {
      const { data, error } = await supabase
        .from('bookings')
        .insert({
          user_id: user.id,
          location_id: location.id,
          vehicle_id: selectedVehicle?.id ?? null,
          start_time: startTime.toISOString(),
          end_time: endTime.toISOString(),
          total_cost: totalPrice,
          booking_code: bookingCode,
          status: 'active',
        })
        .select(`
          *,
          parking_location:parking_locations!location_id (
            name,
            address,
            type
          )
        `)
        .single();

      if (error) {
        Alert.alert('Booking Failed', error.message);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setActiveBooking(data);
        setShowBooking(false);
        Alert.alert(
          'Booking Confirmed!',
          `Your parking at ${location.name} is booked.\nCode: ${bookingCode}`,
          [
            {
              text: 'View Bookings',
              onPress: () => {
                router.replace('/(tabs)/bookings');
              },
            },
            { text: 'OK' },
          ]
        );
      }
    } catch (e: any) {
      Alert.alert('Error', e.message);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setBookingLoading(false);
    }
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

  if (!location) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.textSecondary} />
          <Text style={[styles.errorText, { color: colors.textSecondary }]}>
            Parking spot not found
          </Text>
          <Pressable onPress={() => router.back()}>
            <Text style={{ color: colors.primary, fontWeight: '600' }}>Go Back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const availability = location.available_spots / location.total_spots;
  const availabilityColor =
    availability > 0.5 ? colors.success : availability > 0.2 ? colors.warning : colors.error;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Close button */}
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          router.back();
        }}
        style={[
          styles.closeButton,
          {
            backgroundColor: isDark ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.9)',
            ...Shadows.sm,
          },
        ]}
      >
        <Ionicons name="close" size={22} color={colors.text} />
      </Pressable>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Image Placeholder */}
        <Animated.View
          entering={FadeIn.duration(400)}
          style={[styles.imageContainer, { backgroundColor: isDark ? '#141414' : '#EBEBEB' }]}
        >
          <Ionicons
            name={
              location.type === 'garage'
                ? 'business'
                : location.type === 'lot'
                ? 'grid'
                : location.type === 'valet'
                ? 'person'
                : 'car'
            }
            size={64}
            color={colors.primary}
          />
          <Text style={[styles.imagePlaceholder, { color: isDark ? '#404040' : '#9CA3AF' }]}>
            {location.type.charAt(0).toUpperCase() + location.type.slice(1)} Parking
          </Text>
        </Animated.View>

        {/* Main Info */}
        <Animated.View entering={FadeInUp.delay(100).duration(400)} style={styles.mainInfo}>
          <View style={styles.nameRow}>
            <View style={styles.nameSection}>
              <Text style={[styles.locationName, { color: colors.text }]}>{location.name}</Text>
              <Text style={[styles.locationAddress, { color: colors.textSecondary }]}>
                {location.address}
              </Text>
            </View>
            <View style={styles.priceSection}>
              <Text style={[styles.priceValue, { color: colors.primary }]}>
                ${location.price_per_hour.toFixed(2)}
              </Text>
              <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>/hour</Text>
            </View>
          </View>

          {/* Rating */}
          <View style={styles.ratingRow}>
            <StarRating rating={location.rating} />
            <Text style={[styles.ratingValue, { color: colors.text }]}>
              {location.rating?.toFixed(1)}
            </Text>
            <Text style={[styles.reviewCount, { color: colors.textSecondary }]}>
              ({location.review_count ?? reviews.length} reviews)
            </Text>
          </View>
        </Animated.View>

        {/* Availability Bar */}
        <Animated.View
          entering={FadeInUp.delay(200).duration(400)}
          style={[
            styles.availabilityCard,
            {
              backgroundColor: isDark ? '#1F1F1F' : '#FFFFFF',
              borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
            },
          ]}
        >
          <View style={styles.availabilityHeader}>
            <Text style={[styles.availabilityTitle, { color: colors.text }]}>Availability</Text>
            <Text style={[styles.availabilityCount, { color: availabilityColor }]}>
              {location.available_spots} of {location.total_spots} spots
            </Text>
          </View>
          <View style={[styles.availabilityBarBg, { backgroundColor: isDark ? '#141414' : '#F0F0F0' }]}>
            <View
              style={[
                styles.availabilityBarFill,
                {
                  backgroundColor: availabilityColor,
                  width: `${availability * 100}%`,
                },
              ]}
            />
          </View>
        </Animated.View>

        {/* Features */}
        {location.features && location.features.length > 0 && (
          <Animated.View entering={FadeInUp.delay(300).duration(400)} style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Features</Text>
            <View style={styles.featuresGrid}>
              {location.features.map((feature) => (
                <View
                  key={feature}
                  style={[
                    styles.featureItem,
                    { backgroundColor: isDark ? '#1F1F1F' : '#F5F5F5' },
                  ]}
                >
                  <Ionicons
                    name={(FEATURE_ICONS[feature] ?? 'checkmark-circle-outline') as any}
                    size={20}
                    color={colors.primary}
                  />
                  <Text style={[styles.featureText, { color: colors.text }]}>
                    {feature.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                  </Text>
                </View>
              ))}
            </View>
          </Animated.View>
        )}

        {/* Operating Hours */}
        {location.operating_hours && (
          <Animated.View entering={FadeInUp.delay(350).duration(400)} style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Operating Hours</Text>
            <View
              style={[
                styles.hoursCard,
                {
                  backgroundColor: isDark ? '#1F1F1F' : '#FFFFFF',
                  borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
                },
              ]}
            >
              <Ionicons name="time-outline" size={20} color={colors.primary} />
              <Text style={[styles.hoursText, { color: colors.text }]}>
                {typeof location.operating_hours === 'string'
                  ? location.operating_hours
                  : (() => {
                      const hours = location.operating_hours;
                      const first = hours?.mon ?? Object.values(hours)[0];
                      if (!first) return 'Check availability';
                      return first.open === '00:00' && first.close === '23:59'
                        ? 'Open 24 Hours'
                        : `${first.open} - ${first.close}`;
                    })()}
              </Text>
            </View>
          </Animated.View>
        )}

        {/* Description */}
        {location.description && (
          <Animated.View entering={FadeInUp.delay(400).duration(400)} style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>About</Text>
            <Text style={[styles.descriptionText, { color: colors.textSecondary }]}>
              {location.description}
            </Text>
          </Animated.View>
        )}

        {/* Reviews */}
        <Animated.View entering={FadeInUp.delay(450).duration(400)} style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Reviews</Text>
          {reviews.length === 0 ? (
            <Text style={[styles.noReviews, { color: colors.textSecondary }]}>
              No reviews yet. Be the first!
            </Text>
          ) : (
            reviews.map((review) => (
              <View
                key={review.id}
                style={[
                  styles.reviewCard,
                  {
                    backgroundColor: isDark ? '#1F1F1F' : '#FFFFFF',
                    borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
                  },
                ]}
              >
                <View style={styles.reviewHeader}>
                  <View style={[styles.reviewAvatar, { backgroundColor: colors.primary + '20' }]}>
                    <Ionicons name="person" size={14} color={colors.primary} />
                  </View>
                  <View style={styles.reviewHeaderText}>
                    <Text style={[styles.reviewerName, { color: colors.text }]}>
                      {review.user_name ?? 'Anonymous'}
                    </Text>
                    <StarRating rating={review.rating} size={12} />
                  </View>
                  <Text style={[styles.reviewDate, { color: colors.textSecondary }]}>
                    {new Date(review.created_at).toLocaleDateString([], {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </Text>
                </View>
                {review.comment && (
                  <Text style={[styles.reviewComment, { color: colors.textSecondary }]}>
                    {review.comment}
                  </Text>
                )}
              </View>
            ))
          )}
        </Animated.View>

        {/* Bottom spacer for book button */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Book Now Button */}
      <Animated.View
        style={[
          styles.bookButtonContainer,
          {
            backgroundColor: colors.background,
            borderTopColor: isDark ? '#1F1F1F' : '#E5E5E5',
          },
          bookButtonStyle,
        ]}
      >
        <View style={styles.bookButtonRow}>
          <View>
            <Text style={[styles.bookPriceLabel, { color: colors.textSecondary }]}>
              From
            </Text>
            <Text style={[styles.bookPrice, { color: colors.text }]}>
              ${location.price_per_hour.toFixed(2)}
              <Text style={[styles.bookPriceHr, { color: colors.textSecondary }]}>/hr</Text>
            </Text>
          </View>
          <AnimatedPressable
            onPress={handleBookNow}
            disabled={location.available_spots === 0}
            style={({ pressed }) => [
              styles.bookButton,
              {
                backgroundColor:
                  location.available_spots === 0 ? colors.textSecondary : colors.primary,
                opacity: pressed ? 0.9 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}
          >
            <Text style={styles.bookButtonText}>
              {location.available_spots === 0 ? 'Full' : 'Book Now'}
            </Text>
            {location.available_spots > 0 && (
              <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
            )}
          </AnimatedPressable>
        </View>
      </Animated.View>

      {/* Booking Modal */}
      <Modal visible={showBooking} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={styles.modalHeader}>
            <Pressable
              onPress={() => {
                setShowBooking(false);
                setBookingStep('duration');
              }}
              style={styles.modalClose}
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Book Parking</Text>
            <View style={{ width: 44 }} />
          </View>

          {/* Steps indicator */}
          <View style={styles.stepsRow}>
            {['Duration', 'Vehicle', 'Confirm'].map((step, i) => {
              const stepKeys = ['duration', 'vehicle', 'confirm'];
              const currentIdx = stepKeys.indexOf(bookingStep);
              const isActive = i <= currentIdx;
              return (
                <View key={step} style={styles.stepItem}>
                  <View
                    style={[
                      styles.stepDot,
                      {
                        backgroundColor: isActive ? colors.primary : isDark ? '#2E2E2E' : '#E5E5E5',
                      },
                    ]}
                  >
                    {i < currentIdx ? (
                      <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                    ) : (
                      <Text
                        style={{
                          color: isActive ? '#FFFFFF' : colors.textSecondary,
                          fontSize: 11,
                          fontWeight: '700',
                        }}
                      >
                        {i + 1}
                      </Text>
                    )}
                  </View>
                  <Text
                    style={[
                      styles.stepLabel,
                      { color: isActive ? colors.primary : colors.textSecondary },
                    ]}
                  >
                    {step}
                  </Text>
                </View>
              );
            })}
          </View>

          <ScrollView
            contentContainerStyle={styles.modalContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Duration Step */}
            {bookingStep === 'duration' && (
              <Animated.View entering={FadeIn.duration(300)}>
                <Text style={[styles.stepTitle, { color: colors.text }]}>Select Duration</Text>
                <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>
                  How long do you need parking?
                </Text>

                <View style={styles.durationGrid}>
                  {DURATION_OPTIONS.map((option) => {
                    const isSelected = selectedDuration === option.hours;
                    return (
                      <Pressable
                        key={option.hours}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          setSelectedDuration(option.hours);
                        }}
                        style={[
                          styles.durationOption,
                          {
                            backgroundColor: isSelected
                              ? colors.primary
                              : isDark
                              ? '#1F1F1F'
                              : '#F5F5F5',
                            borderColor: isSelected ? colors.primary : isDark ? '#2E2E2E' : '#E5E5E5',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.durationText,
                            { color: isSelected ? '#FFFFFF' : colors.text },
                          ]}
                        >
                          {option.label}
                        </Text>
                        <Text
                          style={[
                            styles.durationPrice,
                            {
                              color: isSelected ? 'rgba(255,255,255,0.8)' : colors.textSecondary,
                            },
                          ]}
                        >
                          ${(location.price_per_hour * option.hours).toFixed(2)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    setBookingStep('vehicle');
                  }}
                  style={[styles.nextButton, { backgroundColor: colors.primary }]}
                >
                  <Text style={styles.nextButtonText}>Continue</Text>
                  <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                </Pressable>
              </Animated.View>
            )}

            {/* Vehicle Step */}
            {bookingStep === 'vehicle' && (
              <Animated.View entering={FadeIn.duration(300)}>
                <Text style={[styles.stepTitle, { color: colors.text }]}>Select Vehicle</Text>
                <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>
                  Which vehicle will you park?
                </Text>

                {vehicles.length === 0 ? (
                  <View style={styles.noVehicles}>
                    <Ionicons name="car-outline" size={40} color={colors.textSecondary} />
                    <Text style={[styles.noVehiclesText, { color: colors.textSecondary }]}>
                      No vehicles added. You can continue without selecting one.
                    </Text>
                  </View>
                ) : (
                  vehicles.map((vehicle) => {
                    const isSelected = selectedVehicle?.id === vehicle.id;
                    return (
                      <Pressable
                        key={vehicle.id}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          setSelectedVehicle(vehicle);
                        }}
                        style={[
                          styles.vehicleOption,
                          {
                            backgroundColor: isSelected
                              ? colors.primary + '10'
                              : isDark
                              ? '#1F1F1F'
                              : '#FFFFFF',
                            borderColor: isSelected ? colors.primary : isDark ? '#2E2E2E' : '#E5E5E5',
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.vehicleOptionIcon,
                            { backgroundColor: colors.primary + '15' },
                          ]}
                        >
                          <Ionicons name="car-sport" size={22} color={colors.primary} />
                        </View>
                        <View style={styles.vehicleOptionInfo}>
                          <Text style={[styles.vehicleOptionName, { color: colors.text }]}>
                            {vehicle.make} {vehicle.model}
                          </Text>
                          <Text
                            style={[styles.vehicleOptionPlate, { color: colors.textSecondary }]}
                          >
                            {vehicle.plate_number}
                          </Text>
                        </View>
                        {isSelected && (
                          <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
                        )}
                      </Pressable>
                    );
                  })
                )}

                <View style={styles.buttonRow}>
                  <Pressable
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setBookingStep('duration');
                    }}
                    style={[
                      styles.backStepButton,
                      { borderColor: isDark ? '#2E2E2E' : '#E5E5E5' },
                    ]}
                  >
                    <Ionicons name="arrow-back" size={18} color={colors.text} />
                    <Text style={[styles.backStepText, { color: colors.text }]}>Back</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      setBookingStep('confirm');
                    }}
                    style={[styles.nextButton, { backgroundColor: colors.primary, flex: 1 }]}
                  >
                    <Text style={styles.nextButtonText}>Continue</Text>
                    <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                  </Pressable>
                </View>
              </Animated.View>
            )}

            {/* Confirm Step */}
            {bookingStep === 'confirm' && (
              <Animated.View entering={FadeIn.duration(300)}>
                <Text style={[styles.stepTitle, { color: colors.text }]}>Confirm Booking</Text>
                <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>
                  Review your booking details
                </Text>

                <View
                  style={[
                    styles.confirmCard,
                    {
                      backgroundColor: isDark ? '#1F1F1F' : '#FFFFFF',
                      borderColor: isDark ? '#2E2E2E' : '#E5E5E5',
                    },
                  ]}
                >
                  <View style={styles.confirmRow}>
                    <Text style={[styles.confirmLabel, { color: colors.textSecondary }]}>
                      Location
                    </Text>
                    <Text style={[styles.confirmValue, { color: colors.text }]}>
                      {location.name}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.confirmDivider,
                      { backgroundColor: isDark ? '#2E2E2E' : '#F0F0F0' },
                    ]}
                  />

                  <View style={styles.confirmRow}>
                    <Text style={[styles.confirmLabel, { color: colors.textSecondary }]}>
                      Duration
                    </Text>
                    <Text style={[styles.confirmValue, { color: colors.text }]}>
                      {selectedDuration} {selectedDuration === 1 ? 'hour' : 'hours'}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.confirmDivider,
                      { backgroundColor: isDark ? '#2E2E2E' : '#F0F0F0' },
                    ]}
                  />

                  <View style={styles.confirmRow}>
                    <Text style={[styles.confirmLabel, { color: colors.textSecondary }]}>
                      Vehicle
                    </Text>
                    <Text style={[styles.confirmValue, { color: colors.text }]}>
                      {selectedVehicle
                        ? `${selectedVehicle.make} ${selectedVehicle.model} (${selectedVehicle.plate_number})`
                        : 'None selected'}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.confirmDivider,
                      { backgroundColor: isDark ? '#2E2E2E' : '#F0F0F0' },
                    ]}
                  />

                  <View style={styles.confirmRow}>
                    <Text style={[styles.confirmLabel, { color: colors.textSecondary }]}>
                      Rate
                    </Text>
                    <Text style={[styles.confirmValue, { color: colors.text }]}>
                      ${location.price_per_hour.toFixed(2)}/hr
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.confirmDivider,
                      { backgroundColor: isDark ? '#2E2E2E' : '#F0F0F0' },
                    ]}
                  />

                  <View style={styles.confirmRow}>
                    <Text style={[styles.totalLabel, { color: colors.text }]}>Total</Text>
                    <Text style={[styles.totalValue, { color: colors.primary }]}>
                      ${totalPrice.toFixed(2)}
                    </Text>
                  </View>
                </View>

                <View style={styles.buttonRow}>
                  <Pressable
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setBookingStep('vehicle');
                    }}
                    style={[
                      styles.backStepButton,
                      { borderColor: isDark ? '#2E2E2E' : '#E5E5E5' },
                    ]}
                  >
                    <Ionicons name="arrow-back" size={18} color={colors.text} />
                    <Text style={[styles.backStepText, { color: colors.text }]}>Back</Text>
                  </Pressable>
                  <AnimatedPressable
                    onPress={handleConfirmBooking}
                    disabled={bookingLoading}
                    style={({ pressed }) => [
                      styles.confirmButton,
                      {
                        backgroundColor: colors.primary,
                        flex: 1,
                        opacity: bookingLoading ? 0.7 : pressed ? 0.9 : 1,
                        transform: [{ scale: pressed ? 0.97 : 1 }],
                      },
                    ]}
                  >
                    {bookingLoading ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <>
                        <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                        <Text style={styles.confirmButtonText}>Confirm Booking</Text>
                      </>
                    )}
                  </AnimatedPressable>
                </View>
              </Animated.View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  errorText: {
    fontSize: Typography.body.fontSize,
    fontWeight: '500',
  },
  closeButton: {
    position: 'absolute',
    top: 56,
    left: Spacing.lg,
    zIndex: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: Spacing.xxl,
  },
  // Image
  imageContainer: {
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  imagePlaceholder: {
    fontSize: Typography.body.fontSize,
    fontWeight: '600',
  },
  // Main Info
  mainInfo: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    gap: Spacing.md,
  },
  nameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  nameSection: {
    flex: 1,
    marginRight: Spacing.md,
  },
  locationName: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  locationAddress: {
    fontSize: Typography.footnote.fontSize,
    marginTop: 4,
  },
  priceSection: {
    alignItems: 'flex-end',
  },
  priceValue: {
    fontSize: 28,
    fontWeight: '800',
  },
  priceLabel: {
    fontSize: Typography.footnote.fontSize,
    marginTop: -2,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  ratingValue: {
    fontSize: Typography.body.fontSize,
    fontWeight: '700',
  },
  reviewCount: {
    fontSize: Typography.footnote.fontSize,
  },
  // Availability
  availabilityCard: {
    marginHorizontal: Spacing.xl,
    marginTop: Spacing.lg,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    gap: Spacing.sm,
  },
  availabilityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  availabilityTitle: {
    fontSize: Typography.body.fontSize,
    fontWeight: '700',
  },
  availabilityCount: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '700',
  },
  availabilityBarBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  availabilityBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  // Sections
  section: {
    paddingHorizontal: Spacing.xl,
    marginTop: Spacing.xl,
  },
  sectionTitle: {
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
    marginBottom: Spacing.md,
  },
  // Features
  featuresGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  featureText: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '500',
    textTransform: 'capitalize',
  },
  // Hours
  hoursCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
  },
  hoursText: {
    fontSize: Typography.body.fontSize,
    fontWeight: '500',
  },
  // Description
  descriptionText: {
    fontSize: Typography.body.fontSize,
    lineHeight: 22,
  },
  // Reviews
  noReviews: {
    fontSize: Typography.footnote.fontSize,
    fontStyle: 'italic',
  },
  reviewCard: {
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    marginBottom: Spacing.sm,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  reviewAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  reviewHeaderText: {
    flex: 1,
    gap: 2,
  },
  reviewerName: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '600',
  },
  reviewDate: {
    fontSize: 11,
  },
  reviewComment: {
    fontSize: Typography.footnote.fontSize,
    lineHeight: 20,
  },
  // Book Button
  bookButtonContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl,
    borderTopWidth: 0.5,
  },
  bookButtonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bookPriceLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  bookPrice: {
    fontSize: 22,
    fontWeight: '800',
  },
  bookPriceHr: {
    fontSize: 14,
    fontWeight: '500',
  },
  bookButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
  },
  bookButtonText: {
    color: '#FFFFFF',
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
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
    paddingBottom: Spacing.xxl,
  },
  stepsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.xl,
    paddingBottom: Spacing.lg,
    paddingHorizontal: Spacing.xl,
  },
  stepItem: {
    alignItems: 'center',
    gap: 4,
  },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  stepTitle: {
    fontSize: Typography.title1.fontSize,
    fontWeight: '700',
    marginBottom: 4,
  },
  stepSubtitle: {
    fontSize: Typography.footnote.fontSize,
    marginBottom: Spacing.lg,
  },
  // Duration
  durationGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  durationOption: {
    width: (SCREEN_WIDTH - Spacing.xl * 2 - Spacing.sm) / 2,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    alignItems: 'center',
  },
  durationText: {
    fontSize: Typography.body.fontSize,
    fontWeight: '700',
  },
  durationPrice: {
    fontSize: Typography.footnote.fontSize,
    marginTop: 2,
  },
  // Vehicle
  vehicleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1.5,
    marginBottom: Spacing.sm,
  },
  vehicleOptionIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  vehicleOptionInfo: {
    flex: 1,
  },
  vehicleOptionName: {
    fontSize: Typography.body.fontSize,
    fontWeight: '700',
  },
  vehicleOptionPlate: {
    fontSize: Typography.caption1.fontSize,
    marginTop: 2,
  },
  noVehicles: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.xl,
  },
  noVehiclesText: {
    fontSize: Typography.footnote.fontSize,
    textAlign: 'center',
  },
  // Confirm
  confirmCard: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    padding: Spacing.md,
    marginBottom: Spacing.xl,
  },
  confirmRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  confirmLabel: {
    fontSize: Typography.footnote.fontSize,
  },
  confirmValue: {
    fontSize: Typography.footnote.fontSize,
    fontWeight: '600',
    textAlign: 'right',
    flex: 1,
    marginLeft: Spacing.md,
  },
  confirmDivider: {
    height: 1,
  },
  totalLabel: {
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },
  totalValue: {
    fontSize: Typography.title1.fontSize,
    fontWeight: '800',
  },
  // Buttons
  buttonRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.lg,
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    height: 56,
    borderRadius: BorderRadius.lg,
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },
  backStepButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    height: 56,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
  },
  backStepText: {
    fontSize: Typography.body.fontSize,
    fontWeight: '600',
  },
  confirmButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    height: 56,
    borderRadius: BorderRadius.lg,
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontSize: Typography.title3.fontSize,
    fontWeight: '700',
  },
});
