import React, { useEffect } from 'react';
import { View, Pressable, Text, StyleSheet, useColorScheme } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  FadeIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Colors, TabColors, Springs } from '../../constants/theme';

const TABS = [
  { name: 'index', label: 'Park', icon: 'car-outline' as const, iconActive: 'car' as const, color: TabColors.park },
  { name: 'history', label: 'History', icon: 'time-outline' as const, iconActive: 'time' as const, color: TabColors.history },
  { name: 'profile', label: 'Profile', icon: 'person-outline' as const, iconActive: 'person' as const, color: TabColors.profile },
];

interface TabBarProps {
  state: any;
  descriptors: any;
  navigation: any;
}

function TabItem({
  tab,
  isFocused,
  onPress,
  onLongPress,
}: {
  tab: (typeof TABS)[number];
  isFocused: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;

  const scale = useSharedValue(1);
  const dotOpacity = useSharedValue(isFocused ? 1 : 0);
  const dotScale = useSharedValue(isFocused ? 1 : 0);
  const iconScale = useSharedValue(isFocused ? 1.1 : 1);

  useEffect(() => {
    dotOpacity.value = withSpring(isFocused ? 1 : 0, Springs.button);
    dotScale.value = withSpring(isFocused ? 1 : 0, Springs.button);
    iconScale.value = withSpring(isFocused ? 1.1 : 1, Springs.button);
  }, [isFocused]);

  const animatedIconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: iconScale.value }],
  }));

  const animatedDotStyle = useAnimatedStyle(() => ({
    opacity: dotOpacity.value,
    transform: [{ scale: dotScale.value }],
  }));

  const animatedContainerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.9, Springs.button);
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, Springs.button);
  };

  const iconColor = isFocused ? tab.color : colors.textSecondary;
  const iconName = isFocused ? tab.iconActive : tab.icon;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={styles.tabItem}
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}}
      accessibilityLabel={tab.label}
    >
      <Animated.View style={[styles.tabItemInner, animatedContainerStyle]}>
        <Animated.View style={animatedIconStyle}>
          <Ionicons name={iconName} size={28} color={iconColor} strokeWidth={isFocused ? 2.5 : 1.8} />
        </Animated.View>
        <Text
          style={[
            styles.tabLabel,
            { color: isFocused ? tab.color : colors.textSecondary },
            isFocused && styles.tabLabelActive,
          ]}
        >
          {tab.label}
        </Text>
        <Animated.View
          style={[
            styles.dot,
            { backgroundColor: tab.color },
            animatedDotStyle,
          ]}
        />
      </Animated.View>
    </Pressable>
  );
}

export function TabBar({ state, descriptors, navigation }: TabBarProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;
  const insets = useSafeAreaInsets();

  return (
    <Animated.View
      entering={FadeIn.duration(300)}
      style={[
        styles.container,
        {
          backgroundColor: isDark ? 'rgba(10, 10, 10, 0.97)' : 'rgba(255, 255, 255, 0.97)',
          borderTopColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      {state.routes.map((route: any, index: number) => {
        const tab = TABS.find((t) => t.name === route.name);
        if (!tab) return null;

        const isFocused = state.index === index;

        const onPress = () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        const onLongPress = () => {
          navigation.emit({ type: 'tabLongPress', target: route.key });
        };

        return (
          <TabItem
            key={route.key}
            tab={tab}
            isFocused={isFocused}
            onPress={onPress}
            onLongPress={onLongPress}
          />
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderTopWidth: 0.5,
    paddingTop: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
  },
  tabItemInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 2,
  },
  tabLabelActive: {
    fontWeight: '700',
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 3,
  },
});
