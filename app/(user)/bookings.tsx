import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Modal,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { BlurView } from 'expo-blur';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  collection, query, where, getDocs, orderBy,
  doc, updateDoc, Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase';

// ─── Design Tokens (Matches Home) ─────────────────────────────────────────────

const T = {
  bg:           '#0D0604',
  surface:      'rgba(255,255,255,0.05)',
  surfaceAlt:   'rgba(255,255,255,0.02)',
  accent:       '#D95315',
  accentFaint:  'rgba(217,83,21,0.15)',
  accentMid:    '#F07D43',
  ink:          '#FFFFFF',
  inkMid:       '#A1A1AA',
  inkFaint:     '#8A7A70',
  border:       'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.15)',
  gold:         '#FCD34D',
  goldFaint:    'rgba(252, 211, 77, 0.15)',
  green:        '#0E8A5E',
  greenFaint:   'rgba(14, 138, 94, 0.15)',
  error:        '#F87171',
  errorFaint:   'rgba(248, 113, 113, 0.15)',
  purple:       '#A78BFA',
  purpleFaint:  'rgba(167, 139, 250, 0.15)',
};

// ─── Types ────────────────────────────────────────────────────────────────────

interface Booking {
  id: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty?: string;
  patientName: string;
  patientAge: number;
  symptoms: string;
  existingConditions?: string;
  notes?: string;
  appointmentDate: any;
  appointmentDateStr: string;
  appointmentDay: string;
  appointmentDateHint?: string;
  queueNumber: number;
  paymentMethod: string;
  consultationFee: number;
  extraCharge: number;
  totalAmount: number;
  paymentStatus: string;
  isFreeConsultation?: boolean;
  status: string;
  confirmedByDoctor: boolean;
  createdAt: any;
  isCallback?: boolean;
  callbackReason?: string;
  callbackNote?: string;
}

const TABS = ['all', 'pending', 'confirmed', 'completed', 'cancelled'] as const;
type Tab = typeof TABS[number];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const getStatusColor = (status?: string) => {
  switch (status) {
    case 'confirmed':  return T.green;
    case 'pending':    return T.gold;
    case 'cancelled':  return T.error;
    case 'completed':  return '#3B82F6'; // distinct blue for completed
    default:           return T.inkFaint;
  }
};

const getStatusLabel = (status: string | undefined, t: any) => {
  switch (status) {
    case 'confirmed':  return t('tab_confirmed');
    case 'pending':    return t('not_confirmed_yet');
    case 'cancelled':  return t('tab_cancelled');
    case 'completed':  return t('tab_completed');
    default:           return t('tab_pending');
  }
};

const formatDate = (ts: any, hint?: string) => {
  if (!ts) return hint || 'Date not set';
  const date = ts?.toDate ? ts.toDate() : (ts?.seconds ? new Date(ts.seconds * 1000) : new Date(ts));
  if (isNaN(date.getTime())) return hint || 'Date not set';
  return date.toLocaleDateString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });
};

const formatDateDay = (ts: any) => {
  if (!ts) return '--';
  const date = ts?.toDate ? ts.toDate() : (ts?.seconds ? new Date(ts.seconds * 1000) : new Date(ts));
  if (isNaN(date.getTime())) return '--';
  return date.getDate().toString().padStart(2, '0');
};

const formatDateMonth = (ts: any) => {
  if (!ts) return 'TBD';
  const date = ts?.toDate ? ts.toDate() : (ts?.seconds ? new Date(ts.seconds * 1000) : new Date(ts));
  if (isNaN(date.getTime())) return 'TBD';
  return date.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase();
};

const cancelReasons = [
  { key: 'not_available', label: 'Not Available' },
  { key: 'emergency',     label: 'Emergency' },
  { key: 'mistake',       label: 'Booked by Mistake' },
  { key: 'other',         label: 'Other' },
];

// ─── Booking Detail Modal ─────────────────────────────────────────────────────

function BookingDetailModal({ booking, visible, onClose, onCancel }: {
  booking: Booking | null;
  visible: boolean;
  onClose: () => void;
  onCancel: (booking: Booking) => void;
}) {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  
  if (!booking) return null;
  const canCancel = booking.status === 'pending' || booking.status === 'confirmed';

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <BlurView intensity={20} tint="dark" style={s.overlay}>
        <Pressable style={s.overlayPressable} onPress={onClose} />
      </BlurView>
      <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 24) }]}>
        <View style={s.handle} />

        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Status Banner */}
          <View style={[s.statusBanner, { backgroundColor: getStatusColor(booking.status) + '1A' }]}>
            <View style={[s.statusDot, { backgroundColor: getStatusColor(booking.status) }]} />
            <Text style={[s.statusBannerText, { color: getStatusColor(booking.status) }]}>
              {getStatusLabel(booking.status, t)}
            </Text>
            {!booking.confirmedByDoctor && booking.status === 'pending' && (
              <Text style={s.awaitingText}>{t('awaiting_doc_confirmation')}</Text>
            )}
          </View>

          {/* Doctor Info */}
          <View style={s.detailSection}>
            <Text style={s.detailSectionTitle}>{t('doctor')}</Text>
            <Text style={s.detailDoctorName}>{t('doctor')} {booking.doctorName}</Text>
            {booking.doctorSpecialty && (
              <Text style={s.detailSub}>{booking.doctorSpecialty}</Text>
            )}
          </View>

          {/* Callback Info Box */}
          {booking.isCallback && (
            <View style={s.callbackInfoBox}>
              <Ionicons name="call" size={15} color={T.purple} />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={s.callbackInfoTitle}>{t('callback_appointment')}</Text>
                {booking.callbackReason && <Text style={s.callbackInfoReason}>{booking.callbackReason}</Text>}
                {booking.callbackNote ? <Text style={s.callbackInfoNote}>{booking.callbackNote}</Text> : null}
              </View>
            </View>
          )}

          {/* Appointment Info */}
          <View style={s.detailSection}>
            <Text style={s.detailSectionTitle}>{t('appointment_calendar')}</Text>
            <View style={s.detailRow}>
              <Ionicons name="calendar-outline" size={16} color={T.inkFaint} />
              <Text style={s.detailRowText}>
                {booking.isCallback
                  ? (booking.appointmentDateHint || formatDate(booking.appointmentDate, t('date_not_set')))
                  : formatDate(booking.appointmentDate, booking.appointmentDateHint)}
              </Text>
            </View>
            {/* Show hint note if no real timestamp */}
            {!booking.appointmentDate && booking.appointmentDateHint && (
              <View style={s.dateHintRow}>
                <Ionicons name="information-circle-outline" size={13} color={T.accent} />
                <Text style={s.dateHintText}>{t('doctors_note')} "{booking.appointmentDateHint}"</Text>
              </View>
            )}
            {booking.queueNumber > 0 && (
              <View style={s.detailRow}>
                <Ionicons name="people-outline" size={16} color={T.inkFaint} />
                <Text style={s.detailRowText}>{t('queue_number')} <Text style={s.detailHighlight}>#{booking.queueNumber}</Text></Text>
              </View>
            )}
          </View>

          {/* Patient Info */}
          <View style={s.detailSection}>
            <Text style={s.detailSectionTitle}>{t('patient_details')}</Text>
            <View style={s.detailRow}>
              <Ionicons name="person-outline" size={16} color={T.inkFaint} />
              <Text style={s.detailRowText}>{booking.patientName}, {booking.patientAge} {t('yrs')}</Text>
            </View>
            <View style={[s.detailRow, { alignItems: 'flex-start' }]}>
              <Ionicons name="fitness-outline" size={16} color={T.inkFaint} style={{ marginTop: 2 }} />
              {/* Strip [CALLBACK] prefix from symptoms */}
              <Text style={[s.detailRowText, { flex: 1 }]}>{booking.symptoms?.replace('[CALLBACK] ', '') ?? '—'}</Text>
            </View>
            {!!booking.existingConditions && (
              <View style={[s.detailRow, { alignItems: 'flex-start' }]}>
                <Ionicons name="medkit-outline" size={16} color={T.inkFaint} style={{ marginTop: 2 }} />
                <Text style={[s.detailRowText, { flex: 1 }]}>{booking.existingConditions}</Text>
              </View>
            )}
            {!!booking.notes && !booking.isCallback && (
              <View style={[s.detailRow, { alignItems: 'flex-start' }]}>
                <Ionicons name="document-text-outline" size={16} color={T.inkFaint} style={{ marginTop: 2 }} />
                <Text style={[s.detailRowText, { flex: 1 }]}>{booking.notes}</Text>
              </View>
            )}
          </View>

          {/* Payment */}
          <View style={s.detailSection}>
            <Text style={s.detailSectionTitle}>{t('payment_card')}</Text>
            {booking.isFreeConsultation || booking.paymentMethod === 'free' ? (
              <View style={s.freeConsultBox}>
                <Ionicons name="gift" size={18} color={T.green} />
                <Text style={s.freeConsultText}>{t('free_consult_note')}</Text>
              </View>
            ) : (
              <>
                <View style={s.paymentGrid}>
                  <View style={s.paymentCell}>
                    <Text style={s.paymentLabel}>{t('consultation')}</Text>
                    <Text style={s.paymentValue}>₹{booking.consultationFee}</Text>
                  </View>
                  <View style={s.paymentCell}>
                    <Text style={s.paymentLabel}>{t('handling_charge')}</Text>
                    <Text style={[s.paymentValue, { color: T.gold }]}>+₹{booking.extraCharge}</Text>
                  </View>
                  <View style={[s.paymentCell, s.paymentTotalCell]}>
                    <Text style={s.paymentTotalLabel}>{t('total_payable')}</Text>
                    <Text style={s.paymentTotalValue}>₹{booking.totalAmount}</Text>
                  </View>
                </View>
                <View style={s.payMethodRow}>
                  <Ionicons name="cash-outline" size={16} color={T.inkFaint} />
                  <Text style={s.detailRowText}>{t('cash_on_counter')}</Text>
                </View>
              </>
            )}
          </View>

          <View style={{ height: 16 }} />
        </ScrollView>

        {canCancel && (
          <View style={s.sheetFooter}>
            <TouchableOpacity
              style={s.cancelBookingBtn}
              onPress={() => { onClose(); setTimeout(() => onCancel(booking), 300); }}
              activeOpacity={0.8}
            >
              <Ionicons name="close-circle-outline" size={20} color={T.error} />
              <Text style={s.cancelBookingBtnText}>{t('cancel_booking')}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function Bookings() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  
  const [bookings, setBookings]           = useState<Booking[]>([]);
  const [loading, setLoading]             = useState(true);
  const [refreshing, setRefreshing]       = useState(false);
  const [activeTab, setActiveTab]         = useState<Tab>('all');

  // Detail modal
  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

  // Cancel modal
  const [cancelVisible, setCancelVisible]   = useState(false);
  const [cancelTarget, setCancelTarget]     = useState<Booking | null>(null);
  const [cancelReasonType, setCancelReasonType] = useState('other');
  const [cancelReason, setCancelReason]     = useState('');
  const [cancelling, setCancelling]         = useState(false);

  // ── Fetch from Firestore ────────────────────────────────────────────────

  const fetchBookings = async () => {
    if (!user?.uid) return;
    try {
      const snap = await getDocs(
        query(
          collection(db, 'bookings'),
          where('userId', '==', user.uid),
          orderBy('createdAt', 'desc'),
        )
      );
      setBookings(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Booking)));
    } catch (e) {
      console.error('Bookings fetch error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(useCallback(() => { fetchBookings(); }, []));

  const onRefresh = () => { setRefreshing(true); fetchBookings(); };

  // ── Filter ──────────────────────────────────────────────────────────────

  const filtered = bookings.filter((b) => activeTab === 'all' || b.status === activeTab);

  const tabCount = (tab: Tab) =>
    tab === 'all' ? bookings.length : bookings.filter((b) => b.status === tab).length;

  // ── Cancel ──────────────────────────────────────────────────────────────

  const openCancel = (booking: Booking) => {
    setCancelTarget(booking);
    setCancelReason('');
    setCancelReasonType('other');
    setCancelVisible(true);
  };

  const confirmCancel = async () => {
    if (!cancelReason.trim()) {
      Alert.alert('Required', 'Please describe your reason for cancellation');
      return;
    }
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await updateDoc(doc(db, 'bookings', cancelTarget.id), {
        status: 'cancelled',
        cancelledAt: Timestamp.now(),
        cancelReasonType,
        cancelReason,
        cancelledBy: 'patient',
      });
      setCancelVisible(false);
      fetchBookings();
      Alert.alert('Booking Cancelled', 'Your booking has been cancelled successfully.');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to cancel booking');
    } finally {
      setCancelling(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.title}>{t('my_bookings')}</Text>
        <Text style={s.subtitle}>{bookings.length} {t(bookings.length !== 1 ? 'appointments' : 'appointment')}</Text>
      </View>

      {/* Tabs */}
      <ScrollView
        horizontal showsHorizontalScrollIndicator={false}
        style={s.tabsContainer} contentContainerStyle={s.tabsContent}
      >
        {TABS.map((tab) => {
          const count = tabCount(tab);
          return (
            <TouchableOpacity
              key={tab}
              style={[s.tab, activeTab === tab && s.tabActive]}
              onPress={() => setActiveTab(tab)}
              activeOpacity={0.8}
            >
              <Text style={[s.tabText, activeTab === tab && s.tabTextActive]}>
                {t(('tab_' + tab) as any)}
              </Text>
              {count > 0 && (
                <View style={[s.tabBadge, activeTab === tab && s.tabBadgeActive]}>
                  <Text style={[s.tabBadgeText, activeTab === tab && s.tabBadgeTextActive]}>
                    {count}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Content */}
      {loading ? (
        <ActivityIndicator size="large" color={T.accent} style={s.loader} />
      ) : filtered.length === 0 ? (
        <View style={s.empty}>
          <Ionicons name="calendar-outline" size={64} color={T.borderStrong} />
          <Text style={s.emptyTitle}>{t('no_bookings_found')}</Text>
          <Text style={s.emptySub}>
            {activeTab !== 'all' ? t('no_tab_bookings').replace('{tab}', t(('tab_' + activeTab) as any)) : t('havent_made_bookings')}
          </Text>
        </View>
      ) : (
        <ScrollView
          style={s.list}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 140 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={T.accent} />
          }
        >
          {filtered.map((booking) => {
            const statusColor = getStatusColor(booking.status);
            const isTBD = !booking.appointmentDate;
            
            return (
              <TouchableOpacity
                key={booking.id}
                style={[s.ticketCard, { borderColor: statusColor + '40' }]}
                onPress={() => { setSelectedBooking(booking); setDetailVisible(true); }}
                activeOpacity={0.9}
              >
                {/* Left: Date or Icon */}
                <View style={[s.ticketLeft, { backgroundColor: statusColor + '10' }]}>
                  {isTBD || booking.isCallback ? (
                    <Ionicons name={booking.isCallback ? "call" : "calendar"} size={28} color={statusColor} />
                  ) : (
                    <>
                      <Text style={[s.ticketDay, { color: statusColor }]}>{formatDateDay(booking.appointmentDate)}</Text>
                      <Text style={[s.ticketMonth, { color: statusColor }]}>{formatDateMonth(booking.appointmentDate)}</Text>
                    </>
                  )}
                </View>

                {/* Divider */}
                <View style={s.ticketDivider}>
                  <View style={[s.ticketNotchTop, { borderColor: statusColor + '40' }]} />
                  <View style={[s.ticketDashedLine, { borderColor: statusColor + '40' }]} />
                  <View style={[s.ticketNotchBottom, { borderColor: statusColor + '40' }]} />
                </View>

                {/* Right: Info */}
                <View style={s.ticketRight}>
                  <View style={s.ticketHeaderRow}>
                    <Text style={s.ticketDoctorName} numberOfLines={1}>{t('doctor')} {booking.doctorName}</Text>
                    <View style={[s.ticketBadge, { backgroundColor: statusColor + '20' }]}>
                      <Text style={[s.ticketBadgeText, { color: statusColor }]}>
                        {getStatusLabel(booking.status, t)}
                      </Text>
                    </View>
                  </View>
                  <Text style={s.ticketSpecialty} numberOfLines={1}>{booking.doctorSpecialty || 'General Consultation'}</Text>

                  {booking.isCallback && (
                    <View style={s.ticketCallBadge}>
                      <Ionicons name="call" size={10} color={T.purple} />
                      <Text style={s.ticketCallBadgeText}>{t('callback_request')}</Text>
                    </View>
                  )}

                  <View style={s.ticketDetailsGrid}>
                    <View style={s.ticketDetailItem}>
                      <Ionicons name="people" size={14} color={T.inkFaint} />
                      <Text style={s.ticketDetailText}>Q-#{booking.queueNumber}</Text>
                    </View>
                    <View style={s.ticketDetailItem}>
                      <Ionicons name="person" size={14} color={T.inkFaint} />
                      <Text style={s.ticketDetailText} numberOfLines={1}>{booking.patientName}</Text>
                    </View>
                  </View>

                  <View style={s.ticketFooter}>
                    <View style={[s.ticketPrice, booking.isFreeConsultation && { backgroundColor: T.greenFaint, borderColor: 'rgba(14, 138, 94, 0.2)' }]}>
                      <Text style={[s.ticketPriceText, booking.isFreeConsultation && { color: T.green }]}>
                        {booking.isFreeConsultation ? t('free') : `₹${booking.totalAmount}`}
                      </Text>
                    </View>
                    <Text style={s.ticketTapHint}>{t('view_details')}</Text>
                    <Ionicons name="chevron-forward" size={14} color={T.inkFaint} />
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* Booking Detail Modal */}
      <BookingDetailModal
        booking={selectedBooking}
        visible={detailVisible}
        onClose={() => setDetailVisible(false)}
        onCancel={openCancel}
      />

      {/* Cancel Modal */}
      <Modal visible={cancelVisible} animationType="slide" transparent onRequestClose={() => setCancelVisible(false)}>
        <BlurView intensity={20} tint="dark" style={s.overlay}>
          <Pressable style={s.overlayPressable} onPress={() => setCancelVisible(false)} />
        </BlurView>
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[s.sheet, { maxHeight: '85%', paddingBottom: Math.max(insets.bottom, 24) }]}
        >
          <View style={s.handle} />
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
            <Text style={s.cancelTitle}>{t('cancel_booking')}</Text>
            <Text style={s.cancelSub}>
              {t('doctor')} {cancelTarget?.doctorName} · {
                cancelTarget?.isCallback
                  ? (cancelTarget?.appointmentDateHint || formatDate(cancelTarget?.appointmentDate, t('date_not_set')))
                  : formatDate(cancelTarget?.appointmentDate, cancelTarget?.appointmentDateHint)
              }
            </Text>

            <Text style={s.fieldLabel}>{t('reason')}</Text>
            <View style={s.reasonRow}>
              {cancelReasons.map((r) => (
                <TouchableOpacity
                  key={r.key}
                  style={[s.reasonChip, cancelReasonType === r.key && s.reasonChipActive]}
                  onPress={() => setCancelReasonType(r.key)}
                  activeOpacity={0.8}
                >
                  <Text style={[s.reasonChipText, cancelReasonType === r.key && s.reasonChipTextActive]}>
                    {r.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.fieldLabel}>{t('describe_reason')}</Text>
            <TextInput
              style={s.textArea}
              value={cancelReason}
              onChangeText={setCancelReason}
              placeholder={t('why_cancelling')}
              placeholderTextColor={T.inkFaint}
              multiline
              numberOfLines={3}
            />

            <View style={s.noteBox}>
              <Ionicons name="information-circle-outline" size={16} color={T.accent} />
              <Text style={s.noteText}>
                {t('cancel_no_refund_note')}
              </Text>
            </View>

            <View style={s.cancelActions}>
              <TouchableOpacity style={s.backBtn} onPress={() => setCancelVisible(false)} activeOpacity={0.8}>
                <Text style={s.backBtnText}>{t('back')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.confirmCancelBtn, cancelling && { opacity: 0.6 }]}
                onPress={confirmCancel}
                disabled={cancelling}
                activeOpacity={0.8}
              >
                {cancelling
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={s.confirmCancelBtnText}>{t('cancel_booking')}</Text>}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },

  header: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 8 },
  title: { fontSize: 24, fontWeight: '800', color: T.ink },
  subtitle: { fontSize: 13, color: T.inkMid, marginTop: 4 },

  tabsContainer: { maxHeight: 52, paddingLeft: 24, marginTop: 12 },
  tabsContent: { gap: 8, paddingRight: 24, alignItems: 'center' },
  tab: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: 20, backgroundColor: T.surface,
    borderWidth: 1, borderColor: T.border,
  },
  tabActive: { backgroundColor: T.accent, borderColor: T.accent },
  tabText: { fontSize: 13, fontWeight: '600', color: T.inkMid },
  tabTextActive: { color: '#fff' },
  tabBadge: {
    minWidth: 18, height: 18, borderRadius: 9, backgroundColor: T.border,
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4,
  },
  tabBadgeActive: { backgroundColor: 'rgba(255,255,255,0.3)' },
  tabBadgeText: { fontSize: 10, fontWeight: '700', color: T.inkMid },
  tabBadgeTextActive: { color: '#fff' },

  loader: { marginTop: 100 },
  list: { flex: 1, paddingHorizontal: 24, paddingTop: 20 },

  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: T.ink, marginTop: 16 },
  emptySub: { fontSize: 13, color: T.inkFaint, marginTop: 6, textAlign: 'center' },

  // Ticket Card
  ticketCard: {
    flexDirection: 'row',
    backgroundColor: T.surface,
    borderRadius: 24,
    marginBottom: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  ticketLeft: {
    width: 85,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
  },
  ticketDay: { fontSize: 32, fontWeight: '900', letterSpacing: -1 },
  ticketMonth: { fontSize: 13, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, marginTop: 2 },
  
  ticketDivider: { width: 2, position: 'relative', alignItems: 'center' },
  ticketNotchTop: { position: 'absolute', top: -14, width: 24, height: 24, borderRadius: 12, backgroundColor: T.bg, borderWidth: 1, zIndex: 10 },
  ticketNotchBottom: { position: 'absolute', bottom: -14, width: 24, height: 24, borderRadius: 12, backgroundColor: T.bg, borderWidth: 1, zIndex: 10 },
  ticketDashedLine: { flex: 1, width: 0, borderWidth: 1, borderStyle: 'dashed', marginVertical: 18 },

  ticketRight: {
    flex: 1,
    padding: 16,
    paddingLeft: 20,
    justifyContent: 'center',
  },
  ticketHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  ticketDoctorName: { flex: 1, fontSize: 18, fontWeight: '800', color: T.ink },
  ticketBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  ticketBadgeText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  ticketSpecialty: { fontSize: 13, color: T.inkMid, marginTop: 4, fontWeight: '500' },
  
  ticketCallBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: T.purpleFaint, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, marginTop: 8 },
  ticketCallBadgeText: { fontSize: 10, color: T.purple, fontWeight: '700' },

  ticketDetailsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: T.surfaceAlt },
  ticketDetailItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ticketDetailText: { fontSize: 12, color: T.inkMid, fontWeight: '600' },

  ticketFooter: { flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 6 },
  ticketPrice: { backgroundColor: T.surfaceAlt, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: T.border },
  ticketPriceText: { fontSize: 12, fontWeight: '700', color: T.ink },
  ticketTapHint: { flex: 1, textAlign: 'right', fontSize: 12, color: T.inkFaint, fontWeight: '600' },

  // Shared Modal
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  overlayPressable: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: '#1E1614', // Rich warm dark background for modals
    borderTopLeftRadius: 32, borderTopRightRadius: 32,
    paddingHorizontal: 24, paddingTop: 16,
    maxHeight: '92%', shadowColor: '#000', shadowOffset: { width: 0, height: -10 }, shadowOpacity: 0.5, shadowRadius: 30, elevation: 30,
    borderWidth: 1, borderColor: T.border,
  },
  handle: {
    width: 48, height: 5, borderRadius: 3,
    backgroundColor: T.borderStrong, alignSelf: 'center', marginBottom: 24,
  },

  // Detail Modal
  statusBanner: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 16,
    paddingHorizontal: 16, paddingVertical: 16, marginBottom: 24, gap: 10,
    borderWidth: 1, borderColor: T.border,
  },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  statusBannerText: { fontSize: 16, fontWeight: '800' },
  awaitingText: { fontSize: 12, color: T.inkMid, fontWeight: '500' },

  detailSection: {
    marginBottom: 24, paddingBottom: 20,
    borderBottomWidth: 1, borderBottomColor: T.border,
  },
  detailSectionTitle: {
    fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1,
    color: T.inkFaint, marginBottom: 16,
  },
  detailDoctorName: { fontSize: 22, fontWeight: '800', color: T.ink },
  detailSub: { fontSize: 14, color: T.accent, marginTop: 4, fontWeight: '600' },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  detailRowText: { fontSize: 14, color: T.inkMid, lineHeight: 22 },
  detailHighlight: { color: T.accent, fontWeight: '800' },

  paymentGrid: { gap: 10, marginBottom: 16 },
  paymentCell: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 6,
  },
  paymentTotalCell: {
    borderTopWidth: 1, borderTopColor: T.borderStrong,
    paddingTop: 16, marginTop: 6,
  },
  paymentLabel: { fontSize: 14, color: T.inkMid },
  paymentValue: { fontSize: 14, fontWeight: '700', color: T.ink },
  paymentTotalLabel: { fontSize: 16, fontWeight: '800', color: T.ink },
  paymentTotalValue: { fontSize: 24, fontWeight: '900', color: T.accent },
  payMethodRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: T.surfaceAlt, borderRadius: 12, borderWidth: 1, borderColor: T.border },

  sheetFooter: {
    paddingVertical: 16,
    borderTopWidth: 1, borderTopColor: T.border,
  },
  cancelBookingBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: T.errorFaint, borderRadius: 16, height: 56, gap: 10,
    borderWidth: 1, borderColor: 'rgba(248, 113, 113, 0.2)',
  },
  cancelBookingBtnText: { fontSize: 15, fontWeight: '700', color: T.error },

  // Cancel Modal
  cancelTitle: { fontSize: 24, fontWeight: '800', color: T.ink },
  cancelSub: { fontSize: 13, color: T.inkMid, marginTop: 6, marginBottom: 24 },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: T.inkMid, marginBottom: 10 },
  reasonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24 },
  reasonChip: {
    paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: 20, backgroundColor: T.surfaceAlt,
    borderWidth: 1, borderColor: T.border,
  },
  reasonChipActive: { backgroundColor: T.accent, borderColor: T.accent },
  reasonChipText: { fontSize: 13, color: T.inkMid, fontWeight: '600' },
  reasonChipTextActive: { color: '#fff', fontWeight: '700' },
  textArea: {
    backgroundColor: T.surfaceAlt, borderRadius: 16,
    paddingHorizontal: 16, paddingVertical: 16,
    fontSize: 14, color: T.ink, minHeight: 100,
    textAlignVertical: 'top', marginBottom: 24,
    borderWidth: 1, borderColor: T.borderStrong,
  },
  noteBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: T.accentFaint, borderRadius: 16,
    padding: 16, marginBottom: 24,
    borderWidth: 1, borderColor: 'rgba(217, 83, 21, 0.3)',
  },
  noteText: { flex: 1, fontSize: 12, color: T.inkMid, lineHeight: 18 },
  cancelActions: { flexDirection: 'row', gap: 12, paddingBottom: 8 },
  backBtn: {
    flex: 1, height: 56, justifyContent: 'center', alignItems: 'center',
    borderRadius: 16, backgroundColor: T.surfaceAlt, borderWidth: 1, borderColor: T.border,
  },
  backBtnText: { fontSize: 15, fontWeight: '700', color: T.inkMid },
  confirmCancelBtn: {
    flex: 1, height: 56, justifyContent: 'center', alignItems: 'center',
    borderRadius: 16, backgroundColor: T.error,
  },
  confirmCancelBtnText: { fontSize: 15, fontWeight: '800', color: '#fff' },

  // Callback & Date Hint
  callbackInfoBox: {
    flexDirection: 'row', alignItems: 'flex-start',
    backgroundColor: T.purpleFaint, borderRadius: 16,
    padding: 18, marginBottom: 24,
    borderWidth: 1, borderColor: 'rgba(167, 139, 250, 0.4)',
  },
  callbackInfoTitle: { fontSize: 14, fontWeight: '800', color: T.purple, marginBottom: 4 },
  callbackInfoReason: { fontSize: 13, color: '#C4B5FD', fontWeight: '600' },
  callbackInfoNote: { fontSize: 12, color: '#A78BFA', marginTop: 6, lineHeight: 18 },

  dateHintRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: T.accentFaint, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10,
    marginTop: 8, borderWidth: 1, borderColor: 'rgba(217,83,21,0.2)',
  },
  dateHintText: { flex: 1, fontSize: 12, color: T.accent, fontWeight: '600' },

  // Free consultation
  freeConsultBox: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: T.greenFaint, borderRadius: 16,
    padding: 18, borderWidth: 1, borderColor: 'rgba(14, 138, 94, 0.3)',
  },
  freeConsultText: { fontSize: 14, fontWeight: '700', color: T.green, flex: 1 },
});