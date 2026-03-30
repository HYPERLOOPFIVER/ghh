import React from 'react';
import { View, TouchableOpacity, Text, StyleSheet, Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const T = {
  bg:         '#0D0604',
  accent:     '#A78BFA',
  accentFaint:'rgba(167, 139, 250, 0.12)',
  ink:        '#FFFFFF',
  inkFaint:   '#8A7A70',
  border:     'rgba(255,255,255,0.06)',
};

const TABS = [
  { name: 'dashboard', label: 'Tasks',   iconOn: 'fitness',  iconOff: 'fitness-outline' },
  { name: 'profile',   label: 'Profile', iconOn: 'person',   iconOff: 'person-outline' },
];

function CustomTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const currentRoute = state.routes[state.index]?.name;
  const bottomOffset = Platform.OS === 'ios' ? Math.max(insets.bottom + 8, 24) : Math.max(insets.bottom + 16, 16);

  if (!TABS.find(t => t.name === currentRoute)) return null;

  return (
    <View style={[styles.container, { bottom: bottomOffset }]}>
      <BlurView intensity={90} tint="dark" style={styles.blur}>
        {state.routes.map((route: any, index: number) => {
          const tab = TABS.find(t => t.name === route.name);
          if (!tab) return null;
          const focused = state.index === index;
          return (
            <TouchableOpacity key={route.key} style={styles.tab}
              onPress={() => { if (!focused) navigation.navigate(route.name); }} activeOpacity={0.7}>
              <View style={[styles.iconWrap, focused && { backgroundColor: T.accentFaint }]}>
                <Ionicons name={(focused ? tab.iconOn : tab.iconOff) as any} size={20} color={focused ? T.accent : T.inkFaint} />
              </View>
              <Text style={[styles.label, { color: focused ? T.accent : T.inkFaint }]}>{tab.label}</Text>
              {focused && <View style={[styles.dot, { backgroundColor: T.accent }]} />}
            </TouchableOpacity>
          );
        })}
      </BlurView>
    </View>
  );
}

export default function CompounderLayout() {
  return (
    <Tabs tabBar={(props) => <CustomTabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="dashboard" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute', left: 20, right: 20, height: 70, borderRadius: 35,
    overflow: 'hidden', backgroundColor: 'rgba(13, 6, 4, 0.55)',
    borderWidth: 1, borderColor: T.border,
    shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.4, shadowRadius: 20, elevation: 15,
  },
  blur: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 16 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', height: '100%' },
  iconWrap: { width: 44, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 15 },
  label: { fontSize: 10, fontWeight: '700', marginTop: 3, letterSpacing: 0.3 },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: 3 },
});
