import React, { useRef, useEffect } from 'react';
import { View, TouchableOpacity, Text, StyleSheet, Animated, Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const T = {
  bg: '#0D0604',
  accent: '#D95315',
  accentFaint: 'rgba(217, 83, 21, 0.15)',
  ink: '#FFFFFF',
  inkMid: '#A1A1AA',
  inkFaint: '#8A7A70',
  border: 'rgba(255,255,255,0.08)',
};

const ALLOWED_TABS = ['home', 'bookings', 'summary', 'medicines', 'profile'];

function TabBarItem({ route, isFocused, label, onPress }: any) {
  const scale = useRef(new Animated.Value(isFocused ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(scale, {
      toValue: isFocused ? 1 : 0,
      useNativeDriver: true,
      tension: 60,
      friction: 8,
    }).start();
  }, [isFocused]);

  let iconName: any = 'home-outline';
  if (route.name === 'home') iconName = isFocused ? 'home' : 'home-outline';
  else if (route.name === 'bookings') iconName = isFocused ? 'calendar' : 'calendar-outline';
  else if (route.name === 'summary') iconName = isFocused ? 'document-text' : 'document-text-outline';
  else if (route.name === 'medicines') iconName = isFocused ? 'medkit' : 'medkit-outline';
  else if (route.name === 'profile') iconName = isFocused ? 'person' : 'person-outline';

  // Animate icon up and text appearing
  const translateY = scale.interpolate({
    inputRange: [0, 1],
    outputRange: [8, -2],
  });

  const textOpacity = scale.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 0, 1],
  });

  const activePillScale = scale.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, 1],
  });

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}}
      onPress={onPress}
      style={styles.tabItem}
      activeOpacity={0.7}
    >
      <Animated.View style={{ alignItems: 'center', transform: [{ translateY }] }}>
        <View style={styles.iconContainer}>
          <Animated.View 
            style={[
              StyleSheet.absoluteFillObject, 
              { 
                backgroundColor: isFocused ? T.accentFaint : 'transparent',
                borderRadius: 16,
                transform: [{ scale: activePillScale }],
                opacity: scale
              }
            ]} 
          />
          <Ionicons name={iconName} size={22} color={isFocused ? T.accent : T.inkFaint} />
        </View>

        <Animated.View style={{ opacity: textOpacity, transform: [{ scale }], position: 'absolute', bottom: -14 }}>
          <Text style={[styles.tabLabel, { color: T.accent }]}>
            {label}
          </Text>
        </Animated.View>
      </Animated.View>
    </TouchableOpacity>
  );
}

function CustomTabBar({ state, descriptors, navigation }: any) {
  const currentRouteName = state.routes[state.index].name;
  const insets = useSafeAreaInsets();
  const bottomOffset = Platform.OS === 'ios' ? Math.max(insets.bottom + 8, 24) : Math.max(insets.bottom + 16, 16);
  
  if (!ALLOWED_TABS.includes(currentRouteName)) {
    return null; // Hide the tab bar completely on sub-screens
  }

  return (
    <View style={[styles.tabBarContainer, { bottom: bottomOffset }]}>
      <BlurView
        intensity={85}
        tint="dark"
        style={styles.blurView}
      >
        {state.routes.map((route: any, index: number) => {
          const { options } = descriptors[route.key];
          
          if (!ALLOWED_TABS.includes(route.name)) return null;

          let label =
            options.tabBarLabel !== undefined
              ? options.tabBarLabel
              : options.title !== undefined
              ? options.title
              : route.name;
              
          if (route.name === 'summary') label = 'Prescriptions';

          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <TabBarItem 
              key={route.key}
              route={route}
              isFocused={isFocused}
              label={label}
              onPress={onPress}
            />
          );
        })}
      </BlurView>
    </View>
  );
}

export default function UserLayout() {
  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Home' }} />
      <Tabs.Screen name="bookings" options={{ title: 'Bookings' }} />
      <Tabs.Screen name="summary" options={{ title: 'Prescriptions' }} />
      <Tabs.Screen name="medicines" options={{ title: 'Medicines' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />

      {/* Hide all other screens from the tab bar but keep them in the routing stack */}
      <Tabs.Screen name="doctor-profile" options={{ href: null }} />
      <Tabs.Screen name="book-appointment" options={{ href: null }} />
      <Tabs.Screen name="payments" options={{ href: null }} />
      <Tabs.Screen name="search" options={{ href: null }} />
      <Tabs.Screen name="emergency" options={{ href: null }} />
      <Tabs.Screen name="hospital-profile" options={{ href: null }} />
      <Tabs.Screen name="reminders" options={{ href: null }} />
      <Tabs.Screen name="lab-tests" options={{ href: null }} />
      <Tabs.Screen name="medicines_new" options={{ href: null }} />
      <Tabs.Screen name="products/[id]" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBarContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: 68,
    borderRadius: 34,
    overflow: 'hidden',
    backgroundColor: 'rgba(13, 6, 4, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 12,
  },
  blurView: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  iconContainer: {
    width: 48,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
    width: 80,
  },
});
