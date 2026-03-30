import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Modal, TextInput, Alert,
  Dimensions, KeyboardAvoidingView, Platform, Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import {
  collection, query, where, doc, getDoc, getDocs,
  addDoc, Timestamp, onSnapshot, orderBy,
} from 'firebase/firestore';
import { db } from '../firebase';

const { width: SW, height: SH } = Dimensions.get('window');

// ─── Design Tokens (match home.tsx) ──────────────────────────────────────────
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
  goldFaint:    'rgba(252, 211, 77, 0.12)',
  green:        '#10B981',
  greenFaint:   'rgba(16, 185, 129, 0.12)',
  blue:         '#60A5FA',
  blueFaint:    'rgba(96, 165, 250, 0.12)',
  purple:       '#A78BFA',
  purpleFaint:  'rgba(167, 139, 250, 0.12)',
  teal:         '#06B6D4',
  tealFaint:    'rgba(6, 182, 212, 0.12)',
  error:        '#F87171',
  orange:       '#F97316',
  orangeFaint:  'rgba(249, 115, 22, 0.12)',
};

const FILTERS = [
  { key: 'all',              label: 'All',      icon: 'grid-outline',      color: T.accent },
  { key: 'Blood Test',       label: 'Blood',    icon: 'water-outline',     color: '#EF4444' },
  { key: 'Cardio Test',      label: 'Cardio',   icon: 'heart-outline',     color: '#F97316' },
  { key: 'Sugar Test',       label: 'Sugar',    icon: 'nutrition-outline', color: '#F59E0B' },
  { key: 'Thyroid Test',     label: 'Thyroid',  icon: 'body-outline',      color: '#A78BFA' },
  { key: 'Liver Function',   label: 'Liver',    icon: 'fitness-outline',   color: '#10B981' },
  { key: 'Kidney Function',  label: 'Kidney',   icon: 'pulse-outline',     color: '#3B82F6' },
  { key: 'Urine Test',       label: 'Urine',    icon: 'flask-outline',     color: '#06B6D4' },
];

const STATUS_FLOW = [
  { key: 'booked',              label: 'Booked',                icon: 'time-outline',              color: '#F59E0B' },
  { key: 'confirmed',           label: 'Confirmed by Lab',      icon: 'checkmark-circle-outline',  color: '#3B82F6' },
  { key: 'compounder_assigned', label: 'Compounder Assigned',   icon: 'person-outline',            color: '#A78BFA' },
  { key: 'on_the_way',          label: 'On The Way',            icon: 'navigate-outline',          color: '#F97316' },
  { key: 'sample_collected',    label: 'Sample Collected',      icon: 'flask-outline',             color: '#10B981' },
  { key: 'report_ready',        label: 'Report Ready',          icon: 'document-text-outline',     color: '#06B6D4' },
];

const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const getNext14Days = (): Date[] => {
  const arr: Date[] = [];
  for (let i = 1; i <= 14; i++) { const d = new Date(); d.setDate(d.getDate() + i); arr.push(d); }
  return arr;
};

const TIMES = [
  '07:00 - 08:00 AM', '08:00 - 09:00 AM', '09:00 - 10:00 AM',
  '10:00 - 11:00 AM', '11:00 - 12:00 PM',
  '02:00 - 03:00 PM', '03:00 - 04:00 PM', '04:00 - 05:00 PM',
];

interface LabService {
  labId: string; labName: string; labAddress: string; labPhone: string;
  testName: string; price: number; category: string;
}

interface UserTest {
  id: string; testName: string; category: string; price: number;
  labName: string; labId: string; status: string; scheduledDate: string;
  scheduledTime: string; compounderName?: string; compounderPhone?: string;
  createdAt: any;
}

export default function LabTests() {
  const { user } = useAuth();
  const router = useRouter();

  const [userData, setUserData] = useState<any>(null);
  const [activeFilter, setActiveFilter] = useState('all');
  const [allServices, setAllServices] = useState<LabService[]>([]);
  const [loading, setLoading] = useState(true);
  const [myTests, setMyTests] = useState<UserTest[]>([]);

  const [selectedService, setSelectedService] = useState<LabService | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [showTracker, setShowTracker] = useState<UserTest | null>(null);
  const [form, setForm] = useState({ date: null as Date | null, time: '', address: '', name: '', phone: '', notes: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user?.uid) return;

    getDoc(doc(db, 'users', user.uid)).then((snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setUserData(d);
        setForm(f => ({ ...f, name: d.name || '', phone: d.phone || '' }));
      }
    });

    getDocs(collection(db, 'labs')).then((snap) => {
      const svcs: LabService[] = [];
      snap.docs.forEach(d => {
        const lab = { id: d.id, ...d.data() } as any;
        (lab.services || []).forEach((svc: any) => {
          svcs.push({
            labId: lab.id, labName: lab.name, labAddress: lab.address, labPhone: lab.phone,
            testName: svc.name, price: svc.price, category: svc.category,
          });
        });
      });
      setAllServices(svcs);
      setLoading(false);
    });

    const unsub = onSnapshot(
      query(collection(db, 'tests'), where('userId', '==', user.uid), orderBy('createdAt', 'desc')),
      (snap) => { setMyTests(snap.docs.map(d => ({ id: d.id, ...d.data() } as UserTest))); }
    );
    return () => unsub();
  }, [user?.uid]);

  const filtered = activeFilter === 'all' ? allServices : allServices.filter(s => s.category === activeFilter);

  const handleBook = async () => {
    if (!selectedService || !user?.uid || !form.date || !form.time || !form.address) {
      Alert.alert('Missing Info', 'Please fill all required fields'); return;
    }
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'tests'), {
        userId: user.uid,
        userName: form.name || userData?.name || '',
        userPhone: form.phone || userData?.phone || '',
        userEmail: userData?.email || '',
        labId: selectedService.labId, labName: selectedService.labName,
        testName: selectedService.testName, category: selectedService.category, price: selectedService.price,
        patientName: form.name, patientPhone: form.phone, patientAddress: form.address,
        scheduledDate: form.date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
        scheduledTime: form.time, notes: form.notes,
        status: 'booked', paymentMethod: 'cash_to_compounder', paymentStatus: 'pending',
        createdAt: Timestamp.now(),
      });
      setSubmitting(false);
      setShowSchedule(false);
      setSelectedService(null);
      setForm(f => ({ ...f, date: null, time: '', address: '', notes: '' }));
      Alert.alert('Booked!', `${selectedService.testName}\n${selectedService.labName}\nPayment: Cash to Compounder · ₹${selectedService.price}\n\nTrack status in "My Tests" above.`);
    } catch (e: any) { setSubmitting(false); Alert.alert('Error', e.message); }
  };

  const dates = getNext14Days();
  const getFilterConfig = (cat: string) => FILTERS.find(f => f.key === cat) || FILTERS[0];

  if (loading) {
    return (
      <View style={[s.root, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={T.accent} />
        <Text style={{ color: T.inkFaint, marginTop: 12, fontSize: 13 }}>Finding labs near you...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={s.root}>
      {/* ─── Header ─── */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={T.ink} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Lab Tests</Text>
        <View style={s.headerBadge}>
          <Ionicons name="flask" size={18} color={T.accent} />
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        {/* ─── My Tests ─── */}
        {myTests.length > 0 && (
          <View style={{ marginBottom: 24 }}>
            <View style={{ paddingHorizontal: 24, marginBottom: 12 }}>
              <Text style={s.sectionHead}>MY TESTS</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 24, gap: 10 }}>
              {myTests.map((test) => {
                const stIdx = STATUS_FLOW.findIndex(sf => sf.key === test.status);
                const st = STATUS_FLOW[stIdx] || STATUS_FLOW[0];
                const progress = Math.round(((stIdx + 1) / STATUS_FLOW.length) * 100);
                return (
                  <TouchableOpacity key={test.id} style={s.myTestCard} onPress={() => setShowTracker(test)} activeOpacity={0.8}>
                    {/* Progress Bar */}
                    <View style={s.progressBg}>
                      <View style={[s.progressFill, { width: `${progress}%`, backgroundColor: st.color }]} />
                    </View>
                    <View style={[s.myTestBadge, { backgroundColor: st.color + '18' }]}>
                      <Ionicons name={st.icon as any} size={11} color={st.color} />
                      <Text style={{ fontSize: 10, fontWeight: '700', color: st.color }}>{st.label}</Text>
                    </View>
                    <Text style={s.myTestName} numberOfLines={1}>{test.testName}</Text>
                    <Text style={s.myTestLab} numberOfLines={1}>{test.labName}</Text>
                    <View style={s.myTestBottom}>
                      <Text style={s.myTestDate}>{test.scheduledDate}</Text>
                      <Text style={s.myTestPrice}>₹{test.price}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* ─── Category Filters ─── */}
        <View style={{ paddingHorizontal: 24, marginBottom: 20 }}>
          <Text style={s.sectionHead}>BROWSE TESTS</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {FILTERS.map((f) => {
                const active = activeFilter === f.key;
                return (
                  <TouchableOpacity key={f.key}
                    style={[s.filterChip, active && { backgroundColor: f.color, borderColor: f.color }]}
                    onPress={() => setActiveFilter(f.key)}
                  >
                    <View style={[s.filterDot, { backgroundColor: active ? 'rgba(255,255,255,0.3)' : f.color + '20' }]}>
                      <Ionicons name={f.icon as any} size={14} color={active ? '#fff' : f.color} />
                    </View>
                    <Text style={[s.filterLabel, active && { color: '#fff' }]}>{f.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* ─── Results ─── */}
        <View style={{ paddingHorizontal: 24 }}>
          {filtered.length === 0 ? (
            <View style={s.emptyState}>
              <View style={s.emptyIcon}><Ionicons name="flask-outline" size={32} color={T.border} /></View>
              <Text style={s.emptyTitle}>No tests found</Text>
              <Text style={s.emptySub}>{activeFilter === 'all' ? 'Labs haven\'t registered tests yet' : `No labs offer ${activeFilter}`}</Text>
            </View>
          ) : (
            filtered.map((svc, i) => {
              const fc = getFilterConfig(svc.category);
              return (
                <TouchableOpacity key={`${svc.labId}-${i}`} style={s.serviceCard} onPress={() => { setSelectedService(svc); setShowDetail(true); }} activeOpacity={0.75}>
                  <View style={s.svcRow}>
                    <View style={[s.svcIcon, { backgroundColor: fc.color + '15' }]}>
                      <Ionicons name={fc.icon as any} size={20} color={fc.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.svcName}>{svc.testName}</Text>
                      <Text style={s.svcCat}>{svc.category}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={s.svcPrice}>₹{svc.price}</Text>
                      <Text style={{ fontSize: 10, color: T.inkFaint, marginTop: 2 }}>Cash</Text>
                    </View>
                  </View>
                  <View style={s.svcLabRow}>
                    <Ionicons name="business-outline" size={12} color={T.inkFaint} />
                    <Text style={s.svcLabName}>{svc.labName}</Text>
                    <View style={{ width: 1, height: 10, backgroundColor: T.border, marginHorizontal: 6 }} />
                    <Ionicons name="location-outline" size={12} color={T.inkFaint} />
                    <Text style={s.svcLabAddr} numberOfLines={1}>{svc.labAddress}</Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* ─── Lab Detail Modal ─── */}
      <Modal visible={showDetail} animationType="slide" transparent onRequestClose={() => setShowDetail(false)}>
        <Pressable style={mo.overlay} onPress={() => setShowDetail(false)} />
        <View style={mo.sheet}>
          <View style={mo.pill} />
          {selectedService && (() => {
            const fc = getFilterConfig(selectedService.category);
            return (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={{ alignItems: 'center', marginBottom: 20 }}>
                  <View style={[mo.bigIcon, { backgroundColor: fc.color + '15' }]}>
                    <Ionicons name={fc.icon as any} size={30} color={fc.color} />
                  </View>
                  <Text style={mo.detailName}>{selectedService.testName}</Text>
                  <View style={[mo.catBadge, { backgroundColor: fc.color + '15' }]}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: fc.color }}>{selectedService.category}</Text>
                  </View>
                </View>

                <View style={mo.infoCard}>
                  {[
                    { icon: 'business-outline', label: 'Lab', value: selectedService.labName, color: T.blue },
                    { icon: 'location-outline', label: 'Address', value: selectedService.labAddress, color: T.error },
                    { icon: 'call-outline', label: 'Phone', value: selectedService.labPhone || 'Not available', color: T.green },
                  ].map((row, i) => (
                    <View key={i} style={[mo.infoRow, i === 2 && { borderBottomWidth: 0 }]}>
                      <View style={[mo.infoIcon, { backgroundColor: row.color + '15' }]}>
                        <Ionicons name={row.icon as any} size={16} color={row.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={mo.infoLabel}>{row.label}</Text>
                        <Text style={mo.infoValue}>{row.value}</Text>
                      </View>
                    </View>
                  ))}
                </View>

                <View style={mo.priceCard}>
                  <View>
                    <Text style={mo.priceLabel}>Test Price</Text>
                    <Text style={mo.priceNote}>Payment: Cash to Compounder</Text>
                  </View>
                  <Text style={mo.priceAmount}>₹{selectedService.price}</Text>
                </View>

                <TouchableOpacity style={mo.mainBtn} onPress={() => { setShowDetail(false); setShowSchedule(true); }} activeOpacity={0.85}>
                  <Ionicons name="calendar-outline" size={18} color="#fff" />
                  <Text style={mo.mainBtnText}>Schedule Home Test</Text>
                  <Ionicons name="arrow-forward" size={16} color="rgba(255,255,255,0.6)" />
                </TouchableOpacity>
                <View style={{ height: 20 }} />
              </ScrollView>
            );
          })()}
        </View>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* ─── Schedule Modal ─── */}
      <Modal visible={showSchedule} animationType="slide" transparent onRequestClose={() => setShowSchedule(false)}>
        <Pressable style={mo.overlay} onPress={() => setShowSchedule(false)} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
          <View style={[mo.sheet, { maxHeight: SH * 0.92 }]}>
            <View style={mo.pill} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 }}>
              <TouchableOpacity onPress={() => { setShowSchedule(false); setShowDetail(true); }}>
                <Ionicons name="arrow-back" size={20} color={T.ink} />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={mo.schedTitle}>Schedule Test</Text>
                <Text style={mo.schedSub}>{selectedService?.testName} · {selectedService?.labName}</Text>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* Date */}
              <Text style={mo.fieldLabel}>SELECT DATE</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {dates.map((d, i) => {
                    const sel = form.date?.toDateString() === d.toDateString();
                    return (
                      <TouchableOpacity key={i} style={[mo.dateChip, sel && mo.dateChipSel]}
                        onPress={() => setForm(f => ({ ...f, date: d }))}>
                        <Text style={[mo.dateDay, sel && { color: 'rgba(255,255,255,0.7)' }]}>{DAYS_SHORT[d.getDay()]}</Text>
                        <Text style={[mo.dateNum, sel && { color: '#fff' }]}>{d.getDate()}</Text>
                        <Text style={[mo.dateMon, sel && { color: 'rgba(255,255,255,0.6)' }]}>{d.toLocaleString('default', { month: 'short' })}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              {/* Time */}
              <Text style={mo.fieldLabel}>SELECT TIME</Text>
              <View style={mo.timeGrid}>
                {TIMES.map((t) => {
                  const sel = form.time === t;
                  return (
                    <TouchableOpacity key={t} style={[mo.timeChip, sel && mo.timeChipSel]}
                      onPress={() => setForm(f => ({ ...f, time: t }))}>
                      <Text style={[mo.timeText, sel && { color: '#fff', fontWeight: '700' }]}>{t}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Address */}
              <Text style={mo.fieldLabel}>HOME ADDRESS</Text>
              <TextInput style={mo.textArea} value={form.address}
                onChangeText={(v) => setForm(f => ({ ...f, address: v }))}
                placeholder="Full address for sample collection..."
                placeholderTextColor={T.inkFaint} multiline />

              {/* Patient */}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={mo.fieldLabel}>NAME</Text>
                  <TextInput style={mo.fieldInput} value={form.name}
                    onChangeText={(v) => setForm(f => ({ ...f, name: v }))}
                    placeholder="Patient name" placeholderTextColor={T.inkFaint} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={mo.fieldLabel}>PHONE</Text>
                  <TextInput style={mo.fieldInput} value={form.phone}
                    onChangeText={(v) => setForm(f => ({ ...f, phone: v }))}
                    placeholder="Phone" placeholderTextColor={T.inkFaint} keyboardType="phone-pad" />
                </View>
              </View>

              <Text style={mo.fieldLabel}>NOTES (OPTIONAL)</Text>
              <TextInput style={[mo.fieldInput, { height: 60 }]} value={form.notes}
                onChangeText={(v) => setForm(f => ({ ...f, notes: v }))}
                placeholder="Any instructions..." placeholderTextColor={T.inkFaint} multiline />

              {/* Payment */}
              <View style={mo.payCard}>
                <View style={mo.payIcon}><Ionicons name="cash-outline" size={20} color={T.green} /></View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: T.ink }}>Cash to Compounder</Text>
                  <Text style={{ fontSize: 11, color: T.inkFaint, marginTop: 2 }}>Pay when compounder arrives</Text>
                </View>
                <Ionicons name="checkmark-circle" size={20} color={T.green} />
              </View>

              {/* Summary */}
              <View style={mo.summaryCard}>
                {[
                  { k: 'Test', v: selectedService?.testName },
                  { k: 'Lab', v: selectedService?.labName },
                  ...(form.date ? [{ k: 'Date', v: form.date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) }] : []),
                  ...(form.time ? [{ k: 'Time', v: form.time }] : []),
                ].map((row, i) => (
                  <View key={i} style={mo.summaryRow}>
                    <Text style={mo.summaryKey}>{row.k}</Text>
                    <Text style={mo.summaryVal}>{row.v}</Text>
                  </View>
                ))}
                <View style={[mo.summaryRow, { borderBottomWidth: 0, paddingTop: 10 }]}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: T.ink }}>Total</Text>
                  <Text style={{ fontSize: 22, fontWeight: '900', color: T.accent }}>₹{selectedService?.price}</Text>
                </View>
              </View>

              {/* Book */}
              <TouchableOpacity
                style={[mo.bookBtn, (!form.date || !form.time || !form.address) && { opacity: 0.35 }]}
                onPress={handleBook}
                disabled={!form.date || !form.time || !form.address || submitting}
                activeOpacity={0.85}
              >
                {submitting ? <ActivityIndicator color="#fff" /> : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', paddingHorizontal: 8 }}>
                    <Text style={{ fontSize: 16, fontWeight: '800', color: '#fff' }}>Confirm Booking</Text>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: 'rgba(255,255,255,0.6)' }}>₹{selectedService?.price}</Text>
                  </View>
                )}
              </TouchableOpacity>
              <View style={{ height: 30 }} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* ─── Status Tracker Modal ─── */}
      <Modal visible={!!showTracker} animationType="slide" transparent onRequestClose={() => setShowTracker(null)}>
        <Pressable style={mo.overlay} onPress={() => setShowTracker(null)} />
        <View style={mo.sheet}>
          <View style={mo.pill} />
          {showTracker && (() => {
            const currentIdx = STATUS_FLOW.findIndex(sf => sf.key === showTracker.status);
            return (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={{ fontSize: 24, fontWeight: '900', color: T.ink, letterSpacing: -0.3 }}>Track Test</Text>
                <Text style={{ fontSize: 13, color: T.inkFaint, marginTop: 2, marginBottom: 24 }}>
                  {showTracker.testName} · {showTracker.labName}
                </Text>

                {/* Flowchart */}
                <View style={mo.flow}>
                  {STATUS_FLOW.map((step, idx) => {
                    const done = idx < currentIdx;
                    const current = idx === currentIdx;
                    const pending = idx > currentIdx;
                    return (
                      <View key={step.key} style={mo.flowStep}>
                        {/* Left indicator */}
                        <View style={mo.flowLeft}>
                          <View style={[
                            mo.flowDot,
                            done && { backgroundColor: step.color },
                            current && { backgroundColor: step.color, borderWidth: 3, borderColor: step.color + '40', width: 34, height: 34, borderRadius: 17 },
                            pending && { backgroundColor: T.surfaceAlt, borderWidth: 1.5, borderColor: T.border },
                          ]}>
                            {done && <Ionicons name="checkmark" size={14} color="#fff" />}
                            {current && <Ionicons name={step.icon as any} size={14} color="#fff" />}
                          </View>
                          {idx < STATUS_FLOW.length - 1 && (
                            <View style={[mo.flowLine, { backgroundColor: done ? STATUS_FLOW[idx + 1]?.color || T.border : T.border }]} />
                          )}
                        </View>
                        {/* Right content */}
                        <View style={[
                          mo.flowContent,
                          current && { backgroundColor: step.color + '10', borderColor: step.color + '25', borderWidth: 1 },
                        ]}>
                          <Text style={[mo.flowLabel, { color: pending ? T.inkFaint : T.ink }]}>{step.label}</Text>
                          {current && (
                            <View style={[mo.flowCurrentBadge, { backgroundColor: step.color + '20' }]}>
                              <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: step.color }} />
                              <Text style={{ fontSize: 10, fontWeight: '700', color: step.color }}>Current</Text>
                            </View>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>

                {/* Details */}
                <View style={mo.trackerInfo}>
                  {[
                    { icon: 'calendar-outline', text: `${showTracker.scheduledDate} · ${showTracker.scheduledTime}`, color: T.inkFaint },
                    { icon: 'cash-outline', text: `₹${showTracker.price} · Cash to Compounder`, color: T.gold },
                    ...(showTracker.compounderName ? [
                      { icon: 'person-outline', text: `Compounder: ${showTracker.compounderName}`, color: T.purple },
                    ] : []),
                    ...(showTracker.compounderPhone ? [
                      { icon: 'call-outline', text: showTracker.compounderPhone, color: T.purple },
                    ] : []),
                  ].map((row, i) => (
                    <View key={i} style={mo.trackerRow}>
                      <View style={[mo.trackerIcon, { backgroundColor: row.color + '15' }]}>
                        <Ionicons name={row.icon as any} size={14} color={row.color} />
                      </View>
                      <Text style={{ fontSize: 13, color: T.inkMid, flex: 1 }}>{row.text}</Text>
                    </View>
                  ))}
                </View>

                <TouchableOpacity style={mo.closeBtn} onPress={() => setShowTracker(null)}>
                  <Text style={{ color: T.ink, fontWeight: '700', fontSize: 15 }}>Close</Text>
                </TouchableOpacity>
                <View style={{ height: 20 }} />
              </ScrollView>
            );
          })()}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Main Styles ─────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.bg },

  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 12, gap: 14,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 14, backgroundColor: T.surface,
    justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: T.border,
  },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: '900', color: T.ink, letterSpacing: -0.3 },
  headerBadge: {
    width: 40, height: 40, borderRadius: 14, backgroundColor: T.accentFaint,
    justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: T.accent + '30',
  },

  sectionHead: { fontSize: 11, fontWeight: '700', color: T.inkFaint, letterSpacing: 1.5 },

  // My Tests
  myTestCard: {
    width: 190, backgroundColor: T.surface, borderRadius: 18, padding: 14,
    borderWidth: 1, borderColor: T.border, overflow: 'hidden',
  },
  progressBg: { height: 3, backgroundColor: T.border, borderRadius: 2, marginBottom: 10, overflow: 'hidden' },
  progressFill: { height: 3, borderRadius: 2 },
  myTestBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, alignSelf: 'flex-start', marginBottom: 8 },
  myTestName: { fontSize: 15, fontWeight: '800', color: T.ink, letterSpacing: -0.2 },
  myTestLab: { fontSize: 12, color: T.inkMid, marginTop: 2 },
  myTestBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  myTestDate: { fontSize: 11, color: T.inkFaint },
  myTestPrice: { fontSize: 13, fontWeight: '800', color: T.gold },

  // Filters
  filterChip: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: 14, backgroundColor: T.surface, borderWidth: 1, borderColor: T.border,
  },
  filterDot: { width: 28, height: 28, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  filterLabel: { fontSize: 13, fontWeight: '600', color: T.inkMid },

  // Empty
  emptyState: { alignItems: 'center', paddingVertical: 60, backgroundColor: T.surface, borderRadius: 24, borderWidth: 1, borderColor: T.border },
  emptyIcon: { width: 64, height: 64, borderRadius: 20, backgroundColor: T.surfaceAlt, justifyContent: 'center', alignItems: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: T.ink, marginTop: 16 },
  emptySub: { fontSize: 13, color: T.inkFaint, marginTop: 4 },

  // Service Card
  serviceCard: {
    backgroundColor: T.surface, borderRadius: 18, padding: 16, marginBottom: 10,
    borderWidth: 1, borderColor: T.border,
  },
  svcRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  svcIcon: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  svcName: { fontSize: 16, fontWeight: '700', color: T.ink, letterSpacing: -0.2 },
  svcCat: { fontSize: 12, color: T.inkFaint, marginTop: 2 },
  svcPrice: { fontSize: 18, fontWeight: '900', color: T.gold },
  svcLabRow: {
    flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 12,
    paddingTop: 12, borderTopWidth: 1, borderTopColor: T.border,
  },
  svcLabName: { fontSize: 12, fontWeight: '600', color: T.inkMid },
  svcLabAddr: { fontSize: 11, color: T.inkFaint, flex: 1 },
});

// ─── Modal Styles ────────────────────────────────────────────────────────────
const mo = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: '#161618', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: 24, paddingTop: 10, paddingBottom: 20, maxHeight: SH * 0.88,
  },
  pill: { width: 36, height: 4, borderRadius: 2, backgroundColor: T.borderStrong, alignSelf: 'center', marginBottom: 20 },

  // Detail
  bigIcon: { width: 72, height: 72, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  detailName: { fontSize: 24, fontWeight: '900', color: T.ink, letterSpacing: -0.3 },
  catBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8, marginTop: 6 },

  infoCard: { backgroundColor: T.surface, borderRadius: 18, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: T.border },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: T.border },
  infoIcon: { width: 36, height: 36, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  infoLabel: { fontSize: 11, fontWeight: '600', color: T.inkFaint, letterSpacing: 0.3 },
  infoValue: { fontSize: 14, color: T.ink, fontWeight: '500', marginTop: 1 },

  priceCard: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: T.goldFaint, borderRadius: 16, padding: 18, marginBottom: 16,
    borderWidth: 1, borderColor: 'rgba(252,211,77,0.2)',
  },
  priceLabel: { fontSize: 15, fontWeight: '700', color: T.ink },
  priceNote: { fontSize: 11, color: T.inkFaint, marginTop: 2 },
  priceAmount: { fontSize: 28, fontWeight: '900', color: T.gold },

  mainBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: T.accent, borderRadius: 16, height: 56,
  },
  mainBtnText: { fontSize: 16, fontWeight: '800', color: '#fff' },

  // Schedule
  schedTitle: { fontSize: 20, fontWeight: '900', color: T.ink, letterSpacing: -0.3 },
  schedSub: { fontSize: 12, color: T.inkFaint, marginTop: 1 },

  fieldLabel: { fontSize: 11, fontWeight: '700', color: T.inkFaint, letterSpacing: 1, marginBottom: 8, marginTop: 16 },
  fieldInput: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 14, paddingHorizontal: 16,
    paddingVertical: 14, color: T.ink, fontSize: 15, borderWidth: 1, borderColor: T.border,
  },
  textArea: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 14, paddingHorizontal: 16,
    paddingVertical: 14, color: T.ink, fontSize: 15, borderWidth: 1, borderColor: T.border,
    minHeight: 70, textAlignVertical: 'top',
  },

  dateChip: {
    width: 62, paddingVertical: 12, borderRadius: 14, alignItems: 'center',
    backgroundColor: T.surface, borderWidth: 1.5, borderColor: T.border,
  },
  dateChipSel: { backgroundColor: T.accent, borderColor: T.accent },
  dateDay: { fontSize: 10, fontWeight: '700', color: T.inkFaint },
  dateNum: { fontSize: 20, fontWeight: '900', color: T.ink, marginVertical: 2 },
  dateMon: { fontSize: 9, color: T.inkFaint },

  timeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  timeChip: {
    paddingHorizontal: 12, paddingVertical: 11, borderRadius: 12,
    backgroundColor: T.surface, borderWidth: 1.5, borderColor: T.border,
  },
  timeChipSel: { backgroundColor: T.accent, borderColor: T.accent },
  timeText: { fontSize: 12, fontWeight: '600', color: T.inkMid },

  payCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: T.greenFaint,
    borderRadius: 16, padding: 16, marginTop: 20, borderWidth: 1, borderColor: 'rgba(16,185,129,0.2)',
  },
  payIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(16,185,129,0.15)', justifyContent: 'center', alignItems: 'center' },

  summaryCard: {
    backgroundColor: T.surface, borderRadius: 16, padding: 16, marginTop: 16,
    borderWidth: 1, borderColor: T.border,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: T.border },
  summaryKey: { fontSize: 13, color: T.inkFaint },
  summaryVal: { fontSize: 13, color: T.ink, fontWeight: '600' },

  bookBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: T.accent, borderRadius: 16, height: 56, marginTop: 16,
  },

  // Tracker
  flow: { marginBottom: 20 },
  flowStep: { flexDirection: 'row', minHeight: 60 },
  flowLeft: { width: 36, alignItems: 'center' },
  flowDot: { width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  flowLine: { width: 2, flex: 1, marginVertical: 2 },
  flowContent: {
    flex: 1, marginLeft: 14, paddingVertical: 10, paddingHorizontal: 14,
    borderRadius: 12, marginBottom: 4,
  },
  flowLabel: { fontSize: 14, fontWeight: '600' },
  flowCurrentBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginTop: 4,
  },

  trackerInfo: {
    backgroundColor: T.surface, borderRadius: 16, padding: 14, marginBottom: 16,
    borderWidth: 1, borderColor: T.border,
  },
  trackerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  trackerIcon: { width: 30, height: 30, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },

  closeBtn: {
    alignItems: 'center', paddingVertical: 14, backgroundColor: T.surface,
    borderRadius: 14, borderWidth: 1, borderColor: T.border,
  },
});
