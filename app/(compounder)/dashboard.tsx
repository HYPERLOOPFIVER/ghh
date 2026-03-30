import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import {
  collection, query, where, doc, getDoc,
  onSnapshot, updateDoc, orderBy,
} from 'firebase/firestore';
import { db } from '../firebase';

// ─── Design Tokens ───────────────────────────────────────────────────────────
const T = {
  bg: '#0D0604', surface: 'rgba(255,255,255,0.05)', surfaceAlt: 'rgba(255,255,255,0.02)',
  accent: '#A78BFA', accentFaint: 'rgba(167,139,250,0.12)',
  ink: '#FFFFFF', inkMid: '#A1A1AA', inkFaint: '#8A7A70',
  border: 'rgba(255,255,255,0.08)', borderStrong: 'rgba(255,255,255,0.15)',
  gold: '#FCD34D', goldFaint: 'rgba(252,211,77,0.12)',
  green: '#10B981', greenFaint: 'rgba(16,185,129,0.12)',
  blue: '#60A5FA', blueFaint: 'rgba(96,165,250,0.12)',
  orange: '#F97316', orangeFaint: 'rgba(249,115,22,0.12)',
  teal: '#06B6D4', tealFaint: 'rgba(6,182,212,0.12)',
  error: '#F87171', errorFaint: 'rgba(248,113,113,0.12)',
};

const STATUS_MAP: Record<string, { color: string; bg: string; label: string; icon: string; next?: string; nextLabel?: string }> = {
  compounder_assigned: { color: T.accent, bg: T.accentFaint, label: 'Assigned', icon: 'person-outline', next: 'on_the_way', nextLabel: 'Start Journey' },
  on_the_way:          { color: T.orange, bg: T.orangeFaint, label: 'On The Way', icon: 'navigate-outline', next: 'sample_collected', nextLabel: 'Sample Collected' },
  sample_collected:    { color: T.green, bg: T.greenFaint, label: 'Collected', icon: 'flask-outline' },
  report_ready:        { color: T.teal, bg: T.tealFaint, label: 'Report Ready', icon: 'document-text-outline' },
};

interface TestTask {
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
  labId: string;
  labName?: string;
  createdAt: any;
}

export default function CompounderDashboard() {
  const { user } = useAuth();
  const [compData, setCompData] = useState<any>(null);
  const [tasks, setTasks] = useState<TestTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<'active' | 'done'>('active');

  useEffect(() => {
    if (!user?.uid) return;
    getDoc(doc(db, 'compounders', user.uid)).then((snap) => { if (snap.exists()) setCompData(snap.data()); });

    const unsub = onSnapshot(
      query(collection(db, 'tests'), where('compounderId', '==', user.uid), orderBy('createdAt', 'desc')),
      (snap) => { setTasks(snap.docs.map(d => ({ id: d.id, ...d.data() } as TestTask))); setLoading(false); },
      () => setLoading(false)
    );
    return () => unsub();
  }, [user?.uid]);

  const updateStatus = async (taskId: string, newStatus: string) => {
    try {
      await updateDoc(doc(db, 'tests', taskId), { status: newStatus });
      Alert.alert('Updated', `Status: ${STATUS_MAP[newStatus]?.label || newStatus}`);
    } catch (e: any) { Alert.alert('Error', e.message); }
  };

  const activeTasks = tasks.filter(t => !['report_ready', 'cancelled'].includes(t.status));
  const doneTasks = tasks.filter(t => t.status === 'report_ready');
  const displayTasks = tab === 'active' ? activeTasks : doneTasks;

  const todayEarnings = tasks.filter(t => t.status === 'report_ready').reduce((a, t) => a + (t.price || 0), 0);

  if (loading) {
    return <View style={[s.container, { justifyContent: 'center', alignItems: 'center' }]}><ActivityIndicator size="large" color={T.accent} /></View>;
  }

  return (
    <SafeAreaView style={s.container}>
      {/* ─── Header ─── */}
      <View style={s.header}>
        <View style={{ flex: 1 }}>
          <Text style={s.headerSub}>FIELD AGENT</Text>
          <Text style={s.headerTitle}>{compData?.name || 'Compounder'}</Text>
        </View>
        <View style={s.headerIcon}>
          <Ionicons name="fitness" size={22} color={T.accent} />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); setRefreshing(false); }} tintColor={T.accent} />}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {/* ─── Stats ─── */}
        <View style={s.statsRow}>
          <View style={[s.statCard, { borderColor: T.accent + '30' }]}>
            <View style={[s.statIcon, { backgroundColor: T.accentFaint }]}>
              <Ionicons name="list-outline" size={16} color={T.accent} />
            </View>
            <Text style={[s.statValue, { color: T.accent }]}>{activeTasks.length}</Text>
            <Text style={s.statLabel}>Active</Text>
          </View>
          <View style={[s.statCard, { borderColor: T.green + '30' }]}>
            <View style={[s.statIcon, { backgroundColor: T.greenFaint }]}>
              <Ionicons name="checkmark-done-outline" size={16} color={T.green} />
            </View>
            <Text style={[s.statValue, { color: T.green }]}>{doneTasks.length}</Text>
            <Text style={s.statLabel}>Done</Text>
          </View>
          <View style={[s.statCard, { borderColor: T.gold + '30' }]}>
            <View style={[s.statIcon, { backgroundColor: T.goldFaint }]}>
              <Ionicons name="cash-outline" size={16} color={T.gold} />
            </View>
            <Text style={[s.statValue, { color: T.gold }]}>₹{todayEarnings}</Text>
            <Text style={s.statLabel}>Earned</Text>
          </View>
        </View>

        {/* ─── Tabs ─── */}
        <View style={s.tabRow}>
          <TouchableOpacity style={[s.tab, tab === 'active' && s.tabActive]} onPress={() => setTab('active')}>
            <Text style={[s.tabText, tab === 'active' && s.tabTextActive]}>Active ({activeTasks.length})</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.tab, tab === 'done' && s.tabActive]} onPress={() => setTab('done')}>
            <Text style={[s.tabText, tab === 'done' && s.tabTextActive]}>Completed ({doneTasks.length})</Text>
          </TouchableOpacity>
        </View>

        {/* ─── Tasks ─── */}
        <View style={{ paddingHorizontal: 24 }}>
          {displayTasks.length === 0 ? (
            <View style={s.emptyState}>
              <View style={s.emptyIcon}>
                <Ionicons name={tab === 'active' ? 'checkmark-done-outline' : 'document-text-outline'} size={28} color={T.border} />
              </View>
              <Text style={s.emptyTitle}>{tab === 'active' ? 'No active tasks' : 'No completed tasks'}</Text>
              <Text style={s.emptySub}>{tab === 'active' ? 'You\'re all caught up!' : 'Complete your first task'}</Text>
            </View>
          ) : (
            displayTasks.map((task) => {
              const st = STATUS_MAP[task.status] || STATUS_MAP.compounder_assigned;
              return (
                <View key={task.id} style={s.taskCard}>
                  {/* Status Badge */}
                  <View style={s.taskTop}>
                    <View style={[s.badge, { backgroundColor: st.bg }]}>
                      <Ionicons name={st.icon as any} size={12} color={st.color} />
                      <Text style={[s.badgeText, { color: st.color }]}>{st.label}</Text>
                    </View>
                    <Text style={s.taskPrice}>₹{task.price}</Text>
                  </View>

                  {/* Test Info */}
                  <Text style={s.testName}>{task.testName}</Text>
                  <Text style={s.testCat}>{task.category} · {task.labName || 'Lab'}</Text>

                  <View style={s.divider} />

                  {/* Patient Details */}
                  <View style={s.detailRow}>
                    <View style={s.detailIcon}><Ionicons name="person-outline" size={13} color={T.inkFaint} /></View>
                    <Text style={s.detailText}>{task.patientName}</Text>
                  </View>
                  <View style={s.detailRow}>
                    <View style={s.detailIcon}><Ionicons name="call-outline" size={13} color={T.inkFaint} /></View>
                    <Text style={s.detailText}>{task.patientPhone}</Text>
                  </View>
                  <View style={s.detailRow}>
                    <View style={s.detailIcon}><Ionicons name="location-outline" size={13} color={T.inkFaint} /></View>
                    <Text style={s.detailText}>{task.patientAddress}</Text>
                  </View>
                  <View style={s.detailRow}>
                    <View style={s.detailIcon}><Ionicons name="calendar-outline" size={13} color={T.inkFaint} /></View>
                    <Text style={s.detailText}>{task.scheduledDate} · {task.scheduledTime}</Text>
                  </View>

                  {/* Action Button */}
                  {st.next && (
                    <TouchableOpacity
                      style={[s.actionBtn, { backgroundColor: (STATUS_MAP[st.next]?.bg || T.accentFaint) }]}
                      onPress={() => updateStatus(task.id, st.next!)}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name={(STATUS_MAP[st.next]?.icon || 'arrow-forward') as any}
                        size={18}
                        color={STATUS_MAP[st.next]?.color || T.accent}
                      />
                      <Text style={[s.actionText, { color: STATUS_MAP[st.next]?.color || T.accent }]}>
                        {st.nextLabel}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {task.status === 'sample_collected' && (
                    <View style={[s.actionBtn, { backgroundColor: T.tealFaint }]}>
                      <Ionicons name="time-outline" size={18} color={T.teal} />
                      <Text style={[s.actionText, { color: T.teal }]}>Awaiting Lab Report</Text>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },

  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingTop: 8, paddingBottom: 20 },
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
  statValue: { fontSize: 20, fontWeight: '900', letterSpacing: -0.5 },
  statLabel: { fontSize: 9, fontWeight: '700', color: T.inkFaint, marginTop: 2, textTransform: 'uppercase', letterSpacing: 0.8 },

  tabRow: { flexDirection: 'row', paddingHorizontal: 24, marginBottom: 20, gap: 8 },
  tab: {
    flex: 1, paddingVertical: 12, borderRadius: 14, alignItems: 'center',
    backgroundColor: T.surface, borderWidth: 1, borderColor: T.border,
  },
  tabActive: { backgroundColor: T.accent, borderColor: T.accent },
  tabText: { fontSize: 13, fontWeight: '700', color: T.inkMid },
  tabTextActive: { color: '#fff' },

  emptyState: { alignItems: 'center', paddingVertical: 60, backgroundColor: T.surface, borderRadius: 24, borderWidth: 1, borderColor: T.border },
  emptyIcon: { width: 56, height: 56, borderRadius: 18, backgroundColor: T.surfaceAlt, justifyContent: 'center', alignItems: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: T.ink, marginTop: 16 },
  emptySub: { fontSize: 13, color: T.inkFaint, marginTop: 4 },

  taskCard: {
    backgroundColor: T.surface, borderRadius: 20, padding: 18, marginBottom: 12,
    borderWidth: 1, borderColor: T.border,
  },
  taskTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  taskPrice: { fontSize: 17, fontWeight: '900', color: T.gold },

  testName: { fontSize: 17, fontWeight: '800', color: T.ink, letterSpacing: -0.3 },
  testCat: { fontSize: 12, color: T.inkMid, marginTop: 2 },
  divider: { height: 1, backgroundColor: T.border, marginVertical: 14 },

  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  detailIcon: { width: 24, height: 24, borderRadius: 8, backgroundColor: T.surfaceAlt, justifyContent: 'center', alignItems: 'center' },
  detailText: { fontSize: 13, color: T.inkMid, flex: 1 },

  actionBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: 14, marginTop: 14,
  },
  actionText: { fontSize: 14, fontWeight: '700' },
});
