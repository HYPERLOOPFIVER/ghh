import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl, Modal, Pressable,
  TextInput, KeyboardAvoidingView, Platform, Dimensions,
  StatusBar, Animated, Image, FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import {
  collection, query, where, getDoc, onSnapshot,
  doc, updateDoc, addDoc, Timestamp, orderBy,
} from 'firebase/firestore';
import { db } from '../firebase';

const { width: SW, height: SH } = Dimensions.get('window');

// ─── Design Tokens (Zeyphra Health Deep Space Gold/Purple) ──────────────────────
const T = {
  // Backgrounds
  bg:          '#0B0B0C',
  surface:     '#131315',
  card:        '#1A1A1E',
  cardRaised:  '#202026',
  overlay:     'rgba(11,11,12,0.94)',

  // Borders
  border:      'rgba(255,255,255,0.07)',
  borderGlow:  'rgba(218,183,110,0.25)',

  // Brand — Gold accent replaces Blue
  blue:        '#dab76e',        // Gold
  blueDim:     '#3d3018',
  blueGlow:    'rgba(218,183,110,0.15)',
  cyan:        '#c9a85c',        // Deep gold tone
  cyanGlow:    'rgba(201,168,92,0.12)',

  // Semantic
  green:       '#34D399',
  greenGlow:   'rgba(52,211,153,0.15)',
  amber:       '#FBBF24',
  amberGlow:   'rgba(251,191,36,0.15)',
  red:         '#F87171',
  redGlow:     'rgba(248,113,113,0.15)',
  violet:      '#A246A5',        // Purple for completions
  violetGlow:  'rgba(162,70,165,0.15)',

  // Text
  text:        '#F5F0E8',
  textSub:     'rgba(245,240,232,0.55)',
  textMuted:   'rgba(245,240,232,0.30)',
  textDim:     'rgba(245,240,232,0.12)',
};

// ─── Types ─────────────────────────────────────────────────────────────────────
interface Booking {
  id: string;
  patientName: string;
  patientAge: number;
  symptoms: string;
  existingConditions?: string;
  notes?: string;
  userId: string;
  userName?: string;
  userPhone?: string;
  appointmentDate: any;
  appointmentDateStr: string;
  appointmentDay: string;
  queueNumber: number;
  totalAmount: number;
  consultationFee: number;
  status: string;
  confirmedByDoctor: boolean;
  createdAt: any;
}

interface Medicine {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

// ─── Cloudinary ────────────────────────────────────────────────────────────────
const CLOUDINARY_CLOUD_NAME = 'dwnsgport';
const CLOUDINARY_UPLOAD_PRESET = 'PRESCRIPTIONS';

async function uploadToCloudinary(imageUri: string) {
  const fd = new FormData();
  fd.append('file', { uri: imageUri, type: 'image/jpeg', name: 'prescription.jpg' } as any);
  fd.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  fd.append('folder', 'prescriptions');
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, { method: 'POST', body: fd });
  const data = await res.json();
  if (!data.secure_url) throw new Error(data.error?.message || 'Upload failed');
  return {
    image_url: data.secure_url,
    pdf_url:   data.secure_url.replace(/\.[^/.]+$/, '.pdf'),
    public_id: data.public_id,
  };
}

// ─── Helpers ───────────────────────────────────────────────────────────────────
const toDate = (v: any): Date | null => {
  if (!v) return null;
  if (v?.toDate) return v.toDate();
  if (v?.seconds) return new Date(v.seconds * 1000);
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
};
const fmtDate = (v: any, o?: any) => {
  const d = toDate(v); if (!d) return '—';
  return d.toLocaleDateString('en-IN', o || { weekday: 'short', day: 'numeric', month: 'short' });
};
const isToday = (v: any) => { const d = toDate(v); return !!d && d.toDateString() === new Date().toDateString(); };
const emptyMed = (): Medicine => ({ name: '', dosage: '', frequency: '', duration: '', instructions: '' });

const STATUS: Record<string, { color: string; glow: string; label: string; icon: string }> = {
  confirmed: { color: T.green,  glow: T.greenGlow,  label: 'Confirmed', icon: 'checkmark-circle' },
  pending:   { color: T.amber,  glow: T.amberGlow,  label: 'Pending',   icon: 'time' },
  cancelled: { color: T.red,    glow: T.redGlow,    label: 'Cancelled', icon: 'close-circle' },
  completed: { color: T.violet, glow: T.violetGlow, label: 'Done',      icon: 'checkmark-done-circle' },
};
const getStatus = (s?: string) => STATUS[s || ''] || { color: T.textMuted, glow: 'transparent', label: 'Unknown', icon: 'help-circle' };

// ─── Toast ─────────────────────────────────────────────────────────────────────
function Toast({ visible, title, message, type, onClose }: any) {
  const fadeY = useRef(new Animated.Value(40)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(fadeY, { toValue: 0, useNativeDriver: true, tension: 80, friction: 8 }),
        Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
      const t = setTimeout(onClose, 3200);
      return () => clearTimeout(t);
    } else {
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => fadeY.setValue(40));
    }
  }, [visible]);

  const colors: Record<string, string> = { success: T.green, error: T.red, warning: T.amber, info: T.blue };
  const icons:  Record<string, string> = { success: 'checkmark-circle', error: 'alert-circle', warning: 'warning', info: 'information-circle' };
  const col = colors[type] || T.blue;
  const ico = icons[type] || 'information-circle';

  if (!visible) return null;
  return (
    <Modal transparent visible={visible} animationType="none" statusBarTranslucent>
      <View style={{ position: 'absolute', bottom: 48, left: 20, right: 20, alignItems: 'center' }} pointerEvents="none">
        <Animated.View style={[TS.toast, { borderColor: col + '50', transform: [{ translateY: fadeY }], opacity }]}>
          <View style={[TS.iconWrap, { backgroundColor: col + '20' }]}>
            <Ionicons name={ico as any} size={20} color={col} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[TS.title, { color: col }]}>{title}</Text>
            {!!message && <Text style={TS.msg}>{message}</Text>}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
const TS = StyleSheet.create({
  toast:   { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: T.card, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16, borderWidth: 1, width: '100%', shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.5, shadowRadius: 20, elevation: 20 },
  iconWrap:{ width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  title:   { fontSize: 14, fontWeight: '800', letterSpacing: 0.2 },
  msg:     { fontSize: 12, color: T.textSub, marginTop: 1, lineHeight: 17 },
});

// ─── useToast hook ─────────────────────────────────────────────────────────────
function useToast() {
  const [toast, setToast] = useState({ visible: false, title: '', message: '', type: 'success' });
  const show = (title: string, message = '', type = 'success') => setToast({ visible: true, title, message, type });
  const hide = () => setToast(t => ({ ...t, visible: false }));
  return { toast, show, hide };
}

// ─── Auto-Approve Modal ────────────────────────────────────────────────────────
function AutoApproveModal({ visible, onClose, enabled, limit, onSave }: any) {
  const [on, setOn]   = useState(enabled);
  const [lim, setLim] = useState(String(limit));
  const presets = [10, 20, 30, 50, 100];
  useEffect(() => { if (visible) { setOn(enabled); setLim(String(limit)); } }, [visible]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: T.overlay }} onPress={onClose} />
      <View style={SH_S.sheet}>
        <View style={SH_S.pill} />
        <Text style={SH_S.title}>Auto-Approve Settings</Text>
        <Text style={SH_S.sub}>Auto-confirm bookings up to your daily limit</Text>

        <TouchableOpacity style={[AA.row, on && AA.rowOn]} onPress={() => setOn(!on)} activeOpacity={0.85}>
          <View style={[AA.iconBox, { backgroundColor: on ? T.blueGlow : T.card }]}>
            <Ionicons name="flash" size={20} color={on ? T.blue : T.textMuted} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={AA.toggleTitle}>Auto-Approve</Text>
            <Text style={AA.toggleSub}>{on ? '⚡ Active — bookings auto-confirmed' : 'Off — manual review mode'}</Text>
          </View>
          <View style={[AA.sw, on && AA.swOn]}>
            <View style={[AA.thumb, on && AA.thumbOn]} />
          </View>
        </TouchableOpacity>

        {on && <>
          <Text style={AA.limitTitle}>Daily Patient Limit</Text>
          <View style={AA.presets}>
            {presets.map(p => (
              <TouchableOpacity key={p} style={[AA.chip, lim === String(p) && AA.chipOn]} onPress={() => setLim(String(p))}>
                <Text style={[AA.chipTxt, lim === String(p) && AA.chipTxtOn]}>{p}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={AA.inputRow}>
            <Ionicons name="people-outline" size={16} color={T.textMuted} />
            <TextInput style={AA.input} value={lim} onChangeText={setLim} keyboardType="numeric" placeholder="Custom limit" placeholderTextColor={T.textMuted} />
            <Text style={AA.suffix}>/ day</Text>
          </View>
        </>}

        <TouchableOpacity style={SH_S.saveBtn} activeOpacity={0.85} onPress={() => {
          const p = parseInt(lim);
          if (isNaN(p) || p < 1 || p > 500) return;
          onSave(on, p); onClose();
        }}>
          <Ionicons name="save-outline" size={18} color="#fff" />
          <Text style={SH_S.saveTxt}>Save Settings</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

// ─── Booking Detail Modal ──────────────────────────────────────────────────────
function BookingModal({ booking, visible, onClose, onAccept, onReject, onComplete, onPrescribe }: any) {
  if (!booking) return null;
  const st = getStatus(booking.status);
  const isPending   = booking.status === 'pending';
  const isConfirmed = booking.status === 'confirmed';

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: T.overlay }} onPress={onClose} />
      <View style={[SH_S.sheet, { maxHeight: SH * 0.88 }]}>
        <View style={SH_S.pill} />
        <ScrollView showsVerticalScrollIndicator={false}>

          {/* Status Banner */}
          <View style={[BD.banner, { backgroundColor: st.glow, borderColor: st.color + '50' }]}>
            <View style={[BD.dot, { backgroundColor: st.color }]} />
            <Text style={[BD.bannerTxt, { color: st.color }]}>{st.label}</Text>
            <View style={BD.queueBadge}>
              <Text style={BD.queueTxt}>Queue #{booking.queueNumber}</Text>
            </View>
          </View>

          {/* Patient Info */}
          <View style={BD.patientRow}>
            <View style={[BD.avatar, { backgroundColor: st.glow, borderColor: st.color + '60' }]}>
              <Text style={[BD.avatarTxt, { color: st.color }]}>{(booking.patientName || 'P')[0].toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={BD.name}>{booking.patientName}</Text>
              <Text style={BD.meta}>{booking.patientAge} years old{booking.userPhone ? `  ·  ${booking.userPhone}` : ''}</Text>
            </View>
          </View>

          {/* Grid */}
          <View style={BD.grid}>
            <View style={BD.gridCell}>
              <Ionicons name="calendar-outline" size={13} color={T.blue} />
              <Text style={BD.gridLabel}>Appointment</Text>
              <Text style={BD.gridVal}>{fmtDate(booking.appointmentDate, { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
            </View>
            <View style={BD.gridCell}>
              <Ionicons name="wallet-outline" size={13} color={T.cyan} />
              <Text style={BD.gridLabel}>Fee</Text>
              <Text style={[BD.gridVal, { color: T.cyan }]}>₹{booking.totalAmount}</Text>
            </View>
          </View>

          <InfoBox label="🩺 Symptoms" text={booking.symptoms} color={T.red} />
          {!!booking.existingConditions && <InfoBox label="⚠️ Conditions / Allergies" text={booking.existingConditions} color={T.amber} />}
          {!!booking.notes && <InfoBox label="📝 Notes" text={booking.notes} color={T.blue} />}
          <View style={{ height: 16 }} />
        </ScrollView>

        {(isPending || isConfirmed) && (
          <View style={BD.footer}>
            {isPending && (
              <View style={BD.btnRow}>
                <TouchableOpacity style={BD.rejectBtn} onPress={() => { onClose(); setTimeout(() => onReject(booking), 300); }}>
                  <Ionicons name="close" size={17} color={T.red} />
                  <Text style={[BD.btnTxt, { color: T.red }]}>Reject</Text>
                </TouchableOpacity>
                <TouchableOpacity style={BD.acceptBtn} onPress={() => { onAccept(booking); onClose(); }}>
                  <Ionicons name="checkmark" size={17} color="#fff" />
                  <Text style={[BD.btnTxt, { color: '#fff' }]}>Confirm</Text>
                </TouchableOpacity>
              </View>
            )}
            {isConfirmed && (
              <View style={BD.btnRow}>
                <TouchableOpacity style={BD.prescribeBtn} onPress={() => { onClose(); setTimeout(() => onPrescribe(booking), 300); }}>
                  <Ionicons name="document-text-outline" size={17} color={T.blue} />
                  <Text style={[BD.btnTxt, { color: T.blue }]}>Prescribe</Text>
                </TouchableOpacity>
                <TouchableOpacity style={BD.doneBtn} onPress={() => { onComplete(booking); onClose(); }}>
                  <Ionicons name="checkmark-done" size={17} color="#fff" />
                  <Text style={[BD.btnTxt, { color: '#fff' }]}>Mark Done</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </View>
    </Modal>
  );
}

function InfoBox({ label, text, color }: { label: string; text: string; color: string }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ fontSize: 11, fontWeight: '700', color: T.textSub, marginBottom: 7, letterSpacing: 0.8, textTransform: 'uppercase' }}>{label}</Text>
      <View style={{ backgroundColor: color + '10', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: color + '35' }}>
        <Text style={{ fontSize: 14, color: color + 'EE', lineHeight: 21 }}>{text}</Text>
      </View>
    </View>
  );
}

// ─── Prescription Type Picker ──────────────────────────────────────────────────
function PrescriptionTypeModal({ booking, visible, onClose, onDigital, onHandwritten }: any) {
  if (!booking) return null;
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: T.overlay }} onPress={onClose} />
      <View style={SH_S.sheet}>
        <View style={SH_S.pill} />
        <Text style={SH_S.title}>Write Prescription</Text>
        <Text style={SH_S.sub}>Patient: <Text style={{ color: T.text, fontWeight: '800' }}>{booking.patientName}</Text></Text>

        {[
          { icon: 'create-outline', color: T.blue, glow: T.blueGlow, title: 'Digital Prescription', sub: 'Type diagnosis, medicines & follow-up notes', fn: onDigital },
          { icon: 'camera-outline', color: T.amber, glow: T.amberGlow, title: 'Scan Handwritten', sub: 'Photograph paper prescription — uploads instantly to cloud', fn: onHandwritten },
        ].map(opt => (
          <TouchableOpacity key={opt.title} style={[PT.card, { borderColor: opt.color + '30' }]} onPress={opt.fn} activeOpacity={0.82}>
            <View style={[PT.ico, { backgroundColor: opt.glow }]}>
              <Ionicons name={opt.icon as any} size={24} color={opt.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={PT.title}>{opt.title}</Text>
              <Text style={PT.sub}>{opt.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={14} color={T.textMuted} />
          </TouchableOpacity>
        ))}
        <TouchableOpacity style={{ paddingVertical: 18, alignItems: 'center' }} onPress={onClose}>
          <Text style={{ color: T.textMuted, fontSize: 14 }}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

// ─── Digital Prescription Form ─────────────────────────────────────────────────
function DigitalPrescriptionModal({ booking, visible, doctorData, onSaved, onClose }: any) {
  const [diagnosis, setDiagnosis]               = useState('');
  const [existingConditions, setExisting]       = useState('');
  const [medicines, setMedicines]               = useState<Medicine[]>([emptyMed()]);
  const [labTests, setLabTests]                 = useState('');
  const [advice, setAdvice]                     = useState('');
  const [followUpDate, setFollowUpDate]         = useState('');
  const [followUpNotes, setFollowUpNotes]       = useState('');
  const [saving, setSaving]                     = useState(false);
  const { toast, show: showToast, hide: hideToast } = useToast();

  useEffect(() => {
    if (!visible) { setDiagnosis(''); setExisting(''); setMedicines([emptyMed()]); setLabTests(''); setAdvice(''); setFollowUpDate(''); setFollowUpNotes(''); }
  }, [visible]);

  const updMed = (i: number, f: keyof Medicine, v: string) =>
    setMedicines(m => m.map((med, idx) => idx === i ? { ...med, [f]: v } : med));

  const handleSave = async () => {
    if (!diagnosis.trim()) { showToast('Required', 'Please enter a diagnosis', 'warning'); return; }
    const valid = medicines.filter(m => m.name.trim());
    if (!valid.length) { showToast('Required', 'Add at least one medicine', 'warning'); return; }
    setSaving(true);
    try {
      await addDoc(collection(db, 'summaries'), {
        bookingId: booking.id, doctorId: doctorData?.uid || '', doctorName: doctorData?.name || '',
        doctorSpecialty: doctorData?.specialty || 'General', userId: booking.userId,
        userName: booking.userName || '', patientName: booking.patientName, patientAge: booking.patientAge,
        appointmentDate: booking.appointmentDate, appointmentDateStr: booking.appointmentDateStr,
        symptoms: booking.symptoms, existingConditions, diagnosis: diagnosis.trim(),
        medicines: valid, labTests: labTests.split(',').map(t => t.trim()).filter(Boolean),
        advice: advice.trim(), followUpDate: followUpDate.trim(), followUpNotes: followUpNotes.trim(),
        prescriptionType: 'digital', createdAt: Timestamp.now(), updatedAt: Timestamp.now(),
      });
      await updateDoc(doc(db, 'bookings', booking.id), {
        status: 'completed', prescriptionWritten: true, completedAt: Timestamp.now(),
      });
      onSaved();
      onClose();
    } catch (e: any) {
      showToast('Error', e.message || 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!booking) return null;
  return (
    <>
      <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
        <SafeAreaView style={{ flex: 1, backgroundColor: T.bg }}>
          <StatusBar barStyle="light-content" />
          <View style={MH.header}>
            <TouchableOpacity onPress={onClose} style={MH.backBtn}>
              <Ionicons name="arrow-back" size={22} color={T.text} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={MH.title}>Digital Prescription</Text>
              <Text style={MH.sub}>{booking.patientName} · #{booking.queueNumber}</Text>
            </View>
            <View style={MH.badge}>
              <Ionicons name="create-outline" size={13} color={T.blue} />
              <Text style={[MH.badgeTxt, { color: T.blue }]}>Digital</Text>
            </View>
          </View>

          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>

              <FormSection label="⚠️ Existing Conditions / Allergies">
                <StyledInput value={existingConditions} onChangeText={setExisting} placeholder="Diabetes, hypertension, allergies..." multiline />
              </FormSection>

              <FormSection label="🩺 Diagnosis" required>
                <StyledInput value={diagnosis} onChangeText={setDiagnosis} placeholder="Primary diagnosis..." multiline />
              </FormSection>

              <View style={{ marginBottom: 24 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <Text style={DP.secLabel}>💊 Medicines <Text style={{ color: T.red }}>*</Text></Text>
                  <TouchableOpacity style={DP.addMedBtn} onPress={() => setMedicines(m => [...m, emptyMed()])}>
                    <Ionicons name="add-circle" size={16} color={T.blue} />
                    <Text style={DP.addMedTxt}>Add Medicine</Text>
                  </TouchableOpacity>
                </View>
                {medicines.map((med, i) => (
                  <View key={i} style={DP.medCard}>
                    <View style={DP.medHead}>
                      <View style={DP.medNum}><Text style={DP.medNumTxt}>{i + 1}</Text></View>
                      <Text style={DP.medHeadTxt}>Medicine #{i + 1}</Text>
                      {medicines.length > 1 && (
                        <TouchableOpacity onPress={() => setMedicines(m => m.filter((_, j) => j !== i))}>
                          <Ionicons name="trash-outline" size={16} color={T.red} />
                        </TouchableOpacity>
                      )}
                    </View>
                    <StyledInput value={med.name} onChangeText={(v: string) => updMed(i, 'name', v)} placeholder="Medicine name" />
                    <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={DP.miniLabel}>Dosage</Text>
                        <StyledInput value={med.dosage} onChangeText={(v: string) => updMed(i, 'dosage', v)} placeholder="500mg" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={DP.miniLabel}>Frequency</Text>
                        <StyledInput value={med.frequency} onChangeText={(v: string) => updMed(i, 'frequency', v)} placeholder="1-0-1" />
                      </View>
                    </View>
                    <Text style={[DP.miniLabel, { marginTop: 8 }]}>Duration</Text>
                    <StyledInput value={med.duration} onChangeText={(v: string) => updMed(i, 'duration', v)} placeholder="5 days" />
                    <Text style={[DP.miniLabel, { marginTop: 8 }]}>Instructions</Text>
                    <StyledInput value={med.instructions} onChangeText={(v: string) => updMed(i, 'instructions', v)} placeholder="After meals" />
                  </View>
                ))}
              </View>

              <FormSection label="🔬 Lab Tests" hint="Separate with commas">
                <StyledInput value={labTests} onChangeText={setLabTests} placeholder="CBC, Blood Sugar, X-Ray..." />
              </FormSection>

              <FormSection label="📝 Doctor's Advice">
                <StyledInput value={advice} onChangeText={setAdvice} placeholder="Rest, diet, precautions..." multiline />
              </FormSection>

              <FormSection label="📅 Follow Up">
                <StyledInput value={followUpDate} onChangeText={setFollowUpDate} placeholder="After 7 days" />
                <View style={{ height: 8 }} />
                <StyledInput value={followUpNotes} onChangeText={setFollowUpNotes} placeholder="Follow-up instructions..." />
              </FormSection>

              <TouchableOpacity style={[DP.saveBtn, saving && { opacity: 0.6 }]} onPress={handleSave} disabled={saving} activeOpacity={0.85}>
                {saving
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <><Ionicons name="cloud-upload-outline" size={19} color="#fff" /><Text style={DP.saveTxt}>Save Prescription</Text></>}
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
      <Toast {...toast} onClose={hideToast} />
    </>
  );
}

function FormSection({ label, children, required, hint }: any) {
  return (
    <View style={{ marginBottom: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 6 }}>
        <Text style={DP.secLabel}>{label}{required && <Text style={{ color: T.red }}> *</Text>}</Text>
        {hint && <Text style={{ fontSize: 11, color: T.textMuted }}>· {hint}</Text>}
      </View>
      {children}
    </View>
  );
}

function StyledInput({ multiline, ...props }: any) {
  return (
    <TextInput
      style={[DP.input, multiline && { minHeight: 80, paddingTop: 12, textAlignVertical: 'top' }]}
      placeholderTextColor={T.textMuted}
      multiline={multiline}
      {...props}
    />
  );
}

// ─── Handwritten Scan Modal ────────────────────────────────────────────────────
// BUG FIX: previously closed modal before Firestore save, now awaits properly
function HandwrittenModal({ booking, visible, onClose, doctorData, onSaved }: any) {
  const [step, setStep]               = useState<'capture' | 'uploading' | 'review'>('capture');
  const [uploadResult, setUploadResult] = useState<any>(null);
  const [saving, setSaving]           = useState(false);
  const { toast, show: showToast, hide: hideToast } = useToast();
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (visible) { setStep('capture'); setUploadResult(null); setSaving(false); }
  }, [visible]);

  useEffect(() => {
    if (step === 'uploading') {
      Animated.loop(Animated.sequence([
        Animated.timing(pulse, { toValue: 1.12, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])).start();
    } else { pulse.setValue(1); }
  }, [step]);

  async function processImage(uri: string) {
    setStep('uploading');
    try {
      const enhanced = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 1400 } }], { compress: 0.92, format: ImageManipulator.SaveFormat.JPEG });
      const result = await uploadToCloudinary(enhanced.uri);
      setUploadResult(result);
      setStep('review');
      showToast('Uploaded!', 'Prescription ready to save to records.', 'success');
    } catch (err: any) {
      showToast('Upload Failed', err.message || 'Check internet connection', 'error');
      setStep('capture');
    }
  }

  async function takePhoto() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') { showToast('Permission', 'Camera access required', 'warning'); return; }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.9, allowsEditing: true, aspect: [3, 4] });
    if (!result.canceled && result.assets[0]) await processImage(result.assets[0].uri);
  }

  async function pickGallery() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.9, allowsEditing: true, aspect: [3, 4] });
    if (!result.canceled && result.assets[0]) await processImage(result.assets[0].uri);
  }

  // ✅ FIXED: properly awaits Firestore writes before calling onSaved/onClose
  const handleSave = async () => {
    if (!uploadResult) { showToast('Error', 'No prescription uploaded yet', 'error'); return; }
    setSaving(true);
    try {
      await addDoc(collection(db, 'summaries'), {
        bookingId:           booking.id,
        doctorId:            doctorData?.uid || '',
        doctorName:          doctorData?.name || '',
        doctorSpecialty:     doctorData?.specialty || 'General',
        patientId:           booking.userId,
        userId:              booking.userId,
        userName:            booking.userName || '',
        patientName:         booking.patientName,
        patientAge:          booking.patientAge,
        appointmentDate:     booking.appointmentDate,
        appointmentDateStr:  booking.appointmentDateStr,
        symptoms:            booking.symptoms,
        prescriptionImage:   uploadResult.image_url,
        prescriptionPdf:     uploadResult.pdf_url,
        cloudinaryPublicId:  uploadResult.public_id,
        prescriptionType:    'handwritten',
        uploadedAt:          Timestamp.now(),
        createdAt:           Timestamp.now(),
      });
      await updateDoc(doc(db, 'bookings', booking.id), {
        status:              'completed',
        prescriptionWritten: true,
        prescriptionUrl:     uploadResult.image_url,
        prescriptionPdfUrl:  uploadResult.pdf_url,
        completedAt:         Timestamp.now(),
      });
      // ✅ Both writes succeeded — now close and refresh
      onSaved();
      onClose();
    } catch (err: any) {
      showToast('Save Failed', err.message || 'Could not save to records', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!booking) return null;
  return (
    <>
      <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
        <SafeAreaView style={{ flex: 1, backgroundColor: T.bg }}>
          <StatusBar barStyle="light-content" />
          <View style={MH.header}>
            <TouchableOpacity onPress={onClose} style={MH.backBtn}>
              <Ionicons name="arrow-back" size={22} color={T.text} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={MH.title}>{step === 'capture' ? 'Scan Prescription' : step === 'uploading' ? 'Uploading…' : 'Review & Save'}</Text>
              <Text style={MH.sub}>{booking.patientName} · Queue #{booking.queueNumber}</Text>
            </View>
            {step === 'review' && (
              <View style={[MH.badge, { borderColor: T.green + '50', backgroundColor: T.greenGlow }]}>
                <Ionicons name="cloud-done" size={13} color={T.green} />
                <Text style={[MH.badgeTxt, { color: T.green }]}>Uploaded</Text>
              </View>
            )}
          </View>

          {step === 'capture' && (
            <View style={HW.center}>
              <View style={HW.frame}>
                {['tl','tr','bl','br'].map(pos => <View key={pos} style={[HW.corner, HW[pos as keyof typeof HW] as any]} />)}
                <Ionicons name="document-text-outline" size={52} color={T.blue + '80'} />
              </View>
              <Text style={HW.captureTitle}>Scan Prescription</Text>
              <Text style={HW.captureSub}>Take a clear, well-lit photo.{'\n'}Auto-uploads to cloud storage.</Text>
              <TouchableOpacity style={HW.camBtn} onPress={takePhoto} activeOpacity={0.85}>
                <Ionicons name="camera" size={20} color="#fff" />
                <Text style={HW.camTxt}>Take Photo</Text>
              </TouchableOpacity>
              <TouchableOpacity style={HW.galleryBtn} onPress={pickGallery} activeOpacity={0.85}>
                <Ionicons name="images-outline" size={16} color={T.blue} />
                <Text style={HW.galleryTxt}>Choose from Gallery</Text>
              </TouchableOpacity>
            </View>
          )}

          {step === 'uploading' && (
            <View style={HW.center}>
              <Animated.View style={[HW.orb, { transform: [{ scale: pulse }] }]}>
                <ActivityIndicator size="large" color={T.blue} />
              </Animated.View>
              <Text style={HW.captureTitle}>Uploading to Cloud…</Text>
              <Text style={HW.captureSub}>Enhancing quality and saving securely</Text>
              <View style={HW.progressTrack}>
                <Animated.View style={HW.progressBar} />
              </View>
            </View>
          )}

          {step === 'review' && uploadResult && (
            <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
              <View style={RV.card}>
                <View style={RV.cardHead}>
                  <View style={[RV.iconWrap, { backgroundColor: T.blueGlow }]}>
                    <Ionicons name="document-text" size={22} color={T.blue} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={RV.cardTitle}>Prescription Preview</Text>
                    <Text style={RV.cardSub}>Review before saving to patient records</Text>
                  </View>
                </View>
                <View style={RV.imgWrap}>
                  <Image source={{ uri: uploadResult.image_url }} style={RV.img} resizeMode="contain" />
                  <View style={RV.pdfChip}>
                    <Ionicons name="document-text-outline" size={11} color="#fff" />
                    <Text style={RV.pdfChipTxt}>PDF Ready</Text>
                  </View>
                </View>
                <View style={{ gap: 8, marginTop: 4 }}>
                  <View style={RV.infoRow}><Ionicons name="cloud-done-outline" size={14} color={T.green} /><Text style={RV.infoTxt}>Uploaded to Cloudinary CDN</Text></View>
                  <View style={RV.infoRow}><Ionicons name="phone-portrait-outline" size={14} color={T.blue} /><Text style={RV.infoTxt}>Patient can view instantly in their app</Text></View>
                  <View style={RV.infoRow}><Ionicons name="link-outline" size={14} color={T.cyan} /><Text style={RV.infoTxt}>PDF version auto-generated</Text></View>
                </View>
              </View>

              <TouchableOpacity style={[RV.saveBtn, saving && { opacity: 0.6 }]} onPress={handleSave} disabled={saving} activeOpacity={0.85}>
                {saving
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <><Ionicons name="save-outline" size={20} color="#fff" /><Text style={RV.saveTxt}>Save to Patient Records</Text></>}
              </TouchableOpacity>
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
      <Toast {...toast} onClose={hideToast} />
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// ─── MAIN DASHBOARD ───────────────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════════════
export default function DoctorDashboard() {
  const { user }   = useAuth();
  const router     = useRouter();
  const { toast, show: showToast, hide: hideToast } = useToast();

  const [doctorData, setDoctorData]   = useState<any>(null);
  const [allBookings, setAllBookings] = useState<Booking[]>([]);
  const [loading, setLoading]         = useState(true);
  const [activeTab, setActiveTab]     = useState<'pending' | 'confirmed' | 'completed' | 'all'>('pending');
  const [shopData, setShopData]       = useState<any>(null);

  const [autoOn, setAutoOn]       = useState(false);
  const [autoLimit, setAutoLimit] = useState(50);
  const [autoModal, setAutoModal] = useState(false);

  const [selected, setSelected]         = useState<Booking | null>(null);
  const [bookingModal, setBookingModal] = useState(false);
  const [typeModal, setTypeModal]       = useState(false);
  const [digitalModal, setDigitalModal] = useState(false);
  const [scanModal, setScanModal]       = useState(false);

  // ── Live Firestore snapshot ──────────────────────────────────────────────────
  useEffect(() => {
    if (!user?.uid) return;
    const q = query(collection(db, 'bookings'), where('doctorId', '==', user.uid), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q,
      snap => {
        setAllBookings(snap.docs.map(d => ({ id: d.id, ...d.data() } as Booking)));
        setLoading(false);
      },
      err => {
        console.error('Snapshot error:', err);
        showToast('Connection Error', 'Could not sync bookings', 'error');
        setLoading(false);
      }
    );
    return unsub;
  }, [user?.uid]);

  // ── Doctor profile (one-time) ────────────────────────────────────────────────
  useFocusEffect(useCallback(() => {
    if (!user?.uid) return;
    getDoc(doc(db, 'users', user.uid)).then(snap => {
      if (snap.exists()) setDoctorData({ uid: user.uid, ...snap.data() });
    });
    // Fetch pharmacy shop
    import('firebase/firestore').then(({ getDocs, query, where, collection }) => {
      getDocs(query(collection(db, 'shops'), where('doctorId', '==', user.uid)))
        .then(snap => { if (!snap.empty) setShopData(snap.docs[0].data()); });
    });
  }, [user?.uid]));

  // ── Auto-approve logic ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!autoOn || !allBookings.length) return;
    const confirmed: Record<string, number> = {};
    allBookings.forEach(b => { if (b.status === 'confirmed' && b.appointmentDateStr) confirmed[b.appointmentDateStr] = (confirmed[b.appointmentDateStr] || 0) + 1; });
    const pending = allBookings.filter(b => b.status === 'pending');
    pending.forEach(async b => {
      const key = b.appointmentDateStr;
      if ((confirmed[key] || 0) < autoLimit) {
        await updateDoc(doc(db, 'bookings', b.id), { status: 'confirmed', confirmedByDoctor: true, autoApproved: true, confirmedAt: Timestamp.now() });
        confirmed[key] = (confirmed[key] || 0) + 1;
      }
    });
  }, [autoOn, autoLimit, allBookings]);

  // ── Stats ────────────────────────────────────────────────────────────────────
  const todayB    = allBookings.filter(b => isToday(b.appointmentDate));
  const pending   = allBookings.filter(b => b.status === 'pending').length;
  const confirmed = allBookings.filter(b => b.status === 'confirmed').length;
  const completed = allBookings.filter(b => b.status === 'completed').length;
  const earnings  = allBookings.filter(b => b.status === 'completed').reduce((s, b) => s + (b.consultationFee || 0), 0);
  const filtered  = allBookings.filter(b => activeTab === 'all' || b.status === activeTab);

  // ── Actions ──────────────────────────────────────────────────────────────────
  const handleAccept = async (b: Booking) => {
    try {
      await updateDoc(doc(db, 'bookings', b.id), { status: 'confirmed', confirmedByDoctor: true, confirmedAt: Timestamp.now() });
      showToast('Confirmed', `${b.patientName}'s appointment confirmed`, 'success');
    } catch (e: any) { showToast('Error', e.message, 'error'); }
  };

  const handleReject = async (b: Booking) => {
    try {
      await updateDoc(doc(db, 'bookings', b.id), { status: 'cancelled', cancelledBy: 'doctor', cancelledAt: Timestamp.now() });
      showToast('Cancelled', `Appointment for ${b.patientName} cancelled`, 'error');
    } catch (e: any) { showToast('Error', e.message, 'error'); }
  };

  const handleComplete = async (b: Booking) => {
    try {
      await updateDoc(doc(db, 'bookings', b.id), { status: 'completed', completedAt: Timestamp.now() });
      showToast('Completed', 'Appointment marked as done', 'success');
    } catch (e: any) { showToast('Error', e.message, 'error'); }
  };

  const handlePrescribe = (b: Booking) => {
    setSelected(b);
    setBookingModal(false);
    setTimeout(() => setTypeModal(true), 300);
  };

  const greeting = () => {
    const h = new Date().getHours();
    return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening';
  };

  const TABS = [
    { key: 'pending',   label: 'Pending',   count: pending,   color: T.amber  },
    { key: 'confirmed', label: 'Confirmed', count: confirmed, color: T.green  },
    { key: 'completed', label: 'Done',      count: completed, color: T.violet },
    { key: 'all',       label: 'All',       count: allBookings.length, color: T.blue },
  ] as const;

  return (
    <>
      <SafeAreaView style={[DS.root, { backgroundColor: T.bg }]} edges={['top']}>
        <StatusBar barStyle="light-content" backgroundColor={T.bg} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={false} onRefresh={() => {}} tintColor={T.blue} colors={[T.blue]} />}
        >
          {/* ── Header ── */}
          <View style={DS.header}>
            <View style={DS.headerLeft}>
              <Text style={DS.greeting}>{greeting()} 👋</Text>
              <Text style={DS.name}>Dr. {doctorData?.name || user?.displayName || 'Doctor'}</Text>
              {doctorData?.specialty && (
                <View style={DS.specTag}>
                  <View style={DS.specDot} />
                  <Text style={DS.specTxt}>{doctorData.specialty}</Text>
                </View>
              )}
            </View>
            <View style={DS.headerRight}>
              {/* Live indicator */}
              <View style={DS.liveBadge}>
                <View style={DS.liveDot} />
                <Text style={DS.liveTxt}>LIVE</Text>
              </View>
              <TouchableOpacity style={[DS.flashBtn, autoOn && DS.flashBtnOn]} onPress={() => setAutoModal(true)}>
                <Ionicons name={autoOn ? 'flash' : 'flash-outline'} size={19} color={autoOn ? T.blue : T.textMuted} />
                {autoOn && <View style={DS.flashDot} />}
              </TouchableOpacity>
            </View>
          </View>

          {/* ── Auto-approve strip ── */}
          <TouchableOpacity style={[DS.autoStrip, autoOn ? DS.autoStripOn : DS.autoStripOff]} onPress={() => setAutoModal(true)} activeOpacity={0.85}>
            <Ionicons name={autoOn ? 'flash' : 'flash-off-outline'} size={14} color={autoOn ? T.blue : T.textMuted} />
            <Text style={[DS.autoTxt, !autoOn && { color: T.textMuted }]}>
              {autoOn ? `⚡ Auto-Approve active — ${autoLimit} patients/day max` : 'Auto-Approve off — tap to configure'}
            </Text>
            <Ionicons name="settings-outline" size={14} color={autoOn ? T.blue : T.textMuted} />
          </TouchableOpacity>

          {loading ? (
            <View style={{ paddingTop: 100, alignItems: 'center' }}>
              <ActivityIndicator size="large" color={T.blue} />
              <Text style={{ color: T.textMuted, marginTop: 12, fontSize: 13 }}>Loading appointments…</Text>
            </View>
          ) : (
            <>
              {/* ── Today Banner ── */}
              {todayB.filter(b => b.status !== 'cancelled').length > 0 && (
                <View style={DS.todayBanner}>
                  <Text style={DS.todayEmoji}>☀️</Text>
                  <Text style={DS.todayTxt}>
                    <Text style={{ fontWeight: '800' }}>{todayB.filter(b => b.status !== 'cancelled').length}</Text> appointment{todayB.filter(b => b.status !== 'cancelled').length !== 1 ? 's' : ''} scheduled today
                  </Text>
                </View>
              )}

              {/* ── Stats ── */}
              <View style={DS.statsRow}>
                {[
                  { label: "Today's Queue", value: todayB.filter(b => b.status !== 'cancelled').length, icon: 'people', color: T.blue, glow: T.blueGlow },
                  { label: 'Pending',       value: pending,   icon: 'time',            color: T.amber,  glow: T.amberGlow },
                  { label: 'Confirmed',     value: confirmed, icon: 'checkmark-circle', color: T.green,  glow: T.greenGlow },
                  { label: 'Earnings',      value: `₹${earnings}`, icon: 'wallet',     color: T.cyan,   glow: T.cyanGlow },
                ].map(s => (
                  <View key={s.label} style={[DS.statCard, { borderColor: s.color + '30' }]}>
                    <View style={[DS.statIcon, { backgroundColor: s.glow }]}>
                      <Ionicons name={s.icon as any} size={16} color={s.color} />
                    </View>
                    <Text style={[DS.statVal, { color: s.color }]}>{s.value}</Text>
                    <Text style={DS.statLabel}>{s.label}</Text>
                  </View>
                ))}
              </View>

              {/* ── Tabs ── */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
                {TABS.map(t => (
                  <TouchableOpacity key={t.key} style={[DS.tab, activeTab === t.key && { backgroundColor: t.color + '20', borderColor: t.color + '60' }]} onPress={() => setActiveTab(t.key)} activeOpacity={0.8}>
                    <Text style={[DS.tabTxt, activeTab === t.key && { color: t.color }]}>{t.label}</Text>
                    {t.count > 0 && (
                      <View style={[DS.tabBadge, activeTab === t.key && { backgroundColor: t.color + '30' }]}>
                        <Text style={[DS.tabBadgeTxt, activeTab === t.key && { color: t.color }]}>{t.count}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* ── Booking Cards ── */}
              <View style={{ paddingHorizontal: 20 }}>
                {filtered.length === 0 ? (
                  <View style={DS.emptyState}>
                    <View style={DS.emptyIcon}>
                      <Ionicons name="calendar-outline" size={32} color={T.textMuted} />
                    </View>
                    <Text style={DS.emptyTitle}>All clear</Text>
                    <Text style={DS.emptySub}>No {activeTab !== 'all' ? activeTab : ''} appointments right now</Text>
                  </View>
                ) : filtered.map(b => <BookingCard key={b.id} booking={b} onPress={() => { setSelected(b); setBookingModal(true); }} onAccept={handleAccept} onReject={handleReject} onComplete={handleComplete} onPrescribe={handlePrescribe} />)}
              </View>
            </>
          )}

          {/* ── My Pharmacy Card ── */}
          <View style={{ paddingHorizontal: 20, marginTop: 6, marginBottom: 8 }}>
            {shopData ? (
              <TouchableOpacity
                style={DS.pharmacyCard}
                onPress={() => router.push('/(doctor)/shop-dashboard')}
                activeOpacity={0.85}
              >
                <View style={[DS.pharmacyIcon, { backgroundColor: T.blueGlow }]}>
                  <Ionicons name="storefront" size={22} color={T.blue} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={DS.pharmacyName}>{shopData.shopName}</Text>
                  <Text style={DS.pharmacySub}>{shopData.shopId} · Tap to manage</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={T.textMuted} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[DS.pharmacyCard, { borderStyle: 'dashed', borderColor: T.blue + '50' }]}
                onPress={() => router.push('/(doctor)/shop-register')}
                activeOpacity={0.85}
              >
                <View style={[DS.pharmacyIcon, { backgroundColor: T.blueGlow }]}>
                  <Ionicons name="add-circle-outline" size={22} color={T.blue} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={DS.pharmacyName}>Register Your Pharmacy</Text>
                  <Text style={DS.pharmacySub}>Sell medicines directly to your patients</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={T.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <View style={{ height: 48 }} />
        </ScrollView>

        {/* ── Modals ── */}
        <AutoApproveModal visible={autoModal} onClose={() => setAutoModal(false)} enabled={autoOn} limit={autoLimit}
          onSave={(e: boolean, l: number) => {
            setAutoOn(e); setAutoLimit(l);
            showToast(e ? '⚡ Auto-Approve ON' : 'Auto-Approve OFF', e ? `Up to ${l} patients/day auto-confirmed` : 'Manual review mode active', 'success');
          }} />

        <BookingModal booking={selected} visible={bookingModal} onClose={() => setBookingModal(false)}
          onAccept={handleAccept} onReject={handleReject} onComplete={handleComplete} onPrescribe={handlePrescribe} />

        <PrescriptionTypeModal booking={selected} visible={typeModal} onClose={() => setTypeModal(false)}
          onDigital={() => { setTypeModal(false); setTimeout(() => setDigitalModal(true), 300); }}
          onHandwritten={() => { setTypeModal(false); setTimeout(() => setScanModal(true), 300); }} />

        <DigitalPrescriptionModal booking={selected} visible={digitalModal} onClose={() => setDigitalModal(false)}
          doctorData={doctorData} onSaved={() => showToast('Saved', 'Prescription saved to patient records', 'success')} />

        <HandwrittenModal booking={selected} visible={scanModal} onClose={() => setScanModal(false)}
          doctorData={doctorData} onSaved={() => showToast('Saved', 'Prescription saved to patient records', 'success')} />
      </SafeAreaView>
      <Toast {...toast} onClose={hideToast} />
    </>
  );
}

// ─── Booking Card Component ────────────────────────────────────────────────────
function BookingCard({ booking, onPress, onAccept, onReject, onComplete, onPrescribe }: any) {
  const st = getStatus(booking.status);
  const today = isToday(booking.appointmentDate);

  return (
    <TouchableOpacity style={[BC.card, today && BC.cardToday]} onPress={onPress} activeOpacity={0.82}>
      {today && <View style={BC.todayStripe} />}
      <View style={[BC.accent, { backgroundColor: st.color }]} />

      <View style={BC.inner}>
        <View style={BC.top}>
          <View style={[BC.avatar, { backgroundColor: st.glow, borderColor: st.color + '60' }]}>
            <Text style={[BC.avatarTxt, { color: st.color }]}>{(booking.patientName || 'P')[0].toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={BC.name}>{booking.patientName}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
              <Text style={BC.meta}>{fmtDate(booking.appointmentDate)}</Text>
              <View style={BC.dot} />
              <Text style={BC.meta}>#{booking.queueNumber}</Text>
              <View style={BC.dot} />
              <Text style={BC.meta}>{booking.patientAge}y</Text>
            </View>
          </View>
          <View style={[BC.statusPill, { backgroundColor: st.glow, borderColor: st.color + '50' }]}>
            <View style={[BC.statusDot, { backgroundColor: st.color }]} />
            <Text style={[BC.statusTxt, { color: st.color }]}>{st.label}</Text>
          </View>
        </View>

        <View style={BC.symptoms}>
          <Ionicons name="pulse-outline" size={12} color={T.textMuted} />
          <Text style={BC.symptomsTxt} numberOfLines={1}>{booking.symptoms}</Text>
        </View>

        {booking.status === 'pending' && (
          <View style={BC.actions}>
            <TouchableOpacity style={BC.rejectBtn} onPress={e => { e.stopPropagation(); onReject(booking); }}>
              <Ionicons name="close" size={14} color={T.red} />
              <Text style={[BC.actTxt, { color: T.red }]}>Reject</Text>
            </TouchableOpacity>
            <TouchableOpacity style={BC.confirmBtn} onPress={e => { e.stopPropagation(); onAccept(booking); }}>
              <Ionicons name="checkmark" size={14} color="#fff" />
              <Text style={[BC.actTxt, { color: '#fff' }]}>Confirm</Text>
            </TouchableOpacity>
          </View>
        )}
        {booking.status === 'confirmed' && (
          <View style={BC.actions}>
            <TouchableOpacity style={BC.prescribeBtn} onPress={e => { e.stopPropagation(); onPrescribe(booking); }}>
              <Ionicons name="document-text-outline" size={14} color={T.blue} />
              <Text style={[BC.actTxt, { color: T.blue }]}>Prescribe</Text>
            </TouchableOpacity>
            <TouchableOpacity style={BC.doneBtn} onPress={e => { e.stopPropagation(); onComplete(booking); }}>
              <Ionicons name="checkmark-done" size={14} color="#fff" />
              <Text style={[BC.actTxt, { color: '#fff' }]}>Mark Done</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// ─── ALL STYLESHEETS ──────────────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════════════

// Sheet base
const SH_S = StyleSheet.create({
  sheet:   { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: T.surface, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 44, shadowColor: '#000', shadowOffset: { width: 0, height: -10 }, shadowOpacity: 0.6, shadowRadius: 30, elevation: 30 },
  pill:    { width: 36, height: 4, borderRadius: 2, backgroundColor: T.border, alignSelf: 'center', marginBottom: 22 },
  title:   { fontSize: 20, fontWeight: '900', color: T.text, marginBottom: 4, letterSpacing: -0.3 },
  sub:     { fontSize: 13, color: T.textSub, marginBottom: 24, lineHeight: 20 },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: T.blue, borderRadius: 16, height: 54, marginTop: 8 },
  saveTxt: { color: '#fff', fontSize: 16, fontWeight: '800', letterSpacing: 0.2 },
});

// Auto-approve
const AA = StyleSheet.create({
  row:         { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: T.card, borderRadius: 16, padding: 16, marginBottom: 22, borderWidth: 1, borderColor: T.border },
  rowOn:       { borderColor: T.blue + '50' },
  iconBox:     { width: 44, height: 44, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
  toggleTitle: { fontSize: 15, fontWeight: '800', color: T.text },
  toggleSub:   { fontSize: 12, color: T.textSub, marginTop: 2 },
  sw:          { width: 48, height: 28, borderRadius: 14, backgroundColor: T.border, padding: 3, justifyContent: 'center' },
  swOn:        { backgroundColor: T.blue },
  thumb:       { width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.05)' },
  thumbOn:     { alignSelf: 'flex-end' },
  limitTitle:  { fontSize: 13, fontWeight: '800', color: T.text, marginBottom: 12, letterSpacing: 0.4, textTransform: 'uppercase' },
  presets:     { flexDirection: 'row', gap: 8, marginBottom: 14 },
  chip:        { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: T.card, alignItems: 'center', borderWidth: 1.5, borderColor: T.border },
  chipOn:      { backgroundColor: T.blueGlow, borderColor: T.blue },
  chipTxt:     { fontSize: 13, fontWeight: '700', color: T.textSub },
  chipTxtOn:   { color: T.blue },
  inputRow:    { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: T.card, borderRadius: 14, paddingHorizontal: 16, height: 52, borderWidth: 1, borderColor: T.border, marginBottom: 22 },
  input:       { flex: 1, fontSize: 17, fontWeight: '800', color: T.text },
  suffix:      { fontSize: 13, color: T.textSub },
});

// Booking Detail
const BD = StyleSheet.create({
  banner:     { flexDirection: 'row', alignItems: 'center', borderRadius: 14, padding: 14, marginBottom: 20, borderWidth: 1, gap: 8 },
  dot:        { width: 8, height: 8, borderRadius: 4 },
  bannerTxt:  { flex: 1, fontSize: 14, fontWeight: '700' },
  queueBadge: { backgroundColor: T.blueGlow, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: T.blue + '40' },
  queueTxt:   { fontSize: 11, color: T.blue, fontWeight: '800' },
  patientRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 20 },
  avatar:     { width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', borderWidth: 2 },
  avatarTxt:  { fontSize: 22, fontWeight: '900' },
  name:       { fontSize: 19, fontWeight: '900', color: T.text, letterSpacing: -0.3 },
  meta:       { fontSize: 13, color: T.textSub, marginTop: 3 },
  grid:       { flexDirection: 'row', gap: 10, marginBottom: 20 },
  gridCell:   { flex: 1, backgroundColor: T.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: T.border, gap: 5 },
  gridLabel:  { fontSize: 11, color: T.textMuted, fontWeight: '600', marginTop: 2 },
  gridVal:    { fontSize: 14, fontWeight: '800', color: T.text },
  footer:     { paddingTop: 16, borderTopWidth: 1, borderTopColor: T.border },
  btnRow:     { flexDirection: 'row', gap: 12 },
  btnTxt:     { fontSize: 15, fontWeight: '800' },
  rejectBtn:  { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 54, borderRadius: 16, backgroundColor: T.redGlow, gap: 7, borderWidth: 1, borderColor: T.red + '40' },
  acceptBtn:  { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 54, borderRadius: 16, backgroundColor: T.green, gap: 7 },
  prescribeBtn:{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 54, borderRadius: 16, backgroundColor: T.blueGlow, gap: 7, borderWidth: 1, borderColor: T.blue + '50' },
  doneBtn:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 54, borderRadius: 16, backgroundColor: T.violet, gap: 7 },
});

// Prescription type picker
const PT = StyleSheet.create({
  card:  { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: T.card, borderRadius: 18, padding: 18, marginBottom: 12, borderWidth: 1 },
  ico:   { width: 54, height: 54, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 16, fontWeight: '800', color: T.text },
  sub:   { fontSize: 12, color: T.textSub, marginTop: 3, lineHeight: 18 },
});

// Modal header
const MH = StyleSheet.create({
  header:  { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: T.border, gap: 12, backgroundColor: T.surface },
  backBtn: { width: 38, height: 38, justifyContent: 'center' },
  title:   { fontSize: 17, fontWeight: '900', color: T.text, letterSpacing: -0.2 },
  sub:     { fontSize: 12, color: T.textSub, marginTop: 2 },
  badge:   { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: T.blueGlow, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: T.blue + '40' },
  badgeTxt:{ fontSize: 11, fontWeight: '700' },
});

// Digital prescription form
const DP = StyleSheet.create({
  secLabel: { fontSize: 13, fontWeight: '800', color: T.text, letterSpacing: 0.3 },
  input:    { backgroundColor: T.card, borderRadius: 13, paddingHorizontal: 14, height: 48, fontSize: 14, color: T.text, borderWidth: 1, borderColor: T.border },
  medCard:  { backgroundColor: T.card, borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: T.border },
  medHead:  { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  medNum:   { width: 24, height: 24, borderRadius: 12, backgroundColor: T.blue, justifyContent: 'center', alignItems: 'center' },
  medNumTxt:{ fontSize: 11, fontWeight: '900', color: '#fff' },
  medHeadTxt:{ flex: 1, fontSize: 13, fontWeight: '700', color: T.textSub },
  miniLabel:{ fontSize: 11, fontWeight: '700', color: T.textMuted, letterSpacing: 0.5, textTransform: 'uppercase' },
  addMedBtn:{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: T.blueGlow, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: T.blue + '40' },
  addMedTxt:{ fontSize: 12, color: T.blue, fontWeight: '700' },
  saveBtn:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: T.blue, borderRadius: 18, height: 58 },
  saveTxt:  { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 0.2 },
});

// Handwritten scan
const HW = StyleSheet.create({
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  frame:       { width: 220, height: 290, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginBottom: 36, borderWidth: 1.5, borderColor: T.blue + '50', backgroundColor: T.blueGlow, position: 'relative' },
  corner:      { position: 'absolute', width: 28, height: 28, borderColor: T.blue, borderWidth: 2.5, top: -1, left: -1, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 6 } as any,
  tr:          { left: undefined, right: -1, borderLeftWidth: 0, borderBottomWidth: 0, borderRightWidth: 2.5, borderTopWidth: 2.5, borderTopRightRadius: 6 } as any,
  bl:          { top: undefined, bottom: -1, left: -1, borderTopWidth: 0, borderRightWidth: 0, borderBottomWidth: 2.5, borderLeftWidth: 2.5, borderBottomLeftRadius: 6 } as any,
  br:          { top: undefined, bottom: -1, left: undefined, right: -1, borderTopWidth: 0, borderLeftWidth: 0, borderBottomWidth: 2.5, borderRightWidth: 2.5, borderBottomRightRadius: 6 } as any,
  captureTitle:{ fontSize: 22, fontWeight: '900', color: T.text, textAlign: 'center', letterSpacing: -0.5, marginBottom: 10 },
  captureSub:  { fontSize: 13, color: T.textSub, textAlign: 'center', lineHeight: 21, marginBottom: 36 },
  camBtn:      { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: T.blue, borderRadius: 18, paddingVertical: 16, paddingHorizontal: 40, marginBottom: 14 },
  camTxt:      { fontSize: 16, fontWeight: '800', color: '#fff', letterSpacing: 0.2 },
  galleryBtn:  { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  galleryTxt:  { fontSize: 14, color: T.blue, fontWeight: '600' },
  orb:         { width: 100, height: 100, borderRadius: 50, backgroundColor: T.blueGlow, justifyContent: 'center', alignItems: 'center', marginBottom: 32, borderWidth: 1, borderColor: T.blue + '50' },
  progressTrack:{ width: '65%', height: 3, backgroundColor: T.border, borderRadius: 2, marginTop: 28, overflow: 'hidden' },
  progressBar: { width: '60%', height: '100%', backgroundColor: T.blue, borderRadius: 2 },
});

// Review panel
const RV = StyleSheet.create({
  card:      { backgroundColor: T.card, borderRadius: 22, padding: 20, borderWidth: 1, borderColor: T.border, marginBottom: 16 },
  cardHead:  { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  iconWrap:  { width: 46, height: 46, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '800', color: T.text },
  cardSub:   { fontSize: 12, color: T.textSub, marginTop: 2 },
  imgWrap:   { width: '100%', height: 220, backgroundColor: T.surface, borderRadius: 16, overflow: 'hidden', marginBottom: 16, position: 'relative' },
  img:       { width: '100%', height: '100%' },
  pdfChip:   { position: 'absolute', bottom: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.75)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7 },
  pdfChipTxt:{ fontSize: 10, color: '#fff', fontWeight: '700' },
  infoRow:   { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoTxt:   { fontSize: 12, color: T.textSub, flex: 1 },
  saveBtn:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: T.blue, borderRadius: 18, height: 58 },
  saveTxt:   { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 0.2 },
});

// Dashboard
const DS = StyleSheet.create({
  root:         { flex: 1, backgroundColor: T.bg },
  header:       { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 22, paddingTop: 14, paddingBottom: 18 },
  headerLeft:   { flex: 1 },
  headerRight:  { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 4 },
  greeting:     { fontSize: 13, color: T.textMuted, fontWeight: '500', letterSpacing: 0.2 },
  name:         { fontSize: 28, fontWeight: '900', color: T.text, marginTop: 2, letterSpacing: -0.8 },
  specTag:      { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 7, backgroundColor: T.blueGlow, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start', borderWidth: 1, borderColor: T.blue + '35' },
  specDot:      { width: 6, height: 6, borderRadius: 3, backgroundColor: T.blue },
  specTxt:      { fontSize: 11, color: T.blue, fontWeight: '700', letterSpacing: 0.3 },
  liveBadge:    { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: T.greenGlow, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: T.green + '40' },
  liveDot:      { width: 6, height: 6, borderRadius: 3, backgroundColor: T.green },
  liveTxt:      { fontSize: 10, color: T.green, fontWeight: '900', letterSpacing: 1 },
  flashBtn:     { width: 42, height: 42, borderRadius: 21, backgroundColor: T.card, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: T.border },
  flashBtnOn:   { borderColor: T.blue + '70', backgroundColor: T.blueGlow },
  flashDot:     { position: 'absolute', top: 7, right: 7, width: 7, height: 7, borderRadius: 4, backgroundColor: T.blue, borderWidth: 1.5, borderColor: T.bg },
  autoStrip:    { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 22, marginBottom: 18, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11, borderWidth: 1 },
  autoStripOn:  { backgroundColor: T.blueGlow, borderColor: T.blue + '50' },
  autoStripOff: { backgroundColor: T.card, borderColor: T.border },
  autoTxt:      { flex: 1, fontSize: 12, fontWeight: '600', color: T.blue },
  todayBanner:  { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 22, marginBottom: 18, backgroundColor: T.amberGlow, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11, borderWidth: 1, borderColor: T.amber + '40' },
  todayEmoji:   { fontSize: 16 },
  todayTxt:     { fontSize: 13, color: T.amber, flex: 1, lineHeight: 19 },
  statsRow:     { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 22, gap: 10, marginBottom: 20 },
  statCard:     { width: (SW - 54) / 2, backgroundColor: T.card, borderRadius: 18, padding: 16, borderWidth: 1, gap: 5 },
  statIcon:     { width: 34, height: 34, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
  statVal:      { fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },
  statLabel:    { fontSize: 11, color: T.textMuted, fontWeight: '600' },
  tab:          { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 24, backgroundColor: T.card, borderWidth: 1, borderColor: T.border },
  tabTxt:       { fontSize: 13, fontWeight: '700', color: T.textSub },
  tabBadge:     { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: T.border, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 5 },
  tabBadgeTxt:  { fontSize: 10, fontWeight: '900', color: T.textSub },
  emptyState:   { backgroundColor: T.card, borderRadius: 22, padding: 52, alignItems: 'center', borderWidth: 1, borderColor: T.border },
  emptyIcon:    { width: 64, height: 64, borderRadius: 20, backgroundColor: T.surface, justifyContent: 'center', alignItems: 'center', marginBottom: 16, borderWidth: 1, borderColor: T.border },
  emptyTitle:   { fontSize: 18, fontWeight: '900', color: T.text, marginBottom: 6, letterSpacing: -0.3 },
  emptySub:     { fontSize: 13, color: T.textMuted, textAlign: 'center' },
  pharmacyCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: T.border },
  pharmacyIcon: { width: 46, height: 46, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  pharmacyName: { fontSize: 14, fontWeight: '800', color: T.text },
  pharmacySub:  { fontSize: 11, color: T.textMuted, marginTop: 3 },
});

// Booking Card
const BC = StyleSheet.create({
  card:        { flexDirection: 'row', backgroundColor: T.card, borderRadius: 20, marginBottom: 12, borderWidth: 1, borderColor: T.border, overflow: 'hidden' },
  cardToday:   { borderColor: T.amber + '50' },
  todayStripe: { position: 'absolute', top: 0, left: 0, right: 0, height: 2, backgroundColor: T.amber + '80', zIndex: 1 },
  accent:      { width: 3.5 },
  inner:       { flex: 1, padding: 14 },
  top:         { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  avatar:      { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', borderWidth: 1.5 },
  avatarTxt:   { fontSize: 17, fontWeight: '900' },
  name:        { fontSize: 15, fontWeight: '800', color: T.text, letterSpacing: -0.2 },
  meta:        { fontSize: 11, color: T.textMuted },
  dot:         { width: 3, height: 3, borderRadius: 1.5, backgroundColor: T.textDim },
  statusPill:  { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10, borderWidth: 1 },
  statusDot:   { width: 5, height: 5, borderRadius: 2.5 },
  statusTxt:   { fontSize: 11, fontWeight: '800' },
  symptoms:    { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: T.border, marginBottom: 10 },
  symptomsTxt: { flex: 1, fontSize: 12, color: T.textSub, lineHeight: 17 },
  actions:     { flexDirection: 'row', gap: 10 },
  rejectBtn:   { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 36, borderRadius: 11, backgroundColor: T.redGlow, gap: 5, borderWidth: 1, borderColor: T.red + '40' },
  confirmBtn:  { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 36, borderRadius: 11, backgroundColor: T.green, gap: 5 },
  prescribeBtn:{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 36, borderRadius: 11, backgroundColor: T.blueGlow, gap: 5, borderWidth: 1, borderColor: T.blue + '40' },
  doneBtn:     { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 36, borderRadius: 11, backgroundColor: T.violet, gap: 5 },
  actTxt:      { fontSize: 12, fontWeight: '800' },
});