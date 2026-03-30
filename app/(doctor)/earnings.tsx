import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl, Modal, Pressable,
  TextInput, Alert, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import {
  collection, query, where, getDocs, doc,
  getDoc, updateDoc, orderBy, Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase';

// ─── Deep Space Gold/Purple Design Tokens ─────────────────────────────────────
const C = {
  bg:          '#0B0B0C',
  surface:     '#131315',
  surfaceAlt:  '#1A1A1E',
  border:      'rgba(255,255,255,0.07)',
  borderLight: 'rgba(255,255,255,0.05)',
  accent:      '#dab76e',
  accentFaded: 'rgba(218,183,110,0.13)',
  purple:      '#A246A5',
  purpleFaded: 'rgba(162,70,165,0.13)',
  green:       '#34D399',
  greenFaded:  'rgba(52,211,153,0.13)',
  amber:       '#FBBF24',
  amberFaded:  'rgba(251,191,36,0.13)',
  red:         '#F87171',
  redFaded:    'rgba(248,113,113,0.13)',
  text:        '#F5F0E8',
  textSub:     'rgba(245,240,232,0.55)',
  textMuted:   'rgba(245,240,232,0.30)',
};

const Colors = {
  background: C.bg, surface: C.surface, surfaceAlt: C.surfaceAlt,
  border: C.border, borderLight: C.borderLight,
  primary: C.accent, primaryFaded: C.accentFaded,
  text: C.text, textSecondary: C.textSub, textTertiary: C.textMuted,
  error: C.red,
};
const Spacing = { sm: 6, md: 10, lg: 14, xl: 18, xxl: 20, xxxl: 32 };
const BorderRadius = { sm: 8, md: 12, lg: 16, xl: 20, full: 999 };
const FontSize = { xs: 11, sm: 13, md: 15, lg: 17, xl: 20, xxl: 24, xxxl: 28 };
const FontWeight = { medium: '500' as any, semibold: '600' as any, bold: '700' as any };
const Shadow = {
  sm: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  md: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
  lg: { shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.5, shadowRadius: 20, elevation: 16 },
};

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

// ─── Types ────────────────────────────────────────────────────────────────────

interface Transaction {
  id: string;
  patientName: string;
  patientAge?: number;
  appointmentDate: any;
  appointmentDateStr?: string;
  consultationFee: number;
  extraCharge: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  symptoms?: string;
  queueNumber?: number;
  createdAt: any;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const toDate = (val: any): Date | null => {
  if (!val) return null;
  if (val?.toDate) return val.toDate();
  if (val?.seconds) return new Date(val.seconds * 1000);
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
};

const formatDate = (val: any, opts?: any) => {
  const d = toDate(val);
  if (!d) return '—';
  return d.toLocaleDateString('en-IN', opts || { day: 'numeric', month: 'short', year: 'numeric' });
};

const getStatusColor = (s?: string) => {
  switch (s) {
    case 'confirmed':  return C.green;
    case 'completed':  return C.purple;
    case 'pending':    return C.amber;
    case 'cancelled':  return C.red;
    default:           return C.textMuted;
  }
};

const getStatusLabel = (s?: string) => {
  switch (s) {
    case 'confirmed':  return 'Confirmed';
    case 'completed':  return 'Completed';
    case 'pending':    return 'Pending';
    case 'cancelled':  return 'Cancelled';
    default:           return s ?? '—';
  }
};

// ─── Update Charges Modal ─────────────────────────────────────────────────────

function UpdateChargesModal({ visible, onClose, currentFee, onSaved }: {
  visible: boolean;
  onClose: () => void;
  currentFee: number;
  onSaved: (newFee: number) => void;
}) {
  const { user } = useAuth();
  const [fee, setFee]       = useState(String(currentFee));
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (visible) setFee(String(currentFee));
  }, [visible, currentFee]);

  const presets = [300, 500, 700, 999, 1500];

  const handleSave = async () => {
    const parsed = parseInt(fee);
    if (isNaN(parsed) || parsed < 1) {
      Alert.alert('Invalid', 'Please enter a valid fee amount'); return;
    }
    setSaving(true);
    try {
      // Update in users collection (doctor profile)
      await updateDoc(doc(db, 'users', user!.uid), { fees: parsed });
      // Also update doctors collection if it exists
      try {
        await updateDoc(doc(db, 'doctors', user!.uid), { fees: parsed });
      } catch (_) { /* doctors doc may not exist */ }
      onSaved(parsed);
      onClose();
      Alert.alert('✅ Updated', `Consulting fee updated to ₹${parsed}`);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to update fee');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <Text style={styles.sheetTitle}>Update Consulting Fee</Text>
        <Text style={styles.sheetSub}>This will apply to all future bookings</Text>

        <Text style={styles.currentFeeLabel}>Current Fee</Text>
        <View style={styles.currentFeeBox}>
          <Text style={styles.currentFeeAmt}>₹{currentFee}/-</Text>
          <Text style={styles.currentFeeNote}>per consultation</Text>
        </View>

        <Text style={styles.fieldLabel}>Quick Select</Text>
        <View style={styles.presets}>
          {presets.map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.preset, fee === String(p) && styles.presetActive]}
              onPress={() => setFee(String(p))}
            >
              <Text style={[styles.presetText, fee === String(p) && styles.presetTextActive]}>₹{p}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.fieldLabel}>Custom Amount</Text>
        <View style={styles.feeInputRow}>
          <Text style={styles.feeRupee}>₹</Text>
          <TextInput
            style={styles.feeInput}
            value={fee}
            onChangeText={setFee}
            keyboardType="numeric"
            placeholder="Enter amount"
            placeholderTextColor={Colors.textTertiary}
          />
          <Text style={styles.feeInputSuffix}>per visit</Text>
        </View>

        <View style={styles.noteBox}>
          <Ionicons name="information-circle-outline" size={15} color={Colors.primary} />
          <Text style={styles.noteText}>
            Patients will see this fee before booking. An additional ₹25 cash handling charge is added automatically for cash payments.
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.6 }]}
          onPress={handleSave} disabled={saving} activeOpacity={0.85}
        >
          {saving
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={styles.saveBtnText}>Save Fee · ₹{fee || '0'}</Text>}
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

// ─── Payment Summary Modal ────────────────────────────────────────────────────

function PaymentSummaryModal({ visible, onClose, transactions }: {
  visible: boolean;
  onClose: () => void;
  transactions: Transaction[];
}) {
  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'all'>('month');

  const now = new Date();

  const filterTx = (tx: Transaction) => {
    const d = toDate(tx.appointmentDate || tx.createdAt);
    if (!d) return false;
    if (period === 'today') return d.toDateString() === now.toDateString();
    if (period === 'week') {
      const weekAgo = new Date(now); weekAgo.setDate(now.getDate() - 7);
      return d >= weekAgo;
    }
    if (period === 'month') {
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }
    return true;
  };

  const filtered = transactions.filter(filterTx);
  const completed  = filtered.filter((t) => t.status === 'completed');
  const confirmed  = filtered.filter((t) => t.status === 'confirmed');
  const pending    = filtered.filter((t) => t.status === 'pending');
  const cancelled  = filtered.filter((t) => t.status === 'cancelled');

  const totalEarned   = completed.reduce((s, t) => s + (t.consultationFee || 0), 0);
  const totalExpected = confirmed.reduce((s, t) => s + (t.totalAmount || 0), 0);
  const totalPending  = pending.reduce((s, t) => s + (t.totalAmount || 0), 0);
  const totalLost     = cancelled.reduce((s, t) => s + (t.consultationFee || 0), 0);
  const cashHandling  = completed.reduce((s, t) => s + (t.extraCharge || 0), 0);

  const PERIODS = [
    { key: 'today', label: 'Today' },
    { key: 'week',  label: 'This Week' },
    { key: 'month', label: 'This Month' },
    { key: 'all',   label: 'All Time' },
  ] as const;

  const rows = [
    { label: 'Total Consultations',  value: filtered.length,         icon: 'calendar',       color: Colors.primary, isMoney: false },
    { label: 'Completed',            value: completed.length,        icon: 'checkmark-done', color: '#6366F1',      isMoney: false },
    { label: 'Confirmed (upcoming)', value: confirmed.length,        icon: 'checkmark',      color: '#10B981',      isMoney: false },
    { label: 'Cancelled',            value: cancelled.length,        icon: 'close-circle',   color: '#EF4444',      isMoney: false },
    { label: 'Consultation Earned',  value: totalEarned,             icon: 'wallet',         color: '#10B981',      isMoney: true  },
    { label: 'Expected (confirmed)', value: totalExpected,           icon: 'time',           color: '#F59E0B',      isMoney: true  },
    { label: 'Pending Payments',     value: totalPending,            icon: 'hourglass',      color: '#F59E0B',      isMoney: true  },
    { label: 'Cash Handling Fees',   value: cashHandling,            icon: 'cash',           color: '#6366F1',      isMoney: true  },
    { label: 'Lost (cancelled)',     value: totalLost,               icon: 'trending-down',  color: '#EF4444',      isMoney: true  },
  ];

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }}>

        {/* Header */}
        <View style={styles.summaryModalHeader}>
          <TouchableOpacity onPress={onClose} style={styles.summaryBackBtn}>
            <Ionicons name="arrow-back" size={22} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.summaryModalTitle}>Payment Summary</Text>
        </View>

        {/* Period Selector */}
        <View style={styles.periodRow}>
          {PERIODS.map((p) => (
            <TouchableOpacity
              key={p.key}
              style={[styles.periodTab, period === p.key && styles.periodTabActive]}
              onPress={() => setPeriod(p.key)}
            >
              <Text style={[styles.periodTabText, period === p.key && styles.periodTabTextActive]}>
                {p.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <ScrollView style={{ flex: 1, paddingHorizontal: Spacing.xxl }} showsVerticalScrollIndicator={false}>

          {/* Big Earned Card */}
          <View style={styles.bigEarnCard}>
            <Text style={styles.bigEarnLabel}>Total Earned · {PERIODS.find(p => p.key === period)?.label}</Text>
            <Text style={styles.bigEarnAmount}>₹{totalEarned.toLocaleString('en-IN')}</Text>
            <Text style={styles.bigEarnSub}>from {completed.length} completed consultation{completed.length !== 1 ? 's' : ''}</Text>
          </View>

          {/* Summary Rows */}
          <View style={styles.summaryRows}>
            {rows.map((r, i) => (
              <View key={i} style={[styles.summaryRowItem, i < rows.length - 1 && styles.summaryRowBorder]}>
                <View style={[styles.summaryRowIcon, { backgroundColor: r.color + '18' }]}>
                  <Ionicons name={r.icon as any} size={16} color={r.color} />
                </View>
                <Text style={styles.summaryRowLabel}>{r.label}</Text>
                <Text style={[styles.summaryRowValue, { color: r.color }]}>
                  {r.isMoney ? `₹${(r.value as number).toLocaleString('en-IN')}` : r.value}
                </Text>
              </View>
            ))}
          </View>

          {/* Day-by-day for this period */}
          {filtered.length > 0 && (
            <View style={styles.breakdownSection}>
              <Text style={styles.breakdownTitle}>Breakdown by Date</Text>
              {(() => {
                const byDate: Record<string, Transaction[]> = {};
                filtered.forEach((t) => {
                  const key = toDate(t.appointmentDate || t.createdAt)
                    ?.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) ?? '—';
                  if (!byDate[key]) byDate[key] = [];
                  byDate[key].push(t);
                });
                return Object.entries(byDate).map(([date, txs]) => {
                  const dayEarned = txs.filter(t => t.status === 'completed').reduce((s, t) => s + t.consultationFee, 0);
                  return (
                    <View key={date} style={styles.dayRow}>
                      <Text style={styles.dayLabel}>{date}</Text>
                      <View style={styles.dayRight}>
                        <Text style={styles.dayCount}>{txs.length} patients</Text>
                        <Text style={styles.dayEarned}>₹{dayEarned}</Text>
                      </View>
                    </View>
                  );
                });
              })()}
            </View>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function Earnings() {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [doctorData, setDoctorData]     = useState<any>(null);
  const [loading, setLoading]           = useState(true);
  const [refreshing, setRefreshing]     = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'completed' | 'confirmed' | 'pending' | 'cancelled'>('all');

  // Modals
  const [chargesModal, setChargesModal]   = useState(false);
  const [summaryModal, setSummaryModal]   = useState(false);

  // ── Fetch ──────────────────────────────────────────────────────────────────

  const fetchData = async () => {
    if (!user?.uid) return;
    try {
      // Doctor profile (for current fee)
      const userSnap = await getDoc(doc(db, 'users', user.uid));
      if (userSnap.exists()) setDoctorData({ uid: user.uid, ...userSnap.data() });

      // All bookings for this doctor
      const snap = await getDocs(
        query(
          collection(db, 'bookings'),
          where('doctorId', '==', user.uid),
          orderBy('createdAt', 'desc'),
        )
      );
      setTransactions(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Transaction)));
    } catch (e) {
      console.error('Earnings fetch error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(useCallback(() => { fetchData(); }, []));
  const onRefresh = () => { setRefreshing(true); fetchData(); };

  // ── Computed stats ─────────────────────────────────────────────────────────

  const completed  = transactions.filter((t) => t.status === 'completed');
  const confirmed  = transactions.filter((t) => t.status === 'confirmed');
  const pending    = transactions.filter((t) => t.status === 'pending');

  const totalEarned   = completed.reduce((s, t) => s + (t.consultationFee || 0), 0);
  const totalExpected = confirmed.reduce((s, t) => s + (t.totalAmount || 0), 0);
  const totalPending  = pending.reduce((s, t) => s + (t.totalAmount || 0), 0);

  const currentFee = doctorData?.fees ?? 699;

  // ── Filter ────────────────────────────────────────────────────────────────

  const filtered = transactions.filter((t) => activeFilter === 'all' || t.status === activeFilter);

  const FILTER_TABS = [
    { key: 'all',       label: 'All',       count: transactions.length },
    { key: 'completed', label: 'Completed', count: completed.length },
    { key: 'confirmed', label: 'Confirmed', count: confirmed.length },
    { key: 'pending',   label: 'Pending',   count: pending.length },
  ] as const;

  // ──────────────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: C.bg }]} edges={['top']}>

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Earnings</Text>
          <Text style={styles.subtitle}>{transactions.length} total transactions</Text>
        </View>
        <TouchableOpacity style={styles.summaryBtn} onPress={() => setSummaryModal(true)} activeOpacity={0.8}>
          <Ionicons name="bar-chart" size={16} color={Colors.primary} />
          <Text style={styles.summaryBtnText}>Summary</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={Colors.primary} style={styles.loader} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} colors={[Colors.primary]} />}
        >
          {/* Earned Banner */}
          <View style={styles.earnBanner}>
            <View style={styles.earnBannerLeft}>
              <Text style={styles.earnBannerLabel}>Total Earned</Text>
              <Text style={styles.earnBannerAmount}>₹{totalEarned.toLocaleString('en-IN')}</Text>
              <Text style={styles.earnBannerSub}>from {completed.length} completed consultations</Text>
            </View>
            <View style={styles.earnBannerIcon}>
              <Ionicons name="wallet" size={32} color={Colors.primary} />
            </View>
          </View>

          {/* Stat Cards */}
          <View style={styles.statsGrid}>
            <View style={[styles.statCard, { backgroundColor: '#D1FAE5' }]}>
              <Ionicons name="checkmark-done" size={20} color="#10B981" />
              <Text style={[styles.statValue, { color: '#065F46' }]}>{completed.length}</Text>
              <Text style={styles.statLabel}>Completed</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: Colors.primaryFaded }]}>
              <Ionicons name="time" size={20} color={Colors.primary} />
              <Text style={[styles.statValue, { color: Colors.primary }]}>₹{totalExpected.toLocaleString('en-IN')}</Text>
              <Text style={styles.statLabel}>Expected</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: '#FEF3C7' }]}>
              <Ionicons name="hourglass" size={20} color="#D97706" />
              <Text style={[styles.statValue, { color: '#92400E' }]}>₹{totalPending.toLocaleString('en-IN')}</Text>
              <Text style={styles.statLabel}>Pending</Text>
            </View>
          </View>

          {/* Consulting Fee Card */}
          <View style={styles.feeCard}>
            <View style={styles.feeCardLeft}>
              <Text style={styles.feeCardTitle}>Consulting Fee</Text>
              <Text style={styles.feeCardAmount}>₹{currentFee}/-</Text>
              <Text style={styles.feeCardNote}>per consultation · +₹25 cash charge</Text>
            </View>
            <TouchableOpacity style={styles.updateFeeBtn} onPress={() => setChargesModal(true)} activeOpacity={0.8}>
              <Ionicons name="create-outline" size={16} color={Colors.primary} />
              <Text style={styles.updateFeeBtnText}>Update</Text>
            </TouchableOpacity>
          </View>

          {/* Filter Tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            style={styles.tabsWrap} contentContainerStyle={styles.tabsContent}>
            {FILTER_TABS.map((t) => (
              <TouchableOpacity
                key={t.key}
                style={[styles.tab, activeFilter === t.key && styles.tabActive]}
                onPress={() => setActiveFilter(t.key)}
              >
                <Text style={[styles.tabText, activeFilter === t.key && styles.tabTextActive]}>{t.label}</Text>
                {t.count > 0 && (
                  <View style={[styles.tabBadge, activeFilter === t.key && styles.tabBadgeActive]}>
                    <Text style={[styles.tabBadgeText, activeFilter === t.key && styles.tabBadgeTextActive]}>{t.count}</Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Transaction List */}
          <View style={styles.txSection}>
            <Text style={styles.txSectionTitle}>Transaction History</Text>

            {filtered.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="receipt-outline" size={44} color={Colors.borderLight} />
                <Text style={styles.emptyText}>No {activeFilter !== 'all' ? activeFilter : ''} transactions</Text>
              </View>
            ) : (
              filtered.map((tx) => {
                const isCompleted = tx.status === 'completed';
                const isCancelled = tx.status === 'cancelled';
                const d = toDate(tx.appointmentDate || tx.createdAt);
                return (
                  <View key={tx.id} style={styles.txCard}>
                    {/* Left icon */}
                    <View style={[styles.txIcon, { backgroundColor: getStatusColor(tx.status) + '18' }]}>
                      <Ionicons
                        name={isCompleted ? 'checkmark-circle' : isCancelled ? 'close-circle' : tx.status === 'confirmed' ? 'checkmark' : 'time'}
                        size={22}
                        color={getStatusColor(tx.status)}
                      />
                    </View>

                    {/* Info */}
                    <View style={styles.txInfo}>
                      <Text style={styles.txPatient}>{tx.patientName}</Text>
                      <View style={styles.txMeta}>
                        <Ionicons name="calendar-outline" size={11} color={Colors.textTertiary} />
                        <Text style={styles.txMetaText}>{formatDate(tx.appointmentDate || tx.createdAt, { day: 'numeric', month: 'short' })}</Text>
                        {tx.queueNumber != null && <>
                          <Text style={styles.txMetaDot}>·</Text>
                          <Text style={styles.txMetaText}>Queue #{tx.queueNumber}</Text>
                        </>}
                        {tx.patientAge != null && <>
                          <Text style={styles.txMetaDot}>·</Text>
                          <Text style={styles.txMetaText}>{tx.patientAge} yrs</Text>
                        </>}
                      </View>
                      {tx.symptoms && (
                        <Text style={styles.txSymptoms} numberOfLines={1}>{tx.symptoms}</Text>
                      )}
                    </View>

                    {/* Amount + status */}
                    <View style={styles.txRight}>
                      <Text style={[styles.txAmount, { color: isCompleted ? '#10B981' : isCancelled ? '#EF4444' : Colors.text }]}>
                        {isCompleted ? '+' : isCancelled ? '-' : ''}₹{isCompleted ? tx.consultationFee : tx.totalAmount || 0}
                      </Text>
                      <View style={[styles.txStatusBadge, { backgroundColor: getStatusColor(tx.status) + '18' }]}>
                        <Text style={[styles.txStatusText, { color: getStatusColor(tx.status) }]}>
                          {getStatusLabel(tx.status)}
                        </Text>
                      </View>
                      {tx.paymentMethod === 'cash_on_counter' && (
                        <View style={styles.cashBadge}>
                          <Ionicons name="cash-outline" size={10} color={Colors.textTertiary} />
                          <Text style={styles.cashBadgeText}>Cash</Text>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </View>

          <View style={{ height: 32 }} />
        </ScrollView>
      )}

      {/* Update Charges Modal */}
      <UpdateChargesModal
        visible={chargesModal}
        onClose={() => setChargesModal(false)}
        currentFee={currentFee}
        onSaved={(newFee) => {
          setDoctorData((prev: any) => ({ ...prev, fees: newFee }));
        }}
      />

      {/* Payment Summary Modal */}
      <PaymentSummaryModal
        visible={summaryModal}
        onClose={() => setSummaryModal(false)}
        transactions={transactions}
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  loader: { marginTop: 100 },

  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: Spacing.xxl, paddingTop: Spacing.lg, paddingBottom: Spacing.md },
  title: { fontSize: FontSize.xxxl, fontWeight: FontWeight.bold, color: Colors.text },
  subtitle: { fontSize: FontSize.sm, color: Colors.textSecondary, marginTop: 2 },
  summaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.primaryFaded, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, borderWidth: 1, borderColor: Colors.primary + '30' },
  summaryBtnText: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.primary },

  // Earn Banner
  earnBanner: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: Spacing.xxl, marginBottom: Spacing.lg, backgroundColor: Colors.primaryFaded, borderRadius: BorderRadius.lg, padding: Spacing.xl, borderWidth: 1, borderColor: Colors.primary + '30' },
  earnBannerLeft: { flex: 1 },
  earnBannerLabel: { fontSize: FontSize.sm, color: Colors.primary, fontWeight: FontWeight.semibold },
  earnBannerAmount: { fontSize: 32, fontWeight: FontWeight.bold, color: Colors.text, marginTop: 4 },
  earnBannerSub: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 4 },
  earnBannerIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: Colors.surface, justifyContent: 'center', alignItems: 'center', ...Shadow.sm },

  // Stats Grid
  statsGrid: { flexDirection: 'row', paddingHorizontal: Spacing.xxl, gap: Spacing.md, marginBottom: Spacing.lg },
  statCard: { flex: 1, borderRadius: BorderRadius.md, padding: Spacing.md, alignItems: 'center', gap: 4 },
  statValue: { fontSize: FontSize.md, fontWeight: FontWeight.bold },
  statLabel: { fontSize: 10, color: Colors.textSecondary, fontWeight: FontWeight.medium },

  // Fee Card
  feeCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: Spacing.xxl, marginBottom: Spacing.lg, backgroundColor: Colors.surface, borderRadius: BorderRadius.lg, padding: Spacing.lg, borderWidth: 1, borderColor: Colors.borderLight, ...Shadow.sm },
  feeCardLeft: { flex: 1 },
  feeCardTitle: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: FontWeight.medium },
  feeCardAmount: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, color: Colors.text, marginTop: 2 },
  feeCardNote: { fontSize: FontSize.xs, color: Colors.textTertiary, marginTop: 2 },
  updateFeeBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: Colors.primaryFaded, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, borderWidth: 1, borderColor: Colors.primary + '40' },
  updateFeeBtnText: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.primary },

  // Tabs
  tabsWrap: { maxHeight: 52, paddingLeft: Spacing.xxl, marginBottom: Spacing.lg },
  tabsContent: { gap: Spacing.sm, paddingRight: Spacing.xxl, alignItems: 'center' },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, borderRadius: BorderRadius.full, backgroundColor: Colors.surfaceAlt },
  tabActive: { backgroundColor: Colors.primary },
  tabText: { fontSize: FontSize.sm, fontWeight: FontWeight.medium, color: Colors.textSecondary },
  tabTextActive: { color: '#fff' },
  tabBadge: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: Colors.border, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  tabBadgeActive: { backgroundColor: 'rgba(255,255,255,0.3)' },
  tabBadgeText: { fontSize: 10, fontWeight: '700', color: Colors.textSecondary },
  tabBadgeTextActive: { color: '#fff' },

  // Transactions
  txSection: { paddingHorizontal: Spacing.xxl },
  txSectionTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text, marginBottom: Spacing.lg },
  txCard: { flexDirection: 'row', backgroundColor: Colors.surface, borderRadius: BorderRadius.md, padding: Spacing.lg, marginBottom: Spacing.md, ...Shadow.sm, borderWidth: 1, borderColor: Colors.borderLight },
  txIcon: { width: 46, height: 46, borderRadius: BorderRadius.sm, justifyContent: 'center', alignItems: 'center' },
  txInfo: { flex: 1, marginLeft: Spacing.md },
  txPatient: { fontSize: FontSize.md, fontWeight: FontWeight.semibold, color: Colors.text },
  txMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3, flexWrap: 'wrap' },
  txMetaText: { fontSize: FontSize.xs, color: Colors.textSecondary },
  txMetaDot: { fontSize: FontSize.xs, color: Colors.textTertiary },
  txSymptoms: { fontSize: FontSize.xs, color: Colors.textTertiary, marginTop: 3 },
  txRight: { justifyContent: 'center', alignItems: 'flex-end', gap: 4 },
  txAmount: { fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  txStatusBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  txStatusText: { fontSize: 10, fontWeight: '700' },
  cashBadge: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  cashBadgeText: { fontSize: 10, color: Colors.textTertiary },

  emptyCard: { backgroundColor: Colors.surface, borderRadius: BorderRadius.md, padding: Spacing.xxxl, alignItems: 'center', ...Shadow.sm, borderWidth: 1, borderColor: Colors.borderLight },
  emptyText: { fontSize: FontSize.md, color: Colors.textTertiary, marginTop: Spacing.md },

  // Shared Modal
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: Colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: Spacing.xxl, paddingTop: Spacing.md, paddingBottom: 40, ...Shadow.lg },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.border, alignSelf: 'center', marginBottom: Spacing.lg },
  sheetTitle: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text, marginBottom: 4 },
  sheetSub: { fontSize: FontSize.sm, color: Colors.textSecondary, marginBottom: Spacing.xl },

  // Update Fee Modal
  currentFeeLabel: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.textSecondary, marginBottom: Spacing.sm },
  currentFeeBox: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.sm, backgroundColor: Colors.surfaceAlt, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, marginBottom: Spacing.xl, borderWidth: 1, borderColor: Colors.border },
  currentFeeAmt: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, color: Colors.primary },
  currentFeeNote: { fontSize: FontSize.sm, color: Colors.textSecondary },
  fieldLabel: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.text, marginBottom: Spacing.sm },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.lg },
  preset: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, borderRadius: BorderRadius.md, backgroundColor: Colors.surfaceAlt, borderWidth: 1.5, borderColor: Colors.border },
  presetActive: { backgroundColor: Colors.primaryFaded, borderColor: Colors.primary },
  presetText: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.textSecondary },
  presetTextActive: { color: Colors.primary },
  feeInputRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surfaceAlt, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.lg, height: 56, borderWidth: 1.5, borderColor: Colors.border, marginBottom: Spacing.lg },
  feeRupee: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, color: Colors.primary, marginRight: 4 },
  feeInput: { flex: 1, fontSize: FontSize.xxl, fontWeight: FontWeight.bold, color: Colors.text },
  feeInputSuffix: { fontSize: FontSize.sm, color: Colors.textSecondary },
  noteBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: Colors.primaryFaded, borderRadius: BorderRadius.md, padding: Spacing.lg, marginBottom: Spacing.xl, borderWidth: 1, borderColor: Colors.primary + '30' },
  noteText: { flex: 1, fontSize: FontSize.xs, color: Colors.textSecondary, lineHeight: 18 },
  saveBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.md, height: 54, justifyContent: 'center', alignItems: 'center', ...Shadow.md },
  saveBtnText: { color: '#fff', fontSize: FontSize.lg, fontWeight: FontWeight.bold },

  // Payment Summary Modal
  summaryModalHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.xxl, paddingVertical: Spacing.lg, borderBottomWidth: 1, borderBottomColor: Colors.border, gap: Spacing.md, backgroundColor: Colors.surface },
  summaryBackBtn: { width: 36, height: 36, justifyContent: 'center' },
  summaryModalTitle: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text },

  periodRow: { flexDirection: 'row', paddingHorizontal: Spacing.xxl, paddingVertical: Spacing.md, gap: Spacing.sm },
  periodTab: { flex: 1, paddingVertical: Spacing.sm, borderRadius: BorderRadius.md, backgroundColor: Colors.surfaceAlt, alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
  periodTabActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  periodTabText: { fontSize: 11, fontWeight: FontWeight.semibold, color: Colors.textSecondary },
  periodTabTextActive: { color: '#fff' },

  bigEarnCard: { backgroundColor: Colors.primaryFaded, borderRadius: BorderRadius.lg, padding: Spacing.xl, marginVertical: Spacing.lg, borderWidth: 1, borderColor: Colors.primary + '30', alignItems: 'center' },
  bigEarnLabel: { fontSize: FontSize.sm, color: Colors.primary, fontWeight: FontWeight.semibold },
  bigEarnAmount: { fontSize: 36, fontWeight: FontWeight.bold, color: Colors.text, marginTop: 4 },
  bigEarnSub: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 4 },

  summaryRows: { backgroundColor: Colors.surface, borderRadius: BorderRadius.lg, borderWidth: 1, borderColor: Colors.borderLight, marginBottom: Spacing.xl, overflow: 'hidden' },
  summaryRowItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.lg, gap: Spacing.md },
  summaryRowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.borderLight },
  summaryRowIcon: { width: 32, height: 32, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  summaryRowLabel: { flex: 1, fontSize: FontSize.sm, color: Colors.textSecondary },
  summaryRowValue: { fontSize: FontSize.md, fontWeight: FontWeight.bold },

  breakdownSection: { marginBottom: Spacing.xl },
  breakdownTitle: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.text, marginBottom: Spacing.md },
  dayRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: BorderRadius.sm, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, marginBottom: 6, borderWidth: 1, borderColor: Colors.borderLight },
  dayLabel: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.text },
  dayRight: { alignItems: 'flex-end' },
  dayCount: { fontSize: FontSize.xs, color: Colors.textSecondary },
  dayEarned: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: '#10B981' },
});