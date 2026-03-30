import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Modal, Alert, RefreshControl, Dimensions, Image, Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import {
  collection, query, where, doc, getDoc, getDocs,
  onSnapshot, updateDoc, orderBy,
} from 'firebase/firestore';
import { db } from '../firebase';

const { width: SW } = Dimensions.get('window');

// ─── Design Tokens (matching home.tsx) ───────────────────────────────────────
const T = {
  bg:           '#0D0604',
  surface:      'rgba(255,255,255,0.05)',
  surfaceAlt:   'rgba(255,255,255,0.02)',
  accent:       '#10B981',
  accentFaint:  'rgba(16, 185, 129, 0.12)',
  accentMid:    '#34D399',
  ink:          '#FFFFFF',
  inkMid:       '#A1A1AA',
  inkFaint:     '#8A7A70',
  border:       'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.15)',
  gold:         '#FCD34D',
  goldFaint:    'rgba(252, 211, 77, 0.12)',
  error:        '#F87171',
  errorFaint:   'rgba(248, 113, 113, 0.12)',
  blue:         '#60A5FA',
  blueFaint:    'rgba(96, 165, 250, 0.12)',
  purple:       '#A78BFA',
  purpleFaint:  'rgba(167, 139, 250, 0.12)',
  orange:       '#F97316',
  orangeFaint:  'rgba(249, 115, 22, 0.12)',
  teal:         '#06B6D4',
  tealFaint:    'rgba(6, 182, 212, 0.12)',
};

const STATUS_MAP: Record<string, { color: string; bg: string; label: string; icon: string }> = {
  booked:              { color: '#F59E0B', bg: 'rgba(245,158,11,0.12)',  label: 'New Order',           icon: 'time-outline' },
  confirmed:           { color: '#3B82F6', bg: 'rgba(59,130,246,0.12)',  label: 'Confirmed',           icon: 'checkmark-circle-outline' },
  compounder_assigned: { color: '#A78BFA', bg: 'rgba(167,139,250,0.12)', label: 'Assigned',           icon: 'person-outline' },
  on_the_way:          { color: '#F97316', bg: 'rgba(249,115,22,0.12)', label: 'On The Way',          icon: 'navigate-outline' },
  sample_collected:    { color: '#10B981', bg: 'rgba(16,185,129,0.12)', label: 'Sample Collected',    icon: 'flask-outline' },
  report_ready:        { color: '#06B6D4', bg: 'rgba(6,182,212,0.12)',  label: 'Report Ready',        icon: 'document-text-outline' },
  cancelled:           { color: '#EF4444', bg: 'rgba(239,68,68,0.12)',  label: 'Cancelled',           icon: 'close-circle-outline' },
};

interface TestOrder {
  id: string;
  testName: string;
  category: string;
  price: number;
  patientName: string;
  patientPhone: string;
  patientAddress: string;
  scheduledDate: string;
  scheduledTime: string;
  status: string;
  compounderId?: string;
  compounderName?: string;
  compounderPhone?: string;
  createdAt: any;
  userId: string;
  labId: string;
}

interface Compounder {
  id: string;
  name: string;
  phone: string;
  available: boolean;
}

export default function LabDashboard() {
  const { user } = useAuth();
  const [labData, setLabData] = useState<any>(null);
  const [orders, setOrders] = useState<TestOrder[]>([]);
  const [compounders, setCompounders] = useState<Compounder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');
  const [assignModal, setAssignModal] = useState<TestOrder | null>(null);
  const [detailModal, setDetailModal] = useState<TestOrder | null>(null);

  const fetchData = useCallback(async () => {
    if (!user?.uid) return;
    const labSnap = await getDoc(doc(db, 'labs', user.uid));
    if (labSnap.exists()) setLabData(labSnap.data());
    const compSnap = await getDocs(query(collection(db, 'compounders'), where('linkedLabId', '==', user.uid)));
    setCompounders(compSnap.docs.map(d => ({ id: d.id, ...d.data() } as Compounder)));
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) return;
    fetchData();
    const unsub = onSnapshot(
      query(collection(db, 'tests'), where('labId', '==', user.uid), orderBy('createdAt', 'desc')),
      (snap) => { setOrders(snap.docs.map(d => ({ id: d.id, ...d.data() } as TestOrder))); setLoading(false); },
      () => setLoading(false)
    );
    return () => unsub();
  }, [user?.uid, fetchData]);

  const onRefresh = async () => { setRefreshing(true); await fetchData(); setRefreshing(false); };

  const handleConfirm = async (order: TestOrder) => {
    await updateDoc(doc(db, 'tests', order.id), { status: 'confirmed' });
    Alert.alert('Confirmed', 'Order confirmed successfully');
  };

  const handleAssign = async (order: TestOrder, comp: Compounder) => {
    await updateDoc(doc(db, 'tests', order.id), {
      status: 'compounder_assigned', compounderId: comp.id,
      compounderName: comp.name, compounderPhone: comp.phone,
    });
    setAssignModal(null);
    Alert.alert('Assigned', `${comp.name} assigned to this test`);
  };

  const handleReportReady = async (order: TestOrder) => {
    await updateDoc(doc(db, 'tests', order.id), { status: 'report_ready' });
    Alert.alert('Done', 'Report marked as ready');
  };

  const filteredOrders = filter === 'all' ? orders : orders.filter(o => o.status === filter);
  const stats = {
    total: orders.length,
    pending: orders.filter(o => ['booked', 'confirmed'].includes(o.status)).length,
    active: orders.filter(o => ['compounder_assigned', 'on_the_way', 'sample_collected'].includes(o.status)).length,
    done: orders.filter(o => o.status === 'report_ready').length,
  };

  if (loading) {
    return (
      <View style={[s.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={T.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView style={s.container}>
      {/* ─── Header ─── */}
      <View style={s.header}>
        <View style={{ flex: 1 }}>
          <Text style={s.headerSub}>LAB DASHBOARD</Text>
          <Text style={s.headerTitle}>{labData?.name || 'Your Lab'}</Text>
        </View>
        <View style={s.headerIcon}>
          <Ionicons name="flask" size={22} color={T.accent} />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={T.accent} />}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {/* ─── Stats ─── */}
        <View style={s.statsRow}>
          {[
            { label: 'Total', value: stats.total, color: T.blue, bg: T.blueFaint, icon: 'albums-outline' },
            { label: 'Pending', value: stats.pending, color: '#F59E0B', bg: 'rgba(245,158,11,0.12)', icon: 'time-outline' },
            { label: 'Active', value: stats.active, color: T.purple, bg: T.purpleFaint, icon: 'pulse-outline' },
            { label: 'Done', value: stats.done, color: T.accent, bg: T.accentFaint, icon: 'checkmark-done-outline' },
          ].map((st) => (
            <View key={st.label} style={[s.statCard, { borderColor: st.color + '20' }]}>
              <View style={[s.statIcon, { backgroundColor: st.bg }]}>
                <Ionicons name={st.icon as any} size={16} color={st.color} />
              </View>
              <Text style={[s.statValue, { color: st.color }]}>{st.value}</Text>
              <Text style={s.statLabel}>{st.label}</Text>
            </View>
          ))}
        </View>

        {/* ─── Filters ─── */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filterScroll} contentContainerStyle={{ paddingHorizontal: 24, gap: 8 }}>
          {[
            { key: 'all', label: 'All Orders' },
            { key: 'booked', label: 'New' },
            { key: 'confirmed', label: 'Confirmed' },
            { key: 'compounder_assigned', label: 'Assigned' },
            { key: 'on_the_way', label: 'On Way' },
            { key: 'sample_collected', label: 'Collected' },
            { key: 'report_ready', label: 'Reports' },
          ].map((f) => (
            <TouchableOpacity key={f.key}
              style={[s.filterChip, filter === f.key && s.filterActive]}
              onPress={() => setFilter(f.key)}
            >
              <Text style={[s.filterText, filter === f.key && s.filterTextActive]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* ─── Orders ─── */}
        <View style={{ paddingHorizontal: 24 }}>
          <Text style={s.sectionTitle}>
            {filter === 'all' ? 'All Orders' : STATUS_MAP[filter]?.label || 'Orders'} ({filteredOrders.length})
          </Text>

          {filteredOrders.length === 0 ? (
            <View style={s.emptyState}>
              <View style={s.emptyIcon}><Ionicons name="flask-outline" size={32} color={T.border} /></View>
              <Text style={s.emptyTitle}>No orders yet</Text>
              <Text style={s.emptySub}>Test bookings will appear here</Text>
            </View>
          ) : (
            filteredOrders.map((order) => {
              const st = STATUS_MAP[order.status] || STATUS_MAP.booked;
              return (
                <TouchableOpacity key={order.id} style={s.orderCard} activeOpacity={0.7} onPress={() => setDetailModal(order)}>
                  {/* Top Row: Status + Date */}
                  <View style={s.orderTop}>
                    <View style={[s.badge, { backgroundColor: st.bg }]}>
                      <Ionicons name={st.icon as any} size={12} color={st.color} />
                      <Text style={[s.badgeText, { color: st.color }]}>{st.label}</Text>
                    </View>
                    <Text style={s.orderDate}>{order.scheduledDate}</Text>
                  </View>

                  {/* Test Info */}
                  <View style={s.orderBody}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.testName}>{order.testName}</Text>
                      <Text style={s.testCategory}>{order.category}</Text>
                    </View>
                    <Text style={s.testPrice}>₹{order.price}</Text>
                  </View>

                  {/* Patient Row */}
                  <View style={s.orderPatient}>
                    <View style={s.patientAvatar}>
                      <Text style={s.patientInitial}>{(order.patientName || 'P')[0].toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.patientName}>{order.patientName}</Text>
                      <Text style={s.patientMeta}>{order.patientPhone} · {order.scheduledTime}</Text>
                    </View>
                  </View>

                  {order.compounderName && (
                    <View style={s.compounderRow}>
                      <Ionicons name="fitness-outline" size={13} color={T.purple} />
                      <Text style={s.compounderText}>{order.compounderName}</Text>
                    </View>
                  )}

                  {/* Actions */}
                  <View style={s.actionRow}>
                    {order.status === 'booked' && (
                      <>
                        <TouchableOpacity style={[s.actionBtn, { backgroundColor: T.accentFaint, flex: 1 }]} onPress={() => handleConfirm(order)}>
                          <Ionicons name="checkmark" size={16} color={T.accent} />
                          <Text style={[s.actionText, { color: T.accent }]}>Confirm</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[s.actionBtn, { backgroundColor: T.purpleFaint, flex: 1 }]} onPress={() => setAssignModal(order)}>
                          <Ionicons name="person-add" size={14} color={T.purple} />
                          <Text style={[s.actionText, { color: T.purple }]}>Assign</Text>
                        </TouchableOpacity>
                      </>
                    )}
                    {order.status === 'confirmed' && (
                      <TouchableOpacity style={[s.actionBtn, { backgroundColor: T.purpleFaint, flex: 1 }]} onPress={() => setAssignModal(order)}>
                        <Ionicons name="person-add" size={14} color={T.purple} />
                        <Text style={[s.actionText, { color: T.purple }]}>Assign Compounder</Text>
                      </TouchableOpacity>
                    )}
                    {order.status === 'sample_collected' && (
                      <TouchableOpacity style={[s.actionBtn, { backgroundColor: T.tealFaint, flex: 1 }]} onPress={() => handleReportReady(order)}>
                        <Ionicons name="document-text" size={14} color={T.teal} />
                        <Text style={[s.actionText, { color: T.teal }]}>Mark Report Ready</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* ─── Assign Modal ─── */}
      <Modal visible={!!assignModal} animationType="slide" transparent onRequestClose={() => setAssignModal(null)}>
        <View style={m.overlay}>
          <View style={m.sheet}>
            <View style={m.pill} />
            <Text style={m.title}>Assign Compounder</Text>
            <Text style={m.sub}>Select an available compounder</Text>

            {compounders.length === 0 ? (
              <View style={m.empty}>
                <View style={[s.emptyIcon, { marginBottom: 12 }]}><Ionicons name="people-outline" size={28} color={T.border} /></View>
                <Text style={{ color: T.inkMid, fontSize: 14, fontWeight: '600' }}>No compounders linked</Text>
                <Text style={{ color: T.inkFaint, fontSize: 12, marginTop: 6, textAlign: 'center', lineHeight: 18, paddingHorizontal: 20 }}>
                  Compounders need to signup with your Lab ID to appear here
                </Text>
                <View style={m.idChip}>
                  <Text style={{ color: T.gold, fontSize: 12, fontWeight: '700' }}>{user?.uid?.slice(0, 12)}...</Text>
                  <Ionicons name="copy-outline" size={14} color={T.gold} />
                </View>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 400 }}>
                {compounders.map((comp) => (
                  <TouchableOpacity key={comp.id} style={m.compCard}
                    onPress={() => assignModal && handleAssign(assignModal, comp)} activeOpacity={0.7}>
                    <View style={m.compAvatar}>
                      <Text style={m.compInitial}>{comp.name[0].toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={m.compName}>{comp.name}</Text>
                      <Text style={m.compPhone}>{comp.phone}</Text>
                    </View>
                    <View style={[m.availBadge, { backgroundColor: comp.available ? T.accentFaint : T.errorFaint }]}>
                      <View style={[m.availDot, { backgroundColor: comp.available ? T.accent : T.error }]} />
                      <Text style={{ fontSize: 10, fontWeight: '700', color: comp.available ? T.accent : T.error }}>
                        {comp.available ? 'Free' : 'Busy'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            <TouchableOpacity style={m.closeBtn} onPress={() => setAssignModal(null)}>
              <Text style={{ color: T.ink, fontWeight: '700' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ─── Detail Modal ─── */}
      <Modal visible={!!detailModal} animationType="slide" transparent onRequestClose={() => setDetailModal(null)}>
        <View style={m.overlay}>
          <View style={m.sheet}>
            <View style={m.pill} />
            {detailModal && (() => {
              const st = STATUS_MAP[detailModal.status] || STATUS_MAP.booked;
              return (
                <ScrollView showsVerticalScrollIndicator={false}>
                  <View style={[s.badge, { backgroundColor: st.bg, alignSelf: 'flex-start', marginBottom: 12 }]}>
                    <Ionicons name={st.icon as any} size={14} color={st.color} />
                    <Text style={[s.badgeText, { color: st.color }]}>{st.label}</Text>
                  </View>
                  <Text style={{ fontSize: 24, fontWeight: '900', color: T.ink }}>{detailModal.testName}</Text>
                  <Text style={{ fontSize: 14, color: T.inkMid, marginTop: 2 }}>{detailModal.category} · ₹{detailModal.price}</Text>

                  <View style={m.detailSection}>
                    <Text style={m.detailHead}>Patient</Text>
                    <View style={m.detailRow}><Ionicons name="person-outline" size={15} color={T.inkFaint} /><Text style={m.detailVal}>{detailModal.patientName}</Text></View>
                    <View style={m.detailRow}><Ionicons name="call-outline" size={15} color={T.inkFaint} /><Text style={m.detailVal}>{detailModal.patientPhone}</Text></View>
                    <View style={m.detailRow}><Ionicons name="location-outline" size={15} color={T.inkFaint} /><Text style={m.detailVal}>{detailModal.patientAddress}</Text></View>
                  </View>

                  <View style={m.detailSection}>
                    <Text style={m.detailHead}>Schedule</Text>
                    <View style={m.detailRow}><Ionicons name="calendar-outline" size={15} color={T.inkFaint} /><Text style={m.detailVal}>{detailModal.scheduledDate}</Text></View>
                    <View style={m.detailRow}><Ionicons name="time-outline" size={15} color={T.inkFaint} /><Text style={m.detailVal}>{detailModal.scheduledTime}</Text></View>
                  </View>

                  {detailModal.compounderName && (
                    <View style={m.detailSection}>
                      <Text style={m.detailHead}>Compounder</Text>
                      <View style={m.detailRow}><Ionicons name="person-outline" size={15} color={T.purple} /><Text style={[m.detailVal, { color: T.purple }]}>{detailModal.compounderName}</Text></View>
                      {detailModal.compounderPhone && <View style={m.detailRow}><Ionicons name="call-outline" size={15} color={T.purple} /><Text style={[m.detailVal, { color: T.purple }]}>{detailModal.compounderPhone}</Text></View>}
                    </View>
                  )}

                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                    {detailModal.status === 'booked' && (
                      <TouchableOpacity style={[s.actionBtn, { backgroundColor: T.accentFaint, flex: 1, height: 50, borderRadius: 14, justifyContent: 'center' }]} onPress={() => { handleConfirm(detailModal); setDetailModal(null); }}>
                        <Ionicons name="checkmark" size={18} color={T.accent} />
                        <Text style={[s.actionText, { color: T.accent, fontSize: 14 }]}>Confirm</Text>
                      </TouchableOpacity>
                    )}
                    {['booked', 'confirmed'].includes(detailModal.status) && (
                      <TouchableOpacity style={[s.actionBtn, { backgroundColor: T.purpleFaint, flex: 1, height: 50, borderRadius: 14, justifyContent: 'center' }]} onPress={() => { setDetailModal(null); setAssignModal(detailModal); }}>
                        <Ionicons name="person-add" size={16} color={T.purple} />
                        <Text style={[s.actionText, { color: T.purple, fontSize: 14 }]}>Assign</Text>
                      </TouchableOpacity>
                    )}
                    {detailModal.status === 'sample_collected' && (
                      <TouchableOpacity style={[s.actionBtn, { backgroundColor: T.tealFaint, flex: 1, height: 50, borderRadius: 14, justifyContent: 'center' }]} onPress={() => { handleReportReady(detailModal); setDetailModal(null); }}>
                        <Ionicons name="document-text" size={16} color={T.teal} />
                        <Text style={[s.actionText, { color: T.teal, fontSize: 14 }]}>Report Ready</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <TouchableOpacity style={[m.closeBtn, { marginTop: 12 }]} onPress={() => setDetailModal(null)}>
                    <Text style={{ color: T.ink, fontWeight: '700' }}>Close</Text>
                  </TouchableOpacity>
                  <View style={{ height: 20 }} />
                </ScrollView>
              );
            })()}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },

  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24,
    paddingTop: 8, paddingBottom: 20,
  },
  headerSub: { fontSize: 11, fontWeight: '700', color: T.inkFaint, letterSpacing: 1.5 },
  headerTitle: { fontSize: 24, fontWeight: '900', color: T.ink, marginTop: 2, letterSpacing: -0.3 },
  headerIcon: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: T.accentFaint,
    justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: T.accent + '30',
  },

  statsRow: { flexDirection: 'row', paddingHorizontal: 24, gap: 8, marginBottom: 24 },
  statCard: {
    flex: 1, borderRadius: 16, padding: 12, alignItems: 'center',
    backgroundColor: T.surface, borderWidth: 1, borderColor: T.border,
  },
  statIcon: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
  statValue: { fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },
  statLabel: { fontSize: 9, fontWeight: '700', color: T.inkFaint, marginTop: 2, textTransform: 'uppercase', letterSpacing: 0.8 },

  filterScroll: { marginBottom: 20 },
  filterChip: {
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20,
    backgroundColor: T.surface, borderWidth: 1, borderColor: T.border,
  },
  filterActive: { backgroundColor: T.accent, borderColor: T.accent },
  filterText: { fontSize: 13, fontWeight: '600', color: T.inkMid },
  filterTextActive: { color: '#fff', fontWeight: '700' },

  sectionTitle: { fontSize: 13, fontWeight: '700', color: T.inkFaint, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 14 },

  emptyState: { alignItems: 'center', paddingVertical: 60, backgroundColor: T.surface, borderRadius: 24, borderWidth: 1, borderColor: T.border },
  emptyIcon: { width: 64, height: 64, borderRadius: 20, backgroundColor: T.surfaceAlt, justifyContent: 'center', alignItems: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: T.ink, marginTop: 16 },
  emptySub: { fontSize: 13, color: T.inkFaint, marginTop: 4 },

  orderCard: {
    backgroundColor: T.surface, borderRadius: 20, padding: 18, marginBottom: 12,
    borderWidth: 1, borderColor: T.border,
  },
  orderTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  orderDate: { fontSize: 12, color: T.inkFaint, fontWeight: '500' },

  orderBody: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 },
  testName: { fontSize: 17, fontWeight: '800', color: T.ink, letterSpacing: -0.3 },
  testCategory: { fontSize: 12, color: T.inkMid, marginTop: 2 },
  testPrice: { fontSize: 18, fontWeight: '900', color: T.gold },

  orderPatient: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingTop: 12, borderTopWidth: 1, borderTopColor: T.border,
  },
  patientAvatar: {
    width: 36, height: 36, borderRadius: 12, backgroundColor: T.orangeFaint,
    justifyContent: 'center', alignItems: 'center',
  },
  patientInitial: { fontSize: 14, fontWeight: '800', color: T.orange },
  patientName: { fontSize: 14, fontWeight: '700', color: T.ink },
  patientMeta: { fontSize: 12, color: T.inkFaint, marginTop: 1 },

  compounderRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  compounderText: { fontSize: 12, fontWeight: '600', color: T.purple },

  actionRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: 12,
  },
  actionText: { fontSize: 13, fontWeight: '700' },
});

const m = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#161618', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: 24, paddingTop: 10, paddingBottom: 30, maxHeight: '80%',
  },
  pill: { width: 36, height: 4, borderRadius: 2, backgroundColor: T.borderStrong, alignSelf: 'center', marginBottom: 20 },
  title: { fontSize: 22, fontWeight: '900', color: T.ink },
  sub: { fontSize: 13, color: T.inkFaint, marginBottom: 20, marginTop: 2 },

  empty: { alignItems: 'center', paddingVertical: 30 },
  idChip: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10,
    backgroundColor: T.goldFaint, borderWidth: 1, borderColor: 'rgba(252,211,77,0.2)',
  },

  compCard: {
    flexDirection: 'row', alignItems: 'center', padding: 14,
    backgroundColor: T.surface, borderRadius: 16, marginBottom: 8,
    borderWidth: 1, borderColor: T.border,
  },
  compAvatar: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: T.purpleFaint,
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  compInitial: { fontSize: 18, fontWeight: '800', color: T.purple },
  compName: { fontSize: 15, fontWeight: '700', color: T.ink },
  compPhone: { fontSize: 12, color: T.inkFaint, marginTop: 1 },
  availBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8 },
  availDot: { width: 6, height: 6, borderRadius: 3 },

  closeBtn: {
    alignItems: 'center', paddingVertical: 14, backgroundColor: T.surface,
    borderRadius: 14, borderWidth: 1, borderColor: T.border, marginTop: 8,
  },

  detailSection: { marginTop: 20 },
  detailHead: { fontSize: 11, fontWeight: '700', color: T.inkFaint, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  detailVal: { fontSize: 14, color: T.ink, fontWeight: '500' },
});
