import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  StatusBar, ActivityIndicator, RefreshControl, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { collection, query, where, getDocs, doc, updateDoc, Timestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../../context/AuthContext';

const C = {
  bg: '#0B0B0C', surface: '#131315', card: '#1A1A1E', cardRaised: '#222228',
  border: 'rgba(255,255,255,0.07)', accent: '#dab76e', accentFaded: 'rgba(218,183,110,0.13)',
  purple: '#A246A5', purpleFaded: 'rgba(162,70,165,0.13)',
  green: '#34D399', greenFaded: 'rgba(52,211,153,0.13)',
  amber: '#FBBF24', amberFaded: 'rgba(251,191,36,0.13)',
  red: '#F87171', redFaded: 'rgba(248,113,113,0.13)',
  text: '#F5F0E8', textSub: 'rgba(245,240,232,0.55)', textMuted: 'rgba(245,240,232,0.30)',
};

const STATUS_CFG: Record<string, { color: string; faded: string; label: string; icon: string }> = {
  pending:   { color: C.amber,  faded: C.amberFaded,  label: 'Pending',   icon: 'time-outline' },
  confirmed: { color: C.green,  faded: C.greenFaded,  label: 'Confirmed', icon: 'checkmark-circle-outline' },
  shipped:   { color: C.purple, faded: C.purpleFaded, label: 'Shipped',   icon: 'car-outline' },
  delivered: { color: C.green,  faded: C.greenFaded,  label: 'Delivered', icon: 'checkbox-outline' },
  cancelled: { color: C.red,    faded: C.redFaded,    label: 'Cancelled', icon: 'close-circle-outline' },
};
const getStatus = (s?: string) => STATUS_CFG[s || ''] || { color: C.textMuted, faded: C.card, label: 'Unknown', icon: 'help-circle-outline' };

type Order = {
  id: string; customerName: string; customerPhone?: string;
  items: { name: string; qty: number; price: number }[];
  totalAmount: number; status: string; createdAt: any; shopId: string;
};

const toDate = (v: any) => {
  if (!v) return null;
  if (v?.toDate) return v.toDate();
  if (v?.seconds) return new Date(v.seconds * 1000);
  return new Date(v);
};

export default function ShopOrders() {
  const { user, effectiveDoctorId } = useAuth();
  const router = useRouter();
  const [orders, setOrders]     = useState<Order[]>([]);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'confirmed' | 'shipped' | 'delivered'>('pending');
  const [shopId, setShopId]     = useState<string | null>(null);

  const fetchData = async () => {
    const doctorId = effectiveDoctorId || user?.uid;
    if (!doctorId) return;
    try {
      // Get shop
      const shopSnap = await getDocs(query(collection(db, 'shops'), where('doctorId', '==', doctorId)));
      if (shopSnap.empty) { router.replace('/(doctor)/shop-register'); return; }
      const sid = shopSnap.docs[0].data().shopId as string;
      setShopId(sid);

      // Get orders
      const ordersSnap = await getDocs(query(collection(db, 'orders'), where('shopId', '==', sid)));
      const list = ordersSnap.docs.map(d => ({ id: d.id, ...d.data() } as Order));
      list.sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0));
      setOrders(list);
    } catch (e) { console.error(e); }
    finally { setLoading(false); setRefreshing(false); }
  };

  useFocusEffect(useCallback(() => { setLoading(true); fetchData(); }, [user?.uid, effectiveDoctorId]));

  const updateStatus = async (order: Order, newStatus: string) => {
    try {
      await updateDoc(doc(db, 'orders', order.id), { status: newStatus, updatedAt: Timestamp.now() });
      setOrders(prev => prev.map(o => o.id === order.id ? { ...o, status: newStatus } : o));
    } catch (e: any) { Alert.alert('Error', e.message); }
  };

  const TABS = [
    { key: 'pending', label: 'Pending' },
    { key: 'confirmed', label: 'Confirmed' },
    { key: 'shipped', label: 'Shipped' },
    { key: 'delivered', label: 'Done' },
    { key: 'all', label: 'All' },
  ] as const;

  const filtered = activeTab === 'all' ? orders : orders.filter(o => o.status === activeTab);

  const stats = {
    pending:   orders.filter(o => o.status === 'pending').length,
    today:     orders.filter(o => { const d = toDate(o.createdAt); return d?.toDateString() === new Date().toDateString(); }).length,
    revenue:   orders.filter(o => o.status === 'delivered').reduce((s, o) => s + (o.totalAmount || 0), 0),
  };

  return (
    <SafeAreaView style={S.root} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      {/* Header */}
      <View style={S.header}>
        <View>
          <Text style={S.title}>Orders</Text>
          <Text style={S.subtitle}>{orders.length} total · Shop {shopId}</Text>
        </View>
        <View style={S.liveBadge}>
          <View style={S.liveDot} />
          <Text style={S.liveText}>LIVE</Text>
        </View>
      </View>

      {/* Stats */}
      <View style={S.statsRow}>
        <StatCard label="Pending" value={stats.pending} color={C.amber} icon="time-outline" />
        <StatCard label="Today" value={stats.today} color={C.accent} icon="calendar-outline" />
        <StatCard label="Revenue" value={`₹${stats.revenue}`} color={C.green} icon="wallet-outline" />
      </View>

      {/* Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        style={{ maxHeight: 48 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: 'center' }}>
        {TABS.map(t => (
          <TouchableOpacity
            key={t.key}
            style={[S.tab, activeTab === t.key && S.tabActive]}
            onPress={() => setActiveTab(t.key)}
          >
            <Text style={[S.tabText, activeTab === t.key && S.tabTextActive]}>{t.label}</Text>
            {t.key !== 'all' && (
              <View style={[S.tabBadge, activeTab === t.key && S.tabBadgeActive]}>
                <Text style={[S.tabBadgeText, activeTab === t.key && S.tabBadgeTextActive]}>
                  {orders.filter(o => o.status === t.key).length}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={C.accent} />
          <Text style={{ color: C.textMuted, marginTop: 12 }}>Loading orders…</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(); }} tintColor={C.accent} />}
        >
          {filtered.length === 0 ? (
            <View style={S.empty}>
              <Ionicons name="receipt-outline" size={40} color={C.textMuted} />
              <Text style={S.emptyTitle}>No {activeTab !== 'all' ? activeTab : ''} orders</Text>
              <Text style={S.emptySub}>Orders placed by patients will appear here</Text>
            </View>
          ) : filtered.map(order => (
            <OrderCard key={order.id} order={order} onUpdateStatus={updateStatus} />
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function StatCard({ label, value, color, icon }: any) {
  return (
    <View style={[SC.card, { borderColor: color + '30' }]}>
      <View style={[SC.icon, { backgroundColor: color + '15' }]}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <Text style={[SC.val, { color }]}>{value}</Text>
      <Text style={SC.label}>{label}</Text>
    </View>
  );
}
const SC = StyleSheet.create({
  card:  { flex: 1, backgroundColor: C.card, borderRadius: 14, padding: 14, borderWidth: 1, gap: 4 },
  icon:  { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
  val:   { fontSize: 20, fontWeight: '900' },
  label: { fontSize: 11, color: C.textMuted, fontWeight: '600' },
});

function OrderCard({ order, onUpdateStatus }: { order: Order; onUpdateStatus: (o: Order, s: string) => void }) {
  const st = getStatus(order.status);
  const d  = toDate(order.createdAt);
  const dateStr = d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

  const nextActions: Record<string, { label: string; next: string; color: string }> = {
    pending:   { label: 'Confirm Order', next: 'confirmed', color: C.green },
    confirmed: { label: 'Mark Shipped',  next: 'shipped',   color: C.purple },
    shipped:   { label: 'Mark Delivered',next: 'delivered', color: C.green },
  };
  const action = nextActions[order.status];

  return (
    <View style={OC.card}>
      {/* Header */}
      <View style={OC.cardHead}>
        <View style={{ flex: 1 }}>
          <Text style={OC.customerName}>{order.customerName || 'Patient'}</Text>
          {!!order.customerPhone && <Text style={OC.customerPhone}>{order.customerPhone}</Text>}
          <Text style={OC.date}>{dateStr}</Text>
        </View>
        <View style={[OC.statusPill, { backgroundColor: st.faded, borderColor: st.color + '50' }]}>
          <Ionicons name={st.icon as any} size={12} color={st.color} />
          <Text style={[OC.statusText, { color: st.color }]}>{st.label}</Text>
        </View>
      </View>

      {/* Items */}
      <View style={OC.divider} />
      {(order.items || []).map((item, i) => (
        <View key={i} style={OC.itemRow}>
          <Text style={OC.itemName}>{item.name}</Text>
          <Text style={OC.itemQty}>×{item.qty}</Text>
          <Text style={OC.itemPrice}>₹{item.price * item.qty}</Text>
        </View>
      ))}
      <View style={OC.divider} />

      {/* Total & Action */}
      <View style={OC.footer}>
        <View>
          <Text style={OC.totalLabel}>Total</Text>
          <Text style={OC.totalVal}>₹{order.totalAmount}</Text>
        </View>
        <View style={OC.actionRow}>
          {order.status !== 'delivered' && order.status !== 'cancelled' && (
            <TouchableOpacity
              style={[OC.cancelBtn]}
              onPress={() => Alert.alert('Cancel Order?', 'This cannot be undone.', [
                { text: 'No', style: 'cancel' },
                { text: 'Cancel Order', style: 'destructive', onPress: () => onUpdateStatus(order, 'cancelled') },
              ])}
            >
              <Ionicons name="close" size={13} color={C.red} />
              <Text style={[OC.btnText, { color: C.red }]}>Cancel</Text>
            </TouchableOpacity>
          )}
          {action && (
            <TouchableOpacity
              style={[OC.actionBtn, { backgroundColor: action.color }]}
              onPress={() => onUpdateStatus(order, action.next)}
            >
              <Text style={OC.actionBtnText}>{action.label}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}
const OC = StyleSheet.create({
  card:         { backgroundColor: C.card, borderRadius: 18, marginBottom: 12, borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
  cardHead:     { flexDirection: 'row', alignItems: 'flex-start', padding: 16, paddingBottom: 12, gap: 10 },
  customerName: { fontSize: 15, fontWeight: '800', color: C.text },
  customerPhone:{ fontSize: 12, color: C.textMuted, marginTop: 2 },
  date:         { fontSize: 11, color: C.textMuted, marginTop: 3 },
  statusPill:   { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1 },
  statusText:   { fontSize: 11, fontWeight: '800' },
  divider:      { height: 1, backgroundColor: C.border, marginHorizontal: 16 },
  itemRow:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  itemName:     { flex: 1, fontSize: 13, color: C.text, fontWeight: '500' },
  itemQty:      { fontSize: 12, color: C.textMuted },
  itemPrice:    { fontSize: 13, color: C.accent, fontWeight: '700', width: 60, textAlign: 'right' },
  footer:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, gap: 10 },
  totalLabel:   { fontSize: 11, color: C.textMuted, fontWeight: '600' },
  totalVal:     { fontSize: 18, fontWeight: '900', color: C.accent, marginTop: 2 },
  actionRow:    { flexDirection: 'row', gap: 8, alignItems: 'center' },
  cancelBtn:    { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: C.redFaded, borderWidth: 1, borderColor: C.red + '40' },
  actionBtn:    { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12 },
  actionBtnText:{ fontSize: 13, fontWeight: '800', color: '#fff' },
  btnText:      { fontSize: 12, fontWeight: '700' },
});

const S = StyleSheet.create({
  root:       { flex: 1, backgroundColor: C.bg },
  header:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 16 },
  title:      { fontSize: 26, fontWeight: '900', color: C.text, letterSpacing: -0.5 },
  subtitle:   { fontSize: 12, color: C.textMuted, marginTop: 3 },
  liveBadge:  { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.greenFaded, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1, borderColor: C.green + '40' },
  liveDot:    { width: 7, height: 7, borderRadius: 4, backgroundColor: C.green },
  liveText:   { fontSize: 10, color: C.green, fontWeight: '900', letterSpacing: 1 },
  statsRow:   { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginBottom: 14 },
  tab:        { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  tabActive:  { backgroundColor: C.accentFaded, borderColor: C.accent + '60' },
  tabText:    { fontSize: 13, fontWeight: '600', color: C.textMuted },
  tabTextActive: { color: C.accent },
  tabBadge:   { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.border, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  tabBadgeActive: { backgroundColor: C.accent + '30' },
  tabBadgeText: { fontSize: 10, fontWeight: '900', color: C.textMuted },
  tabBadgeTextActive: { color: C.accent },
  empty:      { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: C.text },
  emptySub:   { fontSize: 13, color: C.textMuted, textAlign: 'center' },
});
