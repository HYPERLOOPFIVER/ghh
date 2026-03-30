import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  StatusBar, ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../../context/AuthContext';

const C = {
  bg:'#0B0B0C', surface:'#131315', card:'#1A1A1E',
  border:'rgba(255,255,255,0.07)', accent:'#dab76e', accentFaded:'rgba(218,183,110,0.13)',
  purple:'#A246A5', purpleFaded:'rgba(162,70,165,0.13)',
  green:'#34D399', greenFaded:'rgba(52,211,153,0.13)',
  amber:'#FBBF24', amberFaded:'rgba(251,191,36,0.13)',
  red:'#F87171',
  text:'#F5F0E8', textSub:'rgba(245,240,232,0.55)', textMuted:'rgba(245,240,232,0.30)',
};

export default function ShopDashboardTab() {
  const { user, effectiveDoctorId } = useAuth();
  const router = useRouter();
  const [shop,    setShop]    = useState<any>(null);
  const [orders,  setOrders]  = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async () => {
    const doctorId = effectiveDoctorId || user?.uid;
    if (!doctorId) return;
    try {
      const shopSnap = await getDocs(query(collection(db, 'shops'), where('doctorId', '==', doctorId)));
      if (shopSnap.empty) { router.replace('/(doctor)/shop-register'); return; }
      const shopD = shopSnap.docs[0].data() as any;
      setShop(shopD);

      const ordersSnap = await getDocs(query(collection(db, 'orders'), where('shopId', '==', shopD.shopId)));
      setOrders(ordersSnap.docs.map(d => d.data()));
    } catch (e) { console.error(e); }
    finally { setLoading(false); setRefreshing(false); }
  };

  useFocusEffect(useCallback(() => { setLoading(true); fetchData(); }, [user?.uid, effectiveDoctorId]));

  if (loading) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', alignItems: 'center' }} edges={['top']}>
      <ActivityIndicator size="large" color={C.accent} />
    </SafeAreaView>
  );

  const pending   = orders.filter(o => o.status === 'pending').length;
  const delivered = orders.filter(o => o.status === 'delivered').length;
  const revenue   = orders.filter(o => o.status === 'delivered').reduce((s, o) => s + (o.totalAmount || 0), 0);
  const today     = orders.filter(o => {
    const d = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt?.seconds * 1000);
    return d?.toDateString() === new Date().toDateString();
  }).length;

  return (
    <SafeAreaView style={S.root} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(); }} tintColor={C.accent} />}
      >
        {/* Shop ID Card */}
        <View style={S.shopCard}>
          <View style={S.shopIcon}>
            <Ionicons name="storefront" size={24} color={C.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={S.shopName}>{shop?.shopName}</Text>
            <View style={S.statusRow}>
              <View style={S.statusDot} />
              <Text style={S.statusText}>Active · {shop?.shopId}</Text>
            </View>
          </View>
        </View>

        {/* Stats */}
        <Text style={S.sectionTitle}>Overview</Text>
        <View style={S.statsGrid}>
          <StatCard icon="time-outline"      label="Pending Orders" value={pending}   color={C.amber} />
          <StatCard icon="calendar-outline"  label="Today's Orders" value={today}     color={C.accent} />
          <StatCard icon="checkbox-outline"  label="Delivered"      value={delivered} color={C.green} />
          <StatCard icon="wallet-outline"    label="Revenue"        value={`₹${revenue}`} color={C.purple} />
        </View>

        {/* Quick Actions */}
        <Text style={S.sectionTitle}>Manage</Text>
        <View style={S.actionsGrid}>
          <TouchableOpacity style={[S.action, { borderColor: C.accent + '40' }]}
            onPress={() => router.push('/(shop)/orders')} activeOpacity={0.82}>
            <View style={[S.actionIcon, { backgroundColor: C.accentFaded }]}>
              <Ionicons name="receipt-outline" size={22} color={C.accent} />
            </View>
            <Text style={[S.actionTitle, { color: C.accent }]}>Orders</Text>
            {pending > 0 && <View style={S.urgentBadge}><Text style={S.urgentText}>{pending} pending</Text></View>}
          </TouchableOpacity>

          <TouchableOpacity style={[S.action, { borderColor: C.purple + '40' }]}
            onPress={() => router.push('/(shop)/products')} activeOpacity={0.82}>
            <View style={[S.actionIcon, { backgroundColor: C.purpleFaded }]}>
              <Ionicons name="cube-outline" size={22} color={C.purple} />
            </View>
            <Text style={[S.actionTitle, { color: C.purple }]}>Products</Text>
            <Text style={S.actionSub}>Add & manage inventory</Text>
          </TouchableOpacity>
        </View>

        {/* Team */}
        <Text style={S.sectionTitle}>Team</Text>
        <View style={S.teamCard}>
          {(shop?.staff || []).length === 0 ? (
            <Text style={S.teamEmpty}>No team members added yet.</Text>
          ) : (shop?.staff || []).map((m: any, i: number) => (
            <View key={i} style={[S.teamRow, i > 0 && { borderTopWidth: 1, borderTopColor: C.border }]}>
              <View style={[S.teamAvatar, { backgroundColor: m.role === 'manager' ? C.purpleFaded : C.accentFaded }]}>
                <Ionicons name={m.role === 'manager' ? 'shield-outline' : 'person-outline'} size={16}
                  color={m.role === 'manager' ? C.purple : C.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={S.teamName}>{m.name}</Text>
                <Text style={S.teamEmail}>{m.email}</Text>
              </View>
              <Text style={[S.teamRole, { color: m.role === 'manager' ? C.purple : C.accent }]}>
                {m.role === 'manager' ? 'Manager' : 'Staff'}
              </Text>
            </View>
          ))}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({ icon, label, value, color }: any) {
  return (
    <View style={[SC.card, { borderColor: color + '30' }]}>
      <View style={[SC.icon, { backgroundColor: color + '15' }]}>
        <Ionicons name={icon} size={15} color={color} />
      </View>
      <Text style={[SC.val, { color }]}>{value}</Text>
      <Text style={SC.label}>{label}</Text>
    </View>
  );
}
const SC = StyleSheet.create({
  card:  { flex: 1, backgroundColor: C.card, borderRadius: 14, padding: 12, borderWidth: 1, gap: 3, minWidth: '48%' },
  icon:  { width: 30, height: 30, borderRadius: 9, justifyContent: 'center', alignItems: 'center', marginBottom: 2 },
  val:   { fontSize: 18, fontWeight: '900' },
  label: { fontSize: 11, color: C.textMuted, fontWeight: '600' },
});

const S = StyleSheet.create({
  root:        { flex: 1, backgroundColor: C.bg },
  shopCard:    { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderRadius: 18, padding: 16, marginBottom: 22, borderWidth: 1, borderColor: C.accent + '30' },
  shopIcon:    { width: 50, height: 50, borderRadius: 25, backgroundColor: C.accentFaded, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: C.accent + '40' },
  shopName:    { fontSize: 16, fontWeight: '800', color: C.text },
  statusRow:   { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  statusDot:   { width: 7, height: 7, borderRadius: 4, backgroundColor: C.green },
  statusText:  { fontSize: 12, color: C.green, fontWeight: '600' },
  sectionTitle:{ fontSize: 14, fontWeight: '800', color: C.textSub, marginBottom: 12, letterSpacing: 0.5, textTransform: 'uppercase' },
  statsGrid:   { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24 },
  actionsGrid: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  action:      { flex: 1, backgroundColor: C.card, borderRadius: 16, padding: 16, borderWidth: 1, alignItems: 'center', gap: 6 },
  actionIcon:  { width: 50, height: 50, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
  actionTitle: { fontSize: 14, fontWeight: '800' },
  actionSub:   { fontSize: 11, color: C.textMuted, textAlign: 'center' },
  urgentBadge: { backgroundColor: C.amberFaded, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  urgentText:  { fontSize: 11, color: C.amber, fontWeight: '700' },
  teamCard:    { backgroundColor: C.card, borderRadius: 16, paddingHorizontal: 16, borderWidth: 1, borderColor: C.border },
  teamRow:     { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  teamAvatar:  { width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },
  teamName:    { fontSize: 13, fontWeight: '700', color: C.text },
  teamEmail:   { fontSize: 11, color: C.textMuted, marginTop: 2 },
  teamRole:    { fontSize: 12, fontWeight: '700' },
  teamEmpty:   { paddingVertical: 24, textAlign: 'center', color: C.textMuted, fontSize: 13 },
});
