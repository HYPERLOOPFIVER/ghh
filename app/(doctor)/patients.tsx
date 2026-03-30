import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, TextInput, Modal, RefreshControl,
  Pressable, Dimensions, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import {
  collection, query, where, getDocs, doc, getDoc,
  updateDoc, addDoc, orderBy, Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase';

// ─── Deep Space Gold/Purple Design Tokens ─────────────────────────────────────
const C = {
  bg:          '#0B0B0C',
  surface:     '#131315',
  surfaceAlt:  '#1A1A1E',
  border:      'rgba(255,255,255,0.07)',
  borderLight: 'rgba(255,255,255,0.05)',
  accent:      '#dab76e',        // Gold
  accentFaded: 'rgba(218,183,110,0.13)',
  purple:      '#A246A5',
  purpleFaded: 'rgba(162,70,165,0.13)',
  green:       '#34D399',
  greenFaded:  'rgba(52,211,153,0.13)',
  amber:       '#FBBF24',
  amberFaded:  'rgba(251,191,36,0.13)',
  red:         '#F87171',
  redFaded:    'rgba(248,113,113,0.13)',
  blue:        '#60A5FA',
  blueFaded:   'rgba(96,165,250,0.13)',
  text:        '#F5F0E8',
  textSub:     'rgba(245,240,232,0.55)',
  textMuted:   'rgba(245,240,232,0.30)',
  overlay:     'rgba(11,11,12,0.92)',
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

interface Booking {
  id: string;
  patientName: string;
  patientAge: number;
  userId: string;
  userName?: string;
  userPhone?: string;
  symptoms: string;
  existingConditions?: string;
  notes?: string;
  appointmentDate: any;
  appointmentDateStr: string;
  appointmentDay: string;
  queueNumber: number;
  totalAmount: number;
  consultationFee: number;
  status: string;
  confirmedByDoctor: boolean;
  createdAt: any;
  // Callback
  callbackRequested?: boolean;
  callbackReasonType?: string;
  callbackReason?: string;
  callbackNote?: string;
  callbackDate?: any;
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
    case 'pending':    return C.amber;
    case 'cancelled':  return C.red;
    case 'completed':  return C.purple;
    default:           return C.textMuted;
  }
};

const getStatusLabel = (s?: string) => {
  switch (s) {
    case 'confirmed':  return 'Confirmed';
    case 'pending':    return 'Pending';
    case 'cancelled':  return 'Cancelled';
    case 'completed':  return 'Completed';
    default:           return s ?? '—';
  }
};

const ALL_DAYS  = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const CALLBACK_REASONS = [
  {
    key: 'follow_up_previous',
    label: 'Follow-up on Previous Visit',
    desc: 'Patient had an earlier consultation and needs a check-in on recovery or progress',
    icon: 'refresh-circle-outline',
    color: C.purple,
    bg: C.purpleFaded,
  },
  {
    key: 'report_review',
    label: 'Lab Report / Test Review',
    desc: 'Lab results or diagnostic reports are ready and need to be discussed with the patient',
    icon: 'document-text-outline',
    color: C.blue,
    bg: C.blueFaded,
  },
  {
    key: 'medicine_adjustment',
    label: 'Medicine Adjustment',
    desc: 'Need to change, stop, or adjust dosage based on patient response or side effects',
    icon: 'medkit-outline',
    color: C.amber,
    bg: C.amberFaded,
  },
  {
    key: 'post_procedure',
    label: 'Post-Procedure Check',
    desc: 'Routine check-up after a procedure, surgery, or treatment was performed',
    icon: 'bandage-outline',
    color: C.green,
    bg: C.greenFaded,
  },
  {
    key: 'urgent_concern',
    label: 'Urgent Medical Concern',
    desc: "Patient's condition requires immediate attention or there are new alarming symptoms",
    icon: 'warning-outline',
    color: C.red,
    bg: C.redFaded,
  },
  {
    key: 'other',
    label: 'Other / Personal Note',
    desc: 'A specific reason the doctor wants to write manually',
    icon: 'create-outline',
    color: C.textMuted,
    bg: C.surfaceAlt,
  },
];

// ─── Callback Reason Modal ────────────────────────────────────────────────────

function CallbackModal({ booking, visible, onClose, doctorData, onSaved }: {
  booking: Booking | null;
  visible: boolean;
  onClose: () => void;
  doctorData: any;
  onSaved: () => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [customNote, setCustomNote] = useState('');
  const [callbackDate, setCallbackDate] = useState('');
  const [isFree, setIsFree] = useState(false);
  const [customFee, setCustomFee] = useState('');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (visible) {
      setStep(1); setSelectedReason(''); setCustomNote(''); setCallbackDate('');
      setIsFree(false); setCustomFee('');
    }
  }, [visible]);

  const chosen = CALLBACK_REASONS.find((r) => r.key === selectedReason);

  const handleSave = async () => {
    if (!booking) return;
    if (!selectedReason) { Alert.alert('Required', 'Please select a callback reason'); return; }
    if (selectedReason === 'other' && !customNote.trim()) {
      Alert.alert('Required', 'Please write your reason for the callback'); return;
    }
    if (!callbackDate.trim()) {
      Alert.alert('Required', 'Please enter a date or time for the callback appointment'); return;
    }
    if (!isFree && (!customFee.trim() || isNaN(parseInt(customFee)))) {
      Alert.alert('Required', 'Enter the consultation fee or mark it as free'); return;
    }

    setSaving(true);
    try {
      const reasonLabel   = CALLBACK_REASONS.find((r) => r.key === selectedReason)?.label ?? selectedReason;
      const note          = customNote.trim();
      const fee           = isFree ? 0 : parseInt(customFee);
      const extraCharge   = isFree ? 0 : 25;
      const total         = fee + extraCharge;

      // ── Parse date: try to make a real Timestamp if possible ──────────────
      let appointmentTimestamp: any = null;
      let appointmentDateStr        = callbackDate.trim();
      const parsedDate = new Date(callbackDate.trim());
      if (!isNaN(parsedDate.getTime())) {
        appointmentTimestamp = Timestamp.fromDate(parsedDate);
        appointmentDateStr   = parsedDate.toISOString().split('T')[0]; // YYYY-MM-DD
      }
      // If not parseable (e.g. "After 3 days"), we store raw string in notes
      // and set a placeholder timestamp of now+3days as best guess
      if (!appointmentTimestamp) {
        const fallback = new Date();
        fallback.setDate(fallback.getDate() + 3);
        appointmentTimestamp = Timestamp.fromDate(fallback);
      }

      // Mark callback on the original booking
      await updateDoc(doc(db, 'bookings', booking.id), {
        callbackRequested:   true,
        callbackReasonType:  selectedReason,
        callbackReason:      reasonLabel,
        callbackNote:        note,
        callbackDate:        callbackDate.trim(),
        callbackRequestedAt: Timestamp.now(),
        callbackRequestedBy: doctorData?.name || 'Doctor',
      });

      // Create a NEW CONFIRMED booking for the patient
      await addDoc(collection(db, 'bookings'), {
        // Doctor
        doctorId:        doctorData?.uid || '',
        doctorName:      doctorData?.name || '',
        doctorSpecialty: doctorData?.specialty || 'General',
        // Patient — same as original
        userId:    booking.userId,
        userName:  booking.userName || '',
        userPhone: booking.userPhone || '',
        patientName: booking.patientName,
        patientAge:  booking.patientAge,
        // ✅ Proper Timestamp stored, not null
        appointmentDate:    appointmentTimestamp,
        appointmentDateStr: appointmentDateStr,
        appointmentDay:     toDate(appointmentTimestamp)
          ? ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][toDate(appointmentTimestamp)!.getDay()]
          : '',
        // Readable date hint stored in notes for patient
        appointmentDateHint: callbackDate.trim(),
        queueNumber: 0,
        // Symptoms carried forward
        symptoms:           `[CALLBACK] ${booking.symptoms}`,
        existingConditions: booking.existingConditions || '',
        notes:              note
          ? `Callback reason: ${reasonLabel}. ${note}`
          : `Callback reason: ${reasonLabel}`,
        // Payment
        paymentMethod:   isFree ? 'free' : 'cash_on_counter',
        consultationFee: fee,
        extraCharge:     extraCharge,
        totalAmount:     total,
        paymentStatus:   isFree ? 'free' : 'pending',
        isFreeConsultation: isFree,
        // ✅ AUTO CONFIRMED — doctor created this, no need for patient to wait
        status:            'confirmed',
        confirmedByDoctor: true,
        autoConfirmed:     true,
        // Callback meta
        isCallback:             true,
        callbackReasonType:     selectedReason,
        callbackReason:         reasonLabel,
        callbackNote:           note,
        callbackFromBookingId:  booking.id,
        createdAt:              Timestamp.now(),
      });

      setSaving(false);
      onSaved();
      onClose();
      Alert.alert(
        '📞 Callback Confirmed',
        `A confirmed appointment has been created for ${booking.patientName}.\n\nDate: ${callbackDate.trim()}\nReason: ${reasonLabel}\nFee: ${isFree ? 'Free Consultation' : `₹${total} (cash)`}\n\nThe patient will see this as Confirmed in their bookings.`
      );
    } catch (e: any) {
      setSaving(false);
      Alert.alert('Error', e.message || 'Failed to schedule callback');
    }
  };

  if (!booking) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>

          {/* Header */}
          <View style={cbStyles.header}>
            <TouchableOpacity onPress={step === 1 ? onClose : () => setStep(1)} style={cbStyles.backBtn}>
              <Ionicons name={step === 1 ? 'close' : 'arrow-back'} size={22} color={Colors.text} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={cbStyles.title}>Schedule Callback</Text>
              <Text style={cbStyles.sub}>{booking.patientName} · {booking.patientAge} yrs</Text>
            </View>
            {step === 2 && (
              <TouchableOpacity
                style={[cbStyles.saveBtn, saving && { opacity: 0.6 }]}
                onPress={handleSave} disabled={saving}
              >
                {saving
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={cbStyles.saveBtnText}>Confirm</Text>}
              </TouchableOpacity>
            )}
          </View>

          {/* Step Indicators */}
          <View style={cbStyles.stepRow}>
            <View style={[cbStyles.stepLine, { backgroundColor: Colors.primary }]} />
            <View style={[cbStyles.stepLine, step === 2 ? { backgroundColor: Colors.primary } : { backgroundColor: Colors.border }]} />
          </View>

          {/* ── STEP 1: Reason Selection ── */}
          {step === 1 && (
            <ScrollView style={{ flex: 1, paddingHorizontal: Spacing.xxl }} showsVerticalScrollIndicator={false}>
              <Text style={cbStyles.sectionTitle}>Why are you calling this patient back?</Text>
              <Text style={cbStyles.sectionHint}>
                Select the most fitting reason. This helps us create the right context for the follow-up appointment.
              </Text>

              {/* Previous visit context */}
              <View style={cbStyles.prevVisitCard}>
                <View style={cbStyles.prevVisitTop}>
                  <Ionicons name="time-outline" size={15} color={Colors.primary} />
                  <Text style={cbStyles.prevVisitLabel}>Previous Visit</Text>
                  <Text style={cbStyles.prevVisitDate}>{formatDate(booking.appointmentDate, { day: 'numeric', month: 'short' })}</Text>
                </View>
                <Text style={cbStyles.prevVisitSymptoms} numberOfLines={2}>{booking.symptoms}</Text>
              </View>

              {CALLBACK_REASONS.map((r) => (
                <TouchableOpacity
                  key={r.key}
                  style={[cbStyles.reasonCard, selectedReason === r.key && cbStyles.reasonCardActive]}
                  onPress={() => setSelectedReason(r.key)}
                  activeOpacity={0.8}
                >
                  <View style={[cbStyles.reasonIcon, { backgroundColor: selectedReason === r.key ? r.color : r.bg }]}>
                    <Ionicons name={r.icon as any} size={22} color={selectedReason === r.key ? '#fff' : r.color} />
                  </View>
                  <View style={cbStyles.reasonInfo}>
                    <Text style={[cbStyles.reasonTitle, selectedReason === r.key && { color: r.color }]}>{r.label}</Text>
                    <Text style={cbStyles.reasonDesc}>{r.desc}</Text>
                  </View>
                  <View style={[cbStyles.radio, selectedReason === r.key && { borderColor: r.color }]}>
                    {selectedReason === r.key && <View style={[cbStyles.radioFill, { backgroundColor: r.color }]} />}
                  </View>
                </TouchableOpacity>
              ))}
              <View style={{ height: 24 }} />
            </ScrollView>
          )}

          {/* ── STEP 2: Details & Note ── */}
          {step === 2 && (
            <ScrollView style={{ flex: 1, paddingHorizontal: Spacing.xxl }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

              {/* Selected reason recap */}
              <View style={[cbStyles.selectedCard, { borderColor: chosen?.color + '60' }]}>
                <View style={[cbStyles.selectedIcon, { backgroundColor: chosen?.bg }]}>
                  <Ionicons name={chosen?.icon as any} size={20} color={chosen?.color} />
                </View>
                <View style={{ flex: 1, marginLeft: Spacing.md }}>
                  <Text style={[cbStyles.selectedTitle, { color: chosen?.color }]}>{chosen?.label}</Text>
                  <Text style={cbStyles.selectedDesc}>{chosen?.desc}</Text>
                </View>
              </View>

              {/* Custom note */}
              <Text style={cbStyles.fieldLabel}>
                {selectedReason === 'other' ? 'Your Reason (Required) *' : 'Additional Note for Patient (Optional)'}
              </Text>
              <TextInput
                style={[cbStyles.input, cbStyles.inputMulti]}
                value={customNote}
                onChangeText={setCustomNote}
                placeholder={
                  selectedReason === 'report_review'
                    ? 'e.g. CBC and blood sugar reports have arrived. Please come to review results...'
                    : selectedReason === 'medicine_adjustment'
                    ? 'e.g. Based on your last visit, we need to adjust your BP medication dosage...'
                    : selectedReason === 'follow_up_previous'
                    ? 'e.g. Checking in on your recovery after the treatment. Please come for a review...'
                    : selectedReason === 'urgent_concern'
                    ? 'e.g. Your recent test results show something that needs immediate attention...'
                    : selectedReason === 'post_procedure'
                    ? 'e.g. Routine post-procedure check-up as scheduled after your last visit...'
                    : 'Describe the specific reason for calling this patient back...'
                }
                placeholderTextColor={Colors.textTertiary}
                multiline numberOfLines={4} textAlignVertical="top"
              />

              {/* Preferred callback date — NOW REQUIRED */}
              <Text style={cbStyles.fieldLabel}>
                Appointment Date / Time *{' '}
                <Text style={{ color: Colors.error, fontWeight: '400' }}>(required — patient will see this)</Text>
              </Text>
              <TextInput
                style={[cbStyles.input, !callbackDate.trim() && cbStyles.inputError]}
                value={callbackDate}
                onChangeText={setCallbackDate}
                placeholder="e.g. 15 Jan 2026, Tomorrow 10 AM, After 3 days"
                placeholderTextColor={Colors.textTertiary}
              />
              <Text style={cbStyles.dateHint}>
                💡 If you enter a standard date like "15 Jan 2026", it will show properly in the patient's calendar. Otherwise it shows as a text note.
              </Text>

              {/* Consultation Fee */}
              <Text style={[cbStyles.fieldLabel, { marginTop: Spacing.sm }]}>Consultation Fee *</Text>

              {/* Free toggle */}
              <TouchableOpacity
                style={[cbStyles.freeToggle, isFree && cbStyles.freeToggleActive]}
                onPress={() => { setIsFree(!isFree); setCustomFee(''); }}
                activeOpacity={0.8}
              >
                <View style={[cbStyles.freeIcon, { backgroundColor: isFree ? '#D1FAE5' : Colors.surfaceAlt }]}>
                  <Ionicons name={isFree ? 'gift' : 'gift-outline'} size={18} color={isFree ? '#059669' : Colors.textSecondary} />
                </View>
                <View style={{ flex: 1, marginLeft: Spacing.md }}>
                  <Text style={[cbStyles.freeToggleTitle, isFree && { color: '#059669' }]}>
                    {isFree ? 'Free Consultation ✓' : 'Mark as Free Consultation'}
                  </Text>
                  <Text style={cbStyles.freeToggleSub}>No charge for this callback visit</Text>
                </View>
                <View style={[cbStyles.checkbox, isFree && cbStyles.checkboxActive]}>
                  {isFree && <Ionicons name="checkmark" size={14} color="#fff" />}
                </View>
              </TouchableOpacity>

              {!isFree && (
                <>
                  <Text style={cbStyles.orText}>— or set a custom fee —</Text>
                  <View style={cbStyles.feeRow}>
                    <Text style={cbStyles.feeRupee}>₹</Text>
                    <TextInput
                      style={cbStyles.feeInput}
                      value={customFee}
                      onChangeText={setCustomFee}
                      placeholder={`Default: ${doctorData?.fees ?? 699}`}
                      placeholderTextColor={Colors.textTertiary}
                      keyboardType="numeric"
                    />
                    <Text style={cbStyles.feeSuffix}>+ ₹25 cash handling</Text>
                  </View>
                  {customFee.trim() && !isNaN(parseInt(customFee)) && (
                    <View style={cbStyles.feeSummary}>
                      <Text style={cbStyles.feeSummaryText}>
                        Patient pays: ₹{parseInt(customFee) + 25} total (₹{customFee} + ₹25 handling)
                      </Text>
                    </View>
                  )}
                </>
              )}

              {/* Patient gets notified */}
              <View style={cbStyles.notifyBox}>
                <Ionicons name="notifications-outline" size={15} color='#6366F1' />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={cbStyles.notifyTitle}>What happens next?</Text>
                  <Text style={cbStyles.notifyText}>
                    A new <Text style={{ fontWeight: '700' }}>pending appointment</Text> will appear in{' '}
                    {booking.patientName}'s bookings marked as a callback. They'll see your reason and preferred date when they open the app.
                  </Text>
                </View>
              </View>

              <View style={{ height: 24 }} />
            </ScrollView>
          )}

          {/* Bottom Button */}
          {step === 1 && (
            <View style={cbStyles.footer}>
              <TouchableOpacity
                style={[cbStyles.nextBtn, !selectedReason && cbStyles.nextBtnDisabled]}
                onPress={() => setStep(2)} disabled={!selectedReason}
                activeOpacity={0.85}
              >
                <Text style={cbStyles.nextBtnText}>Continue</Text>
                <Ionicons name="arrow-forward" size={18} color="#fff" />
              </TouchableOpacity>
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const cbStyles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.xxl, paddingVertical: Spacing.lg, borderBottomWidth: 1, borderBottomColor: Colors.border, gap: Spacing.md, backgroundColor: Colors.surface },
  backBtn: { width: 36, height: 36, justifyContent: 'center' },
  title: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text },
  sub: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 2 },
  saveBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  saveBtnText: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: '#fff' },
  stepRow: { flexDirection: 'row', gap: 6, paddingHorizontal: Spacing.xxl, paddingVertical: Spacing.sm },
  stepLine: { flex: 1, height: 4, borderRadius: 2 },

  sectionTitle: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text, marginTop: Spacing.xl, marginBottom: 4 },
  sectionHint: { fontSize: FontSize.sm, color: Colors.textSecondary, lineHeight: 20, marginBottom: Spacing.xl },

  prevVisitCard: { backgroundColor: Colors.primaryFaded, borderRadius: BorderRadius.md, padding: Spacing.lg, marginBottom: Spacing.xl, borderWidth: 1, borderColor: Colors.primary + '30' },
  prevVisitTop: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  prevVisitLabel: { fontSize: FontSize.xs, fontWeight: FontWeight.bold, color: Colors.primary, flex: 1 },
  prevVisitDate: { fontSize: FontSize.xs, color: Colors.textSecondary },
  prevVisitSymptoms: { fontSize: FontSize.sm, color: Colors.textSecondary, lineHeight: 18 },

  reasonCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: BorderRadius.lg, padding: Spacing.lg, marginBottom: Spacing.md, borderWidth: 1.5, borderColor: Colors.border, gap: Spacing.md },
  reasonCardActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryFaded + '60' },
  reasonIcon: { width: 48, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  reasonInfo: { flex: 1 },
  reasonTitle: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.text },
  reasonDesc: { fontSize: FontSize.xs, color: Colors.textSecondary, lineHeight: 16, marginTop: 3 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.border, justifyContent: 'center', alignItems: 'center' },
  radioFill: { width: 11, height: 11, borderRadius: 6 },

  selectedCard: { flexDirection: 'row', alignItems: 'flex-start', borderRadius: BorderRadius.lg, padding: Spacing.lg, marginTop: Spacing.xl, marginBottom: Spacing.xl, borderWidth: 1.5, backgroundColor: Colors.surface, ...Shadow.sm },
  selectedIcon: { width: 44, height: 44, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  selectedTitle: { fontSize: FontSize.md, fontWeight: FontWeight.bold },
  selectedDesc: { fontSize: FontSize.xs, color: Colors.textSecondary, lineHeight: 16, marginTop: 3 },

  fieldLabel: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.text, marginBottom: Spacing.sm },
  input: { backgroundColor: Colors.surfaceAlt, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.lg, height: 48, fontSize: FontSize.md, color: Colors.text, borderWidth: 1, borderColor: Colors.border, marginBottom: Spacing.xl },
  inputMulti: { height: 'auto' as any, paddingVertical: Spacing.md, minHeight: 100, textAlignVertical: 'top' },

  notifyBox: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#EDE9FE', borderRadius: BorderRadius.md, padding: Spacing.lg, borderWidth: 1, borderColor: '#C4B5FD' },
  notifyTitle: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: '#4C1D95', marginBottom: 4 },
  notifyText: { fontSize: FontSize.xs, color: '#5B21B6', lineHeight: 18 },

  footer: { paddingHorizontal: Spacing.xxl, paddingVertical: Spacing.lg, borderTopWidth: 1, borderTopColor: Colors.border, backgroundColor: Colors.surface },
  nextBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 52, borderRadius: BorderRadius.md, backgroundColor: Colors.primary, gap: 8, ...Shadow.md },
  nextBtnDisabled: { opacity: 0.4 },
  nextBtnText: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: '#fff' },

  inputError: { borderColor: Colors.error },
  dateHint: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: -Spacing.lg + 4, marginBottom: Spacing.xl, lineHeight: 16 },

  freeToggle: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surfaceAlt, borderRadius: BorderRadius.md, padding: Spacing.lg, marginBottom: Spacing.md, borderWidth: 1.5, borderColor: Colors.border },
  freeToggleActive: { backgroundColor: '#F0FDF4', borderColor: '#6EE7B7' },
  freeIcon: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  freeToggleTitle: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.text },
  freeToggleSub: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 2 },
  checkbox: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: Colors.border, justifyContent: 'center', alignItems: 'center' },
  checkboxActive: { backgroundColor: '#059669', borderColor: '#059669' },

  orText: { fontSize: FontSize.xs, color: Colors.textTertiary, textAlign: 'center', marginVertical: Spacing.md },
  feeRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surfaceAlt, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.lg, height: 52, borderWidth: 1, borderColor: Colors.border, marginBottom: Spacing.sm, gap: 6 },
  feeRupee: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.primary },
  feeInput: { flex: 1, fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text },
  feeSuffix: { fontSize: FontSize.xs, color: Colors.textSecondary },
  feeSummary: { backgroundColor: Colors.primaryFaded, borderRadius: BorderRadius.sm, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, marginBottom: Spacing.xl, borderWidth: 1, borderColor: Colors.primary + '30' },
  feeSummaryText: { fontSize: FontSize.sm, color: Colors.primary, fontWeight: FontWeight.semibold },
});

// ─── Working Schedule Modal ───────────────────────────────────────────────────

function ScheduleModal({ visible, onClose, currentDays, currentTimings, onSaved, doctorId }: {
  visible: boolean; onClose: () => void; currentDays: string[];
  currentTimings: string; onSaved: (days: string[], timings: string) => void; doctorId: string;
}) {
  const [selectedDays, setSelectedDays] = useState<string[]>(currentDays);
  const [startTime, setStartTime]       = useState('');
  const [endTime, setEndTime]           = useState('');
  const [customTimings, setCustomTimings] = useState(currentTimings);
  const [useCustom, setUseCustom]       = useState(false);
  const [saving, setSaving]             = useState(false);

  React.useEffect(() => {
    if (visible) {
      setSelectedDays(currentDays); setCustomTimings(currentTimings);
      const parts = currentTimings.split(' - ');
      if (parts.length === 2) { setStartTime(parts[0].trim()); setEndTime(parts[1].trim()); setUseCustom(false); }
      else { setUseCustom(true); }
    }
  }, [visible]);

  const toggleDay = (day: string) => setSelectedDays((p) => p.includes(day) ? p.filter((d) => d !== day) : [...p, day]);
  const getTimings = () => useCustom ? customTimings.trim() : (startTime && endTime ? `${startTime} - ${endTime}` : '');

  const handleSave = async () => {
    if (selectedDays.length === 0) { Alert.alert('Required', 'Select at least one working day'); return; }
    const timings = getTimings();
    if (!timings) { Alert.alert('Required', 'Set your working hours'); return; }
    setSaving(true);
    try {
      const payload = { availableDays: selectedDays, timings };
      await updateDoc(doc(db, 'users', doctorId), payload);
      try { await updateDoc(doc(db, 'doctors', doctorId), payload); } catch (_) {}
      onSaved(selectedDays, timings); onClose();
      Alert.alert('✅ Schedule Updated');
    } catch (e: any) { Alert.alert('Error', e.message || 'Failed'); }
    finally { setSaving(false); }
  };

  const TIME_PRESETS = [
    { label: '9AM–5PM', start: '9:00 AM', end: '5:00 PM' },
    { label: '10AM–6PM', start: '10:00 AM', end: '6:00 PM' },
    { label: '8AM–2PM', start: '8:00 AM', end: '2:00 PM' },
    { label: '4PM–9PM', start: '4:00 PM', end: '9:00 PM' },
  ];
  const DAY_PRESETS = [
    { label: 'Mon–Fri', days: ['Monday','Tuesday','Wednesday','Thursday','Friday'] },
    { label: 'Mon–Sat', days: ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'] },
    { label: 'All Days', days: ALL_DAYS },
    { label: 'Weekends', days: ['Saturday','Sunday'] },
  ];

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View style={schedStyles.header}>
            <TouchableOpacity onPress={onClose} style={schedStyles.backBtn}><Ionicons name="arrow-back" size={22} color={Colors.text} /></TouchableOpacity>
            <View style={{ flex: 1 }}><Text style={schedStyles.title}>Working Schedule</Text><Text style={schedStyles.sub}>Set your available days and hours</Text></View>
            <TouchableOpacity style={[schedStyles.saveBtn, saving && { opacity: 0.6 }]} onPress={handleSave} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={schedStyles.saveBtnText}>Save</Text>}
            </TouchableOpacity>
          </View>
          <ScrollView style={{ flex: 1, paddingHorizontal: Spacing.xxl }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {(selectedDays.length > 0 || getTimings()) && (
              <View style={schedStyles.previewCard}>
                <Ionicons name="calendar-outline" size={16} color={Colors.primary} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  {selectedDays.length > 0 && <Text style={schedStyles.previewText}>{selectedDays.length === 7 ? 'All Days' : selectedDays.join(', ')}</Text>}
                  {getTimings() ? <Text style={schedStyles.previewTime}>{getTimings()}</Text> : null}
                </View>
              </View>
            )}
            <Text style={schedStyles.sectionTitle}>Working Days</Text>
            <Text style={schedStyles.sectionHint}>Tap to toggle individual days</Text>
            <View style={schedStyles.dayPresets}>
              {DAY_PRESETS.map((p) => {
                const active = JSON.stringify([...p.days].sort()) === JSON.stringify([...selectedDays].sort());
                return <TouchableOpacity key={p.label} style={[schedStyles.dayPreset, active && schedStyles.dayPresetActive]} onPress={() => setSelectedDays(p.days)}><Text style={[schedStyles.dayPresetText, active && schedStyles.dayPresetTextActive]}>{p.label}</Text></TouchableOpacity>;
              })}
            </View>
            <View style={schedStyles.dayGrid}>
              {ALL_DAYS.map((day, i) => {
                const active = selectedDays.includes(day);
                return (
                  <TouchableOpacity key={day} style={[schedStyles.dayToggle, active && schedStyles.dayToggleActive]} onPress={() => toggleDay(day)} activeOpacity={0.75}>
                    <Text style={[schedStyles.dayToggleShort, active && schedStyles.dayToggleShortActive]}>{SHORT_DAYS[i]}</Text>
                    <Text style={[schedStyles.dayToggleFull, active && schedStyles.dayToggleFullActive]}>{day}</Text>
                    {active && <Ionicons name="checkmark-circle" size={14} color="#fff" style={{ marginTop: 4 }} />}
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={schedStyles.selectedSummary}><Text style={schedStyles.selectedSummaryText}>{selectedDays.length === 0 ? 'No days selected' : `${selectedDays.length} day${selectedDays.length > 1 ? 's' : ''}: ${selectedDays.map(d => d.slice(0,3)).join(', ')}`}</Text></View>
            <Text style={schedStyles.sectionTitle}>Working Hours</Text>
            <Text style={schedStyles.sectionHint}>Choose a preset or enter custom timings</Text>
            <View style={schedStyles.timePresets}>
              {TIME_PRESETS.map((p) => {
                const active = !useCustom && startTime === p.start && endTime === p.end;
                return <TouchableOpacity key={p.label} style={[schedStyles.timePreset, active && schedStyles.timePresetActive]} onPress={() => { setStartTime(p.start); setEndTime(p.end); setUseCustom(false); }}><Text style={[schedStyles.timePresetText, active && schedStyles.timePresetTextActive]}>{p.label}</Text></TouchableOpacity>;
              })}
            </View>
            {!useCustom && (
              <View style={schedStyles.timeRow}>
                <View style={{ flex: 1 }}><Text style={schedStyles.timeLabel}>Start Time</Text><TextInput style={schedStyles.timeInput} value={startTime} onChangeText={setStartTime} placeholder="9:00 AM" placeholderTextColor={Colors.textTertiary} /></View>
                <View style={schedStyles.timeSep}><Text style={schedStyles.timeSepText}>to</Text></View>
                <View style={{ flex: 1 }}><Text style={schedStyles.timeLabel}>End Time</Text><TextInput style={schedStyles.timeInput} value={endTime} onChangeText={setEndTime} placeholder="5:00 PM" placeholderTextColor={Colors.textTertiary} /></View>
              </View>
            )}
            <TouchableOpacity style={schedStyles.customToggle} onPress={() => setUseCustom(!useCustom)}>
              <Ionicons name={useCustom ? 'chevron-down' : 'chevron-forward'} size={14} color={Colors.primary} />
              <Text style={schedStyles.customToggleText}>{useCustom ? 'Use start/end time fields' : 'Enter custom timings text'}</Text>
            </TouchableOpacity>
            {useCustom && <TextInput style={schedStyles.customInput} value={customTimings} onChangeText={setCustomTimings} placeholder="e.g. 9:00 AM - 1:00 PM, 5:00 PM - 8:00 PM" placeholderTextColor={Colors.textTertiary} />}
            <View style={schedStyles.noteBox}>
              <Ionicons name="information-circle-outline" size={14} color={Colors.primary} />
              <Text style={schedStyles.noteText}>Patients see these days highlighted when booking. Off days won't be selectable in the calendar.</Text>
            </View>
            <View style={{ height: 40 }} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const schedStyles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.xxl, paddingVertical: Spacing.lg, borderBottomWidth: 1, borderBottomColor: Colors.border, gap: Spacing.md, backgroundColor: Colors.surface },
  backBtn: { width: 36, height: 36, justifyContent: 'center' },
  title: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text },
  sub: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 2 },
  saveBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  saveBtnText: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: '#fff' },
  previewCard: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: Colors.primaryFaded, borderRadius: BorderRadius.md, padding: Spacing.lg, marginTop: Spacing.xl, marginBottom: Spacing.sm, borderWidth: 1, borderColor: Colors.primary + '30' },
  previewText: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.primary },
  previewTime: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 2 },
  sectionTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text, marginTop: Spacing.xxl, marginBottom: 4 },
  sectionHint: { fontSize: FontSize.xs, color: Colors.textSecondary, marginBottom: Spacing.lg },
  dayPresets: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.lg },
  dayPreset: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, borderRadius: BorderRadius.full, backgroundColor: Colors.surfaceAlt, borderWidth: 1.5, borderColor: Colors.border },
  dayPresetActive: { backgroundColor: Colors.primaryFaded, borderColor: Colors.primary },
  dayPresetText: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.textSecondary },
  dayPresetTextActive: { color: Colors.primary },
  dayGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.sm },
  dayToggle: { width: '13%', minWidth: 44, alignItems: 'center', paddingVertical: Spacing.md, borderRadius: BorderRadius.md, borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.surface },
  dayToggleActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  dayToggleShort: { fontSize: 11, fontWeight: '700', color: Colors.textSecondary },
  dayToggleShortActive: { color: '#fff' },
  dayToggleFull: { fontSize: 9, color: Colors.textTertiary, marginTop: 2 },
  dayToggleFullActive: { color: 'rgba(255,255,255,0.8)' },
  selectedSummary: { backgroundColor: Colors.surfaceAlt, borderRadius: BorderRadius.sm, padding: Spacing.md, marginBottom: Spacing.sm },
  selectedSummaryText: { fontSize: FontSize.xs, color: Colors.textSecondary, fontWeight: FontWeight.medium },
  timePresets: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.lg },
  timePreset: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, borderRadius: BorderRadius.md, backgroundColor: Colors.surfaceAlt, borderWidth: 1.5, borderColor: Colors.border },
  timePresetActive: { backgroundColor: Colors.primaryFaded, borderColor: Colors.primary },
  timePresetText: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.textSecondary },
  timePresetTextActive: { color: Colors.primary },
  timeRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 0, marginBottom: Spacing.md },
  timeLabel: { fontSize: FontSize.xs, fontWeight: FontWeight.semibold, color: Colors.textSecondary, marginBottom: 6 },
  timeInput: { backgroundColor: Colors.surfaceAlt, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.lg, height: 48, fontSize: FontSize.md, color: Colors.text, borderWidth: 1, borderColor: Colors.border },
  timeSep: { justifyContent: 'flex-end', paddingBottom: 12, paddingHorizontal: Spacing.md },
  timeSepText: { fontSize: FontSize.sm, color: Colors.textSecondary },
  customToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: Spacing.md },
  customToggleText: { fontSize: FontSize.sm, color: Colors.primary, fontWeight: FontWeight.semibold },
  customInput: { backgroundColor: Colors.surfaceAlt, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.lg, height: 48, fontSize: FontSize.md, color: Colors.text, borderWidth: 1, borderColor: Colors.border, marginBottom: Spacing.lg },
  noteBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: Colors.primaryFaded, borderRadius: BorderRadius.md, padding: Spacing.lg, marginTop: Spacing.sm, borderWidth: 1, borderColor: Colors.primary + '30' },
  noteText: { flex: 1, fontSize: FontSize.xs, color: Colors.textSecondary, lineHeight: 18 },
});

// ─── Complete Modal ───────────────────────────────────────────────────────────

function CompleteModal({ booking, visible, onClose, doctorData, onDone }: {
  booking: Booking | null; visible: boolean; onClose: () => void; doctorData: any; onDone: () => void;
}) {
  const [notes, setNotes]         = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [followUp, setFollowUp]   = useState('');
  const [submitting, setSubmitting] = useState(false);

  React.useEffect(() => { if (visible) { setNotes(''); setDiagnosis(''); setFollowUp(''); } }, [visible]);

  const handleSubmit = async () => {
    if (!booking) return;
    if (!diagnosis.trim()) { Alert.alert('Required', 'Enter a diagnosis'); return; }
    if (!notes.trim()) { Alert.alert('Required', 'Consultation notes are required'); return; }
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'summaries'), {
        bookingId: booking.id, doctorId: doctorData?.uid || '', doctorName: doctorData?.name || '',
        doctorSpecialty: doctorData?.specialty || 'General', userId: booking.userId, userName: booking.userName || '',
        patientName: booking.patientName, patientAge: booking.patientAge,
        appointmentDate: booking.appointmentDate, appointmentDateStr: booking.appointmentDateStr,
        symptoms: booking.symptoms, existingConditions: booking.existingConditions || '',
        diagnosis: diagnosis.trim(), medicines: [], labTests: [],
        advice: notes.trim(), followUpDate: followUp.trim(), followUpNotes: '', createdAt: Timestamp.now(),
      });
      await updateDoc(doc(db, 'bookings', booking.id), {
        status: 'completed', completedAt: Timestamp.now(),
        consultationNotes: notes.trim(), diagnosis: diagnosis.trim(), followUp: followUp.trim(),
      });
      onDone(); onClose();
      Alert.alert('✅ Visit Completed', 'Notes saved to patient records.');
    } catch (e: any) { Alert.alert('Error', e.message || 'Something went wrong'); }
    finally { setSubmitting(false); }
  };

  if (!booking) return null;
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
        <View style={[styles.sheet, { maxHeight: SCREEN_HEIGHT * 0.9 }]}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle}>Complete Visit</Text>
          <Text style={styles.sheetSub}>{booking.patientName} · {booking.patientAge} yrs · Queue #{booking.queueNumber}</Text>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.readonlyBox}><Text style={styles.readonlyLabel}>Symptoms</Text><Text style={styles.readonlyText}>{booking.symptoms}</Text></View>
            <Text style={styles.fieldLabel}>Diagnosis *</Text>
            <TextInput style={styles.input} value={diagnosis} onChangeText={setDiagnosis} placeholder="e.g. Viral fever, URTI..." placeholderTextColor={Colors.textTertiary} />
            <Text style={styles.fieldLabel}>Consultation Notes *</Text>
            <TextInput style={[styles.input, styles.inputMulti]} value={notes} onChangeText={setNotes} placeholder="Detailed notes from today's visit..." placeholderTextColor={Colors.textTertiary} multiline numberOfLines={4} textAlignVertical="top" />
            <Text style={styles.fieldLabel}>Follow-up (Optional)</Text>
            <TextInput style={styles.input} value={followUp} onChangeText={setFollowUp} placeholder="e.g. Return after 7 days if fever persists" placeholderTextColor={Colors.textTertiary} />
            <View style={{ height: 16 }} />
          </ScrollView>
          <View style={styles.sheetFooter}>
            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose}><Text style={styles.cancelBtnText}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.completeBtn, { flex: 1 }, submitting && { opacity: 0.6 }]} onPress={handleSubmit} disabled={submitting}>
                {submitting ? <ActivityIndicator color="#fff" size="small" /> : <><Ionicons name="checkmark-circle" size={18} color="#fff" /><Text style={styles.completeBtnText}>Complete Visit</Text></>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

const TABS = ['pending', 'confirmed', 'completed', 'cancelled', 'callback'] as const;
type Tab = typeof TABS[number];

export default function Patients() {
  const { user } = useAuth();
  const [bookings, setBookings]       = useState<Booking[]>([]);
  const [doctorData, setDoctorData]   = useState<any>(null);
  const [loading, setLoading]         = useState(true);
  const [refreshing, setRefreshing]   = useState(false);
  const [activeTab, setActiveTab]     = useState<Tab>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  // Modals
  const [completeModal, setCompleteModal] = useState(false);
  const [scheduleModal, setScheduleModal] = useState(false);
  const [callbackModal, setCallbackModal] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

  // ── Fetch ──────────────────────────────────────────────────────────────────

  const fetchData = async () => {
    if (!user?.uid) return;
    try {
      const userSnap = await getDoc(doc(db, 'users', user.uid));
      if (userSnap.exists()) setDoctorData({ uid: user.uid, ...userSnap.data() });
      const snap = await getDocs(
        query(collection(db, 'bookings'), where('doctorId', '==', user.uid), orderBy('createdAt', 'desc'))
      );
      setBookings(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Booking)));
    } catch (e) { console.error(e); }
    finally { setLoading(false); setRefreshing(false); }
  };

  useFocusEffect(useCallback(() => { fetchData(); }, []));
  const onRefresh = () => { setRefreshing(true); fetchData(); };

  // ── Actions ────────────────────────────────────────────────────────────────

  const handleAccept = async (booking: Booking) => {
    try {
      await updateDoc(doc(db, 'bookings', booking.id), { status: 'confirmed', confirmedByDoctor: true, confirmedAt: Timestamp.now() });
      Alert.alert('✅ Confirmed', `${booking.patientName}'s appointment confirmed.`);
      fetchData();
    } catch (e: any) { Alert.alert('Error', e.message); }
  };

  const handleReject = (booking: Booking) => {
    Alert.alert('Reject Booking', `Reject for ${booking.patientName}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reject', style: 'destructive', onPress: async () => {
        try {
          await updateDoc(doc(db, 'bookings', booking.id), { status: 'cancelled', confirmedByDoctor: false, cancelledBy: 'doctor', cancelledAt: Timestamp.now() });
          fetchData();
        } catch (e: any) { Alert.alert('Error', e.message); }
      }},
    ]);
  };

  const openCallback = (booking: Booking) => { setSelectedBooking(booking); setCallbackModal(true); };
  const openComplete = (booking: Booking) => { setSelectedBooking(booking); setCompleteModal(true); };

  // ── Filter + Search ────────────────────────────────────────────────────────

  const tabCount = (tab: Tab) => {
    if (tab === 'callback') return bookings.filter((b) => b.callbackRequested).length;
    return bookings.filter((b) => b.status === tab).length;
  };

  const filtered = useMemo(() => {
    let list = (tab: Tab) => tab === 'callback'
      ? bookings.filter((b) => b.callbackRequested)
      : bookings.filter((b) => b.status === tab);
    let base = list(activeTab);
    if (!searchQuery.trim()) return base;
    const q = searchQuery.trim().toLowerCase();
    return base.filter((b) =>
      b.patientName?.toLowerCase().includes(q) ||
      b.symptoms?.toLowerCase().includes(q) ||
      b.existingConditions?.toLowerCase().includes(q) ||
      b.userPhone?.includes(q)
    );
  }, [bookings, activeTab, searchQuery]);

  // ──────────────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: C.bg }]} edges={['top']}>

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>My Patients</Text>
          <Text style={styles.subtitle}>{bookings.length} total appointments</Text>
        </View>
        <TouchableOpacity style={styles.scheduleBtn} onPress={() => setScheduleModal(true)} activeOpacity={0.8}>
          <Ionicons name="calendar" size={16} color={Colors.primary} />
          <Text style={styles.scheduleBtnText}>Schedule</Text>
        </TouchableOpacity>
      </View>

      {/* Schedule Banner */}
      {(doctorData?.availableDays?.length > 0 || doctorData?.timings) && (
        <TouchableOpacity style={styles.scheduleBanner} onPress={() => setScheduleModal(true)} activeOpacity={0.85}>
          <Ionicons name="time-outline" size={13} color={Colors.primary} />
          <Text style={styles.scheduleBannerText} numberOfLines={1}>
            {doctorData?.availableDays?.map((d: string) => d.slice(0, 3)).join(', ') || 'Days not set'}
            {doctorData?.timings ? ` · ${doctorData.timings}` : ''}
          </Text>
          <Ionicons name="create-outline" size={13} color={Colors.primary} />
        </TouchableOpacity>
      )}

      {/* Search Bar */}
      <View style={[styles.searchBar, searchFocused && styles.searchBarFocused]}>
        <Ionicons name="search" size={18} color={Colors.textTertiary} />
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search patients, symptoms, phone..."
          placeholderTextColor={Colors.textTertiary}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          returnKeyType="search"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={16} color={Colors.textTertiary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsWrap} contentContainerStyle={styles.tabsContent}>
        {TABS.map((tab) => {
          const count = tabCount(tab);
          const isCallback = tab === 'callback';
          return (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && styles.tabActive, isCallback && activeTab !== tab && styles.tabCallback]}
              onPress={() => setActiveTab(tab)}
            >
              {isCallback && <Ionicons name="call" size={12} color={activeTab === tab ? '#fff' : '#7C3AED'} />}
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive, isCallback && activeTab !== tab && { color: '#7C3AED' }]}>
                {tab === 'callback' ? 'Callbacks' : getStatusLabel(tab)}
              </Text>
              {count > 0 && (
                <View style={[styles.tabBadge, activeTab === tab && styles.tabBadgeActive, isCallback && activeTab !== tab && { backgroundColor: '#EDE9FE' }]}>
                  <Text style={[styles.tabBadgeText, activeTab === tab && styles.tabBadgeTextActive, isCallback && activeTab !== tab && { color: '#7C3AED' }]}>{count}</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Search Results Count */}
      {searchQuery.length > 0 && (
        <View style={styles.searchResultRow}>
          <Ionicons name="search" size={13} color={Colors.textTertiary} />
          <Text style={styles.searchResultText}>{filtered.length} result{filtered.length !== 1 ? 's' : ''} for "{searchQuery}"</Text>
        </View>
      )}

      {/* Content */}
      {loading ? (
        <ActivityIndicator size="large" color={Colors.primary} style={styles.loader} />
      ) : filtered.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name={searchQuery ? 'search-outline' : 'people-outline'} size={56} color={Colors.borderLight} />
          <Text style={styles.emptyTitle}>
            {searchQuery ? `No results for "${searchQuery}"` : `No ${activeTab} patients`}
          </Text>
          <Text style={styles.emptySub}>
            {searchQuery ? 'Try a different name, symptom, or phone number' :
             activeTab === 'callback' ? 'Callbacks you schedule will appear here' :
             activeTab === 'pending' ? 'New booking requests appear here' :
             activeTab === 'confirmed' ? 'Confirmed appointments show here' :
             'No records in this category'}
          </Text>
        </View>
      ) : (
        <ScrollView
          style={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} colors={[Colors.primary]} />}
          keyboardShouldPersistTaps="handled"
        >
          {filtered.map((booking) => {
            const isCallback = booking.callbackRequested && activeTab === 'callback';
            return (
              <View key={booking.id} style={[styles.card, isCallback && styles.cardCallback]}>

                {/* Callback badge */}
                {booking.callbackRequested && (
                  <View style={styles.callbackBanner}>
                    <Ionicons name="call" size={12} color="#7C3AED" />
                    <Text style={styles.callbackBannerText}>
                      Callback · {CALLBACK_REASONS.find(r => r.key === booking.callbackReasonType)?.label || booking.callbackReasonType || 'Scheduled'}
                    </Text>
                  </View>
                )}

                {/* Card Top */}
                <View style={styles.cardTop}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{(booking.patientName || 'P')[0].toUpperCase()}</Text>
                  </View>
                  <View style={styles.cardInfo}>
                    <Text style={styles.patientName}>{booking.patientName}</Text>
                    <View style={styles.cardMeta}>
                      <Ionicons name="calendar-outline" size={12} color={Colors.textTertiary} />
                      <Text style={styles.cardMetaText}>{formatDate(booking.appointmentDate, { day: 'numeric', month: 'short' })}</Text>
                      <Text style={styles.cardMetaDot}>·</Text>
                      <Text style={styles.cardMetaText}>{booking.patientAge} yrs</Text>
                      <Text style={styles.cardMetaDot}>·</Text>
                      <Text style={styles.cardMetaText}>#{booking.queueNumber}</Text>
                    </View>
                  </View>
                  <View style={[styles.badge, { backgroundColor: getStatusColor(booking.status) + '18' }]}>
                    <Text style={[styles.badgeText, { color: getStatusColor(booking.status) }]}>{getStatusLabel(booking.status)}</Text>
                  </View>
                </View>

                {/* Symptoms */}
                <View style={styles.symptomsRow}>
                  <Ionicons name="fitness-outline" size={13} color={Colors.textTertiary} />
                  <Text style={styles.symptomsRowText} numberOfLines={1}>{booking.symptoms}</Text>
                </View>

                {/* Existing conditions */}
                {!!booking.existingConditions && (
                  <View style={styles.conditionsRow}>
                    <Ionicons name="warning-outline" size={12} color="#D97706" />
                    <Text style={styles.conditionsText} numberOfLines={1}>{booking.existingConditions}</Text>
                  </View>
                )}

                {/* Callback note */}
                {booking.callbackNote ? (
                  <View style={styles.callbackNoteRow}>
                    <Ionicons name="chatbubble-outline" size={12} color="#7C3AED" />
                    <Text style={styles.callbackNoteText} numberOfLines={2}>{booking.callbackNote}</Text>
                  </View>
                ) : null}

                {/* Inline Actions */}
                {booking.status === 'pending' && (
                  <View style={styles.inlineActions}>
                    <TouchableOpacity style={styles.inlineReject} onPress={() => handleReject(booking)} activeOpacity={0.8}>
                      <Ionicons name="close" size={14} color={Colors.error} />
                      <Text style={styles.inlineRejectText}>Reject</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.inlineAccept} onPress={() => handleAccept(booking)} activeOpacity={0.8}>
                      <Ionicons name="checkmark" size={14} color="#fff" />
                      <Text style={styles.inlineAcceptText}>Confirm</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {booking.status === 'confirmed' && (
                  <View style={styles.inlineActions}>
                    <TouchableOpacity style={styles.inlineComplete} onPress={() => openComplete(booking)} activeOpacity={0.85}>
                      <Ionicons name="checkmark-circle-outline" size={14} color={Colors.primary} />
                      <Text style={styles.inlineCompleteText}>Complete Visit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.inlineCallback} onPress={() => openCallback(booking)} activeOpacity={0.85}>
                      <Ionicons name="call-outline" size={14} color="#7C3AED" />
                      <Text style={styles.inlineCallbackText}>Call Back</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {booking.status === 'completed' && !booking.callbackRequested && (
                  <TouchableOpacity style={styles.callbackFullBtn} onPress={() => openCallback(booking)} activeOpacity={0.85}>
                    <Ionicons name="call-outline" size={15} color="#7C3AED" />
                    <Text style={styles.callbackFullBtnText}>Schedule Callback Appointment</Text>
                  </TouchableOpacity>
                )}

              </View>
            );
          })}
          <View style={{ height: 32 }} />
        </ScrollView>
      )}

      {/* Schedule Modal */}
      <ScheduleModal
        visible={scheduleModal} onClose={() => setScheduleModal(false)}
        currentDays={doctorData?.availableDays || []} currentTimings={doctorData?.timings || ''}
        doctorId={user?.uid || ''}
        onSaved={(days, timings) => setDoctorData((p: any) => ({ ...p, availableDays: days, timings }))}
      />

      {/* Complete Modal */}
      <CompleteModal
        booking={selectedBooking} visible={completeModal}
        onClose={() => setCompleteModal(false)} doctorData={doctorData} onDone={fetchData}
      />

      {/* Callback Modal */}
      <CallbackModal
        booking={selectedBooking} visible={callbackModal}
        onClose={() => setCallbackModal(false)} doctorData={doctorData} onSaved={fetchData}
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  loader: { marginTop: 100 },

  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: Spacing.xxl, paddingTop: Spacing.lg, paddingBottom: Spacing.sm },
  title: { fontSize: FontSize.xxxl, fontWeight: FontWeight.bold, color: Colors.text },
  subtitle: { fontSize: FontSize.sm, color: Colors.textSecondary, marginTop: 2 },
  scheduleBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: Colors.primaryFaded, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, borderWidth: 1, borderColor: Colors.primary + '30' },
  scheduleBtnText: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.primary },

  scheduleBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: Spacing.xxl, marginBottom: Spacing.sm, backgroundColor: Colors.primaryFaded, borderRadius: BorderRadius.sm, paddingHorizontal: Spacing.lg, paddingVertical: 6, borderWidth: 1, borderColor: Colors.primary + '30' },
  scheduleBannerText: { flex: 1, fontSize: FontSize.xs, color: Colors.primary, fontWeight: FontWeight.medium },

  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.lg, height: 46, marginHorizontal: Spacing.xxl, marginBottom: Spacing.sm, borderWidth: 1, borderColor: Colors.border, gap: 8 },
  searchBarFocused: { borderColor: Colors.primary },
  searchInput: { flex: 1, fontSize: FontSize.md, color: Colors.text },
  searchResultRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: Spacing.xxl, marginBottom: Spacing.sm },
  searchResultText: { fontSize: FontSize.xs, color: Colors.textSecondary },

  tabsWrap: { maxHeight: 52, paddingLeft: Spacing.xxl, marginBottom: Spacing.sm },
  tabsContent: { gap: Spacing.sm, paddingRight: Spacing.xxl, alignItems: 'center' },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, borderRadius: BorderRadius.full, backgroundColor: Colors.surfaceAlt },
  tabActive: { backgroundColor: Colors.primary },
  tabCallback: { backgroundColor: '#EDE9FE', borderWidth: 1, borderColor: '#C4B5FD' },
  tabText: { fontSize: FontSize.sm, fontWeight: FontWeight.medium, color: Colors.textSecondary },
  tabTextActive: { color: '#fff' },
  tabBadge: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: Colors.border, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  tabBadgeActive: { backgroundColor: 'rgba(255,255,255,0.3)' },
  tabBadgeText: { fontSize: 10, fontWeight: '700', color: Colors.textSecondary },
  tabBadgeTextActive: { color: '#fff' },

  list: { flex: 1, paddingHorizontal: Spacing.xxl, paddingTop: Spacing.sm },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: Spacing.xxxl },
  emptyTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text, marginTop: Spacing.lg, textAlign: 'center' },
  emptySub: { fontSize: FontSize.sm, color: Colors.textTertiary, marginTop: Spacing.sm, textAlign: 'center', lineHeight: 20 },

  card: { backgroundColor: Colors.surface, borderRadius: BorderRadius.lg, padding: Spacing.lg, marginBottom: Spacing.md, ...Shadow.sm, borderWidth: 1, borderColor: Colors.borderLight },
  cardCallback: { borderColor: '#C4B5FD', borderWidth: 1.5 },

  callbackBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.purpleFaded, borderRadius: BorderRadius.sm, paddingHorizontal: Spacing.md, paddingVertical: 4, marginBottom: Spacing.sm, alignSelf: 'flex-start' },
  callbackBannerText: { fontSize: FontSize.xs, color: C.purple, fontWeight: '700' },

  cardTop: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.accentFaded, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.primary },
  cardInfo: { flex: 1, marginLeft: Spacing.md },
  patientName: { fontSize: FontSize.md, fontWeight: FontWeight.semibold, color: Colors.text },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3, flexWrap: 'wrap' },
  cardMetaText: { fontSize: FontSize.xs, color: Colors.textSecondary },
  cardMetaDot: { fontSize: FontSize.xs, color: Colors.textTertiary },
  badge: { paddingHorizontal: Spacing.sm, paddingVertical: 3, borderRadius: BorderRadius.sm },
  badgeText: { fontSize: FontSize.xs, fontWeight: '700' },

  symptomsRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: Spacing.sm, borderTopWidth: 1, borderTopColor: Colors.borderLight },
  symptomsRowText: { flex: 1, fontSize: FontSize.xs, color: Colors.textSecondary },
  conditionsRow: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.amberFaded, borderRadius: BorderRadius.sm, paddingHorizontal: Spacing.sm, paddingVertical: 4, marginBottom: Spacing.sm },
  conditionsText: { flex: 1, fontSize: FontSize.xs, color: C.amber, fontWeight: FontWeight.medium },
  callbackNoteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, backgroundColor: C.purpleFaded, borderRadius: BorderRadius.sm, paddingHorizontal: Spacing.sm, paddingVertical: 6, marginBottom: Spacing.sm },
  callbackNoteText: { flex: 1, fontSize: FontSize.xs, color: C.purple, lineHeight: 16 },

  inlineActions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  inlineReject: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 34, borderRadius: BorderRadius.sm, backgroundColor: C.redFaded, gap: 4 },
  inlineRejectText: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.error },
  inlineAccept: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 34, borderRadius: BorderRadius.sm, backgroundColor: '#10B981', gap: 4 },
  inlineAcceptText: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: '#fff' },
  inlineComplete: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 34, borderRadius: BorderRadius.sm, backgroundColor: Colors.primaryFaded, gap: 5, borderWidth: 1, borderColor: Colors.primary + '40' },
  inlineCompleteText: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.primary },
  inlineCallback: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 34, paddingHorizontal: Spacing.lg, borderRadius: BorderRadius.sm, backgroundColor: C.purpleFaded, gap: 4, borderWidth: 1, borderColor: C.purple + '60' },
  inlineCallbackText: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: C.purple },

  callbackFullBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 36, borderRadius: BorderRadius.sm, backgroundColor: C.purpleFaded, gap: 6, marginTop: Spacing.sm, borderWidth: 1, borderColor: C.purple + '60' },
  callbackFullBtnText: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: C.purple },

  // Shared Modal
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: Colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: Spacing.xxl, paddingTop: Spacing.md, maxHeight: SCREEN_HEIGHT * 0.88, ...Shadow.lg },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.border, alignSelf: 'center', marginBottom: Spacing.lg },
  sheetTitle: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, color: Colors.text },
  sheetSub: { fontSize: FontSize.sm, color: Colors.textSecondary, marginTop: 4, marginBottom: Spacing.xl },
  sheetFooter: { paddingVertical: Spacing.lg, borderTopWidth: 1, borderTopColor: Colors.border },
  actionRow: { flexDirection: 'row', gap: Spacing.md },
  completeBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 52, borderRadius: BorderRadius.md, backgroundColor: Colors.primary, gap: 8 },
  completeBtnText: { fontSize: FontSize.md, fontWeight: FontWeight.semibold, color: '#fff' },
  cancelBtn: { width: 100, height: 52, justifyContent: 'center', alignItems: 'center', borderRadius: BorderRadius.md, backgroundColor: Colors.surfaceAlt },
  cancelBtnText: { fontSize: FontSize.md, fontWeight: FontWeight.semibold, color: Colors.textSecondary },
  readonlyBox: { backgroundColor: '#FEF2F2', borderRadius: BorderRadius.md, padding: Spacing.lg, borderWidth: 1, borderColor: '#FECACA', marginBottom: Spacing.xl },
  readonlyLabel: { fontSize: FontSize.xs, fontWeight: FontWeight.semibold, color: '#B91C1C', marginBottom: 6 },
  readonlyText: { fontSize: FontSize.sm, color: '#B91C1C', lineHeight: 20 },
  fieldLabel: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.text, marginBottom: Spacing.sm },
  input: { backgroundColor: Colors.surfaceAlt, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.lg, height: 48, fontSize: FontSize.md, color: Colors.text, borderWidth: 1, borderColor: Colors.border, marginBottom: Spacing.lg },
  inputMulti: { height: 'auto' as any, paddingVertical: Spacing.md, minHeight: 90, textAlignVertical: 'top' },
});