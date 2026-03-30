import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'expo-router';

const C = {
  bg: '#0B0B0C', surface: '#131315', card: '#1A1A1E',
  border: 'rgba(255,255,255,0.07)', accent: '#dab76e',
  red: '#F87171', redFaded: 'rgba(248,113,113,0.13)',
  text: '#F5F0E8', textSub: 'rgba(245,240,232,0.55)', textMuted: 'rgba(245,240,232,0.30)',
};

export default function ShopSettings() {
  const { user, logout } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        }
      },
    ]);
  };

  return (
    <SafeAreaView style={S.root} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <Text style={S.title}>Settings</Text>

        <View style={S.card}>
          <View style={S.avatar}>
            <Text style={S.avatarText}>{((user as any)?.name || 'S')[0].toUpperCase()}</Text>
          </View>
          <Text style={S.name}>{(user as any)?.name}</Text>
          <Text style={S.email}>{user?.email}</Text>
          <View style={S.badge}>
            <Text style={S.badgeText}>Staff Account</Text>
          </View>
        </View>

        <Text style={S.sectionTitle}>Account Actions</Text>
        <TouchableOpacity style={S.logoutBtn} onPress={handleLogout} activeOpacity={0.8}>
          <View style={S.logoutIconWrap}>
            <Ionicons name="log-out-outline" size={20} color={C.red} />
          </View>
          <Text style={S.logoutText}>Sign Out of Zeyphra Health</Text>
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
}

const S = StyleSheet.create({
  root:        { flex: 1, backgroundColor: C.bg },
  title:       { fontSize: 26, fontWeight: '900', color: C.text, marginBottom: 24, letterSpacing: -0.5 },
  card:        { backgroundColor: C.card, borderRadius: 18, padding: 24, alignItems: 'center', marginBottom: 32, borderWidth: 1, borderColor: C.border },
  avatar:      { width: 64, height: 64, borderRadius: 32, backgroundColor: C.surface, justifyContent: 'center', alignItems: 'center', marginBottom: 16, borderWidth: 1, borderColor: C.border },
  avatarText:  { fontSize: 28, fontWeight: '900', color: C.accent },
  name:        { fontSize: 18, fontWeight: '800', color: C.text },
  email:       { fontSize: 13, color: C.textMuted, marginTop: 4 },
  badge:       { marginTop: 16, backgroundColor: C.accent + '20', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: C.accent + '40' },
  badgeText:   { fontSize: 12, color: C.accent, fontWeight: '700' },
  sectionTitle:{ fontSize: 13, fontWeight: '800', color: C.textSub, marginBottom: 12, letterSpacing: 0.5, textTransform: 'uppercase' },
  logoutBtn:   { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: C.red + '40' },
  logoutIconWrap:{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.redFaded, justifyContent: 'center', alignItems: 'center' },
  logoutText:  { fontSize: 15, fontWeight: '700', color: C.red },
});
