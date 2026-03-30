import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

const T = {
  bg: '#0D0604', surface: 'rgba(255,255,255,0.05)', surfaceAlt: 'rgba(255,255,255,0.02)',
  accent: '#A78BFA', accentFaint: 'rgba(167,139,250,0.12)',
  ink: '#FFFFFF', inkMid: '#A1A1AA', inkFaint: '#8A7A70',
  border: 'rgba(255,255,255,0.08)', borderStrong: 'rgba(255,255,255,0.15)',
  green: '#10B981', greenFaint: 'rgba(16,185,129,0.12)',
  error: '#F87171', errorFaint: 'rgba(248,113,113,0.12)',
};

export default function CompounderProfile() {
  const { user, logout } = useAuth();
  const [compData, setCompData] = useState<any>(null);
  const [labData, setLabData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.uid) return;
    (async () => {
      const compSnap = await getDoc(doc(db, 'compounders', user.uid));
      if (compSnap.exists()) {
        const data = compSnap.data();
        setCompData(data);
        if (data.linkedLabId) {
          const labSnap = await getDoc(doc(db, 'labs', data.linkedLabId));
          if (labSnap.exists()) setLabData(labSnap.data());
        }
      }
      setLoading(false);
    })();
  }, [user?.uid]);

  if (loading) {
    return <View style={[s.container, { justifyContent: 'center', alignItems: 'center' }]}><ActivityIndicator size="large" color={T.accent} /></View>;
  }

  const infoRows = [
    { icon: 'mail-outline', label: 'Email', value: compData?.email || user?.email || 'Not set' },
    { icon: 'call-outline', label: 'Phone', value: compData?.phone || 'Not set' },
    { icon: 'id-card-outline', label: 'Role', value: 'Field Compounder' },
  ];

  return (
    <SafeAreaView style={s.container}>
      <View style={s.header}>
        <Text style={s.headerTitle}>Profile</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 24, paddingBottom: 120 }}>
        {/* ─── Profile Card ─── */}
        <View style={s.profileCard}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{(compData?.name || 'C')[0].toUpperCase()}</Text>
          </View>
          <Text style={s.profileName}>{compData?.name || 'Compounder'}</Text>
          <View style={s.roleBadge}>
            <Ionicons name="fitness-outline" size={12} color={T.accent} />
            <Text style={s.roleText}>Field Agent</Text>
          </View>
        </View>

        {/* ─── Info Card ─── */}
        <View style={s.card}>
          <Text style={s.cardHead}>PERSONAL INFO</Text>
          {infoRows.map((row, i) => (
            <View key={i} style={[s.infoRow, i === infoRows.length - 1 && { borderBottomWidth: 0 }]}>
              <View style={s.infoIcon}><Ionicons name={row.icon as any} size={16} color={T.inkFaint} /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.infoLabel}>{row.label}</Text>
                <Text style={s.infoValue}>{row.value}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* ─── Linked Lab ─── */}
        <View style={s.card}>
          <Text style={s.cardHead}>LINKED LAB</Text>
          {labData ? (
            <View style={s.labCard}>
              <View style={s.labIcon}><Ionicons name="flask" size={22} color={T.green} /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.labName}>{labData.name}</Text>
                <Text style={s.labMeta}>{labData.city} · {labData.address}</Text>
              </View>
              <View style={[s.connBadge, { backgroundColor: T.greenFaint }]}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: T.green }} />
                <Text style={{ fontSize: 10, fontWeight: '700', color: T.green }}>Linked</Text>
              </View>
            </View>
          ) : (
            <View style={s.noLab}>
              <View style={s.noLabIcon}><Ionicons name="link-outline" size={24} color={T.border} /></View>
              <Text style={{ color: T.inkMid, fontSize: 14, fontWeight: '600', marginTop: 12 }}>Not linked yet</Text>
              <Text style={s.noLabSub}>Ask your lab admin to link you, or signup with their Lab ID</Text>
            </View>
          )}
        </View>

        {/* ─── Logout ─── */}
        <TouchableOpacity style={s.logoutBtn} onPress={() => Alert.alert('Logout', 'Are you sure?', [{ text: 'Cancel' }, { text: 'Logout', onPress: logout, style: 'destructive' }])}>
          <Ionicons name="log-out-outline" size={20} color={T.error} />
          <Text style={{ color: T.error, fontWeight: '700', fontSize: 15 }}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },
  header: { paddingHorizontal: 24, paddingVertical: 12 },
  headerTitle: { fontSize: 24, fontWeight: '900', color: T.ink, letterSpacing: -0.3 },

  profileCard: {
    alignItems: 'center', backgroundColor: T.surface, borderRadius: 24, padding: 28, marginBottom: 16,
    borderWidth: 1, borderColor: T.border,
  },
  avatar: {
    width: 88, height: 88, borderRadius: 28, backgroundColor: T.accentFaint,
    justifyContent: 'center', alignItems: 'center', marginBottom: 14,
    borderWidth: 2, borderColor: T.accent + '40',
  },
  avatarText: { fontSize: 36, fontWeight: '900', color: T.accent },
  profileName: { fontSize: 24, fontWeight: '900', color: T.ink, letterSpacing: -0.3 },
  roleBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8,
    paddingHorizontal: 14, paddingVertical: 6, borderRadius: 10, backgroundColor: T.accentFaint,
  },
  roleText: { fontSize: 12, fontWeight: '700', color: T.accent },

  card: {
    backgroundColor: T.surface, borderRadius: 20, padding: 18, marginBottom: 16,
    borderWidth: 1, borderColor: T.border,
  },
  cardHead: { fontSize: 11, fontWeight: '700', color: T.inkFaint, letterSpacing: 1.5, marginBottom: 14 },

  infoRow: {
    flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: T.border,
  },
  infoIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: T.surfaceAlt, justifyContent: 'center', alignItems: 'center' },
  infoLabel: { fontSize: 11, fontWeight: '600', color: T.inkFaint, letterSpacing: 0.3 },
  infoValue: { fontSize: 15, fontWeight: '600', color: T.ink, marginTop: 2 },

  labCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14,
    backgroundColor: T.surfaceAlt, borderRadius: 16, borderWidth: 1, borderColor: T.border,
  },
  labIcon: {
    width: 48, height: 48, borderRadius: 16, backgroundColor: T.greenFaint,
    justifyContent: 'center', alignItems: 'center',
  },
  labName: { fontSize: 16, fontWeight: '700', color: T.ink },
  labMeta: { fontSize: 12, color: T.inkFaint, marginTop: 2, textTransform: 'capitalize' },
  connBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8 },

  noLab: { alignItems: 'center', paddingVertical: 24 },
  noLabIcon: { width: 56, height: 56, borderRadius: 18, backgroundColor: T.surfaceAlt, justifyContent: 'center', alignItems: 'center' },
  noLabSub: { color: T.inkFaint, fontSize: 12, marginTop: 6, textAlign: 'center', lineHeight: 18, paddingHorizontal: 10 },

  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 16, backgroundColor: T.errorFaint, borderRadius: 16, marginTop: 8,
    borderWidth: 1, borderColor: 'rgba(248,113,113,0.15)',
  },
});
