import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl, Modal, Pressable,
  Dimensions, Image,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { BlurView } from 'expo-blur';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  collection, query, where, getDocs, orderBy,
} from 'firebase/firestore';
import { db } from '../../app/firebase';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

// ─── Design Tokens (Matches Home & Bookings) ──────────────────────────────────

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

interface Medicine {
  name: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  instructions?: string;
}

interface Summary {
  id: string;
  doctorId?: string;
  doctorName?: string;
  doctorSpecialty?: string;
  patientName?: string;
  patientAge?: number;
  bookingId?: string;
  appointmentDate?: any;
  appointmentDateStr?: string;
  diagnosis?: string;
  symptoms?: string;
  medicines?: Medicine[];
  labTests?: string[];
  prescriptionImage?: string;
  prescriptionPdf?: string;
  advice?: string;
  followUpDate?: string;
  followUpNotes?: string;
  createdAt?: any;
  updatedAt?: any;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const toDate = (val: any): Date | null => {
  if (!val) return null;
  if (val?.toDate) return val.toDate();
  if (val?.seconds) return new Date(val.seconds * 1000);
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
};

const formatDate = (val: any, opts?: Intl.DateTimeFormatOptions) => {
  const d = toDate(val);
  if (!d) return '—';
  return d.toLocaleDateString('en-IN', opts || { day: 'numeric', month: 'short', year: 'numeric' });
};

// Colors adapted for Dark Theme
const FREQ_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  'once': { bg: 'rgba(59, 130, 246, 0.15)', text: '#60A5FA', border: 'rgba(59, 130, 246, 0.3)' },
  'twice': { bg: T.greenFaint, text: T.green, border: 'rgba(14, 138, 94, 0.3)' },
  'thrice': { bg: T.goldFaint, text: T.gold, border: 'rgba(252, 211, 77, 0.3)' },
  '3': { bg: T.goldFaint, text: T.gold, border: 'rgba(252, 211, 77, 0.3)' },
  '1-0-1': { bg: T.greenFaint, text: T.green, border: 'rgba(14, 138, 94, 0.3)' },
  '1-1-1': { bg: T.goldFaint, text: T.gold, border: 'rgba(252, 211, 77, 0.3)' },
  '0-0-1': { bg: 'rgba(59, 130, 246, 0.15)', text: '#60A5FA', border: 'rgba(59, 130, 246, 0.3)' },
  '1-0-0': { bg: T.purpleFaint, text: T.purple, border: 'rgba(167, 139, 250, 0.3)' },
};

const getFreqColor = (freq?: string) => {
  if (!freq) return { bg: T.surfaceAlt, text: T.inkMid, border: T.border };
  const key = Object.keys(FREQ_COLORS).find((k) => freq.toLowerCase().includes(k));
  return key ? FREQ_COLORS[key] : { bg: T.surfaceAlt, text: T.inkMid, border: T.border };
};

// ─── Summary Detail Modal ─────────────────────────────────────────────────────

function SummaryModal({ summary, visible, onClose }: {
  summary: Summary | null;
  visible: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  if (!summary) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <BlurView intensity={20} tint="dark" style={s.overlay}>
        <Pressable style={s.overlayPressable} onPress={onClose} />
      </BlurView>
      <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 24) }]}>
        <View style={s.handle} />

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
          
          {/* Header */}
          <View style={s.modalTopRow}>
            <View style={s.rxBadge}>
              <Text style={s.rxText}>℞</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 16 }}>
              <Text style={s.modalDoctorName}>Dr. {summary.doctorName || 'Doctor'}</Text>
              <Text style={s.modalDoctorSpec}>{summary.doctorSpecialty || 'General'}</Text>
            </View>
            <View style={s.modalDateBox}>
              <Ionicons name="calendar-outline" size={12} color={T.inkFaint} />
              <Text style={s.modalDateText}>{formatDate(summary.appointmentDate)}</Text>
            </View>
          </View>

          {/* Patient Row */}
          <View style={s.patientRow}>
            <Ionicons name="person-circle-outline" size={18} color={T.accent} />
            <Text style={s.patientRowText}>
              {summary.patientName || 'Patient'}
              {summary.patientAge ? `, ${summary.patientAge} yrs` : ''}
            </Text>
          </View>

          {/* Diagnosis */}
          {summary.diagnosis && (
            <View style={s.section}>
              <View style={s.sectionTitleRow}>
                <View style={[s.sectionDot, { backgroundColor: T.error }]} />
                <Text style={s.sectionTitle}>{t('diagnosis')}</Text>
              </View>
              <View style={s.diagnosisBox}>
                <Text style={s.diagnosisText}>{summary.diagnosis}</Text>
              </View>
            </View>
          )}

          {/* Symptoms */}
          {summary.symptoms && (
            <View style={s.section}>
              <View style={s.sectionTitleRow}>
                <View style={[s.sectionDot, { backgroundColor: T.gold }]} />
                <Text style={s.sectionTitle}>{t('reported_symptoms')}</Text>
              </View>
              <Text style={s.bodyText}>{summary.symptoms}</Text>
            </View>
          )}

          {/* Medicines */}
          {(summary.medicines?.length ?? 0) > 0 && (
            <View style={s.section}>
              <View style={s.sectionTitleRow}>
                <View style={[s.sectionDot, { backgroundColor: T.accent }]} />
                <Text style={s.sectionTitle}>{t('prescribed_medicines')}</Text>
                <View style={s.medCountBadge}>
                  <Text style={s.medCountText}>{summary.medicines!.length}</Text>
                </View>
              </View>
              
              {summary.medicines!.map((med, i) => {
                const fc = getFreqColor(med.frequency);
                return (
                  <View key={i} style={s.medCard}>
                    <View style={s.medTop}>
                      <View style={s.medNumberBadge}>
                        <Text style={s.medNumber}>{i + 1}</Text>
                      </View>
                      <Text style={s.medName}>{med.name}</Text>
                      {med.dosage && (
                        <View style={s.dosageBadge}>
                          <Text style={s.dosageText}>{med.dosage}</Text>
                        </View>
                      )}
                    </View>
                    
                    <View style={s.medDetails}>
                      {med.frequency && (
                        <View style={[s.medChip, { backgroundColor: fc.bg, borderColor: fc.border }]}>
                          <Ionicons name="time-outline" size={12} color={fc.text} />
                          <Text style={[s.medChipText, { color: fc.text }]}>{med.frequency}</Text>
                        </View>
                      )}
                      {med.duration && (
                        <View style={[s.medChip, { backgroundColor: T.greenFaint, borderColor: 'rgba(14, 138, 94, 0.3)' }]}>
                          <Ionicons name="calendar-outline" size={12} color={T.green} />
                          <Text style={[s.medChipText, { color: T.green }]}>{med.duration}</Text>
                        </View>
                      )}
                    </View>
                    
                    {med.instructions && (
                      <View style={s.medInstructions}>
                        <Ionicons name="information-circle-outline" size={14} color={T.inkFaint} />
                        <Text style={s.medInstructionsText}>{med.instructions}</Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {/* Handwritten Prescription View */}
          {summary.prescriptionImage && (
            <View style={s.section}>
              <View style={s.sectionTitleRow}>
                <View style={[s.sectionDot, { backgroundColor: '#3B82F6' }]} />
                <Text style={s.sectionTitle}>{t('attached_prescription')}</Text>
              </View>
              <View style={s.prescriptionImageBox}>
                <Image
                  source={{ uri: summary.prescriptionImage }}
                  style={s.prescriptionImage}
                  resizeMode="cover"
                />
              </View>
            </View>
          )}

          {/* Lab Tests */}
          {(summary.labTests?.length ?? 0) > 0 && (
            <View style={s.section}>
              <View style={s.sectionTitleRow}>
                <View style={[s.sectionDot, { backgroundColor: T.purple }]} />
                <Text style={s.sectionTitle}>{t('lab_tests_advised')}</Text>
              </View>
              <View style={s.labTestsGrid}>
                {summary.labTests!.map((test, i) => (
                  <View key={i} style={s.labTestChip}>
                    <Ionicons name="flask-outline" size={14} color={T.purple} />
                    <Text style={s.labTestText}>{test}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Doctor's Advice */}
          {summary.advice && (
            <View style={s.section}>
              <View style={s.sectionTitleRow}>
                <View style={[s.sectionDot, { backgroundColor: T.green }]} />
                <Text style={s.sectionTitle}>{t('doctors_advice')}</Text>
              </View>
              <View style={s.adviceBox}>
                <Ionicons name="chatbubble-ellipses-outline" size={16} color={T.green} style={{ marginTop: 2 }} />
                <Text style={s.adviceText}>{summary.advice}</Text>
              </View>
            </View>
          )}

          {/* Follow Up */}
          {(summary.followUpDate || summary.followUpNotes) && (
            <View style={s.section}>
              <View style={s.sectionTitleRow}>
                <View style={[s.sectionDot, { backgroundColor: T.gold }]} />
                <Text style={s.sectionTitle}>{t('follow_up')}</Text>
              </View>
              <View style={s.followUpBox}>
                {summary.followUpDate && (
                  <View style={s.followUpRow}>
                    <Ionicons name="calendar" size={16} color={T.gold} />
                    <Text style={s.followUpDate}>{t('return_on')} <Text style={{ fontWeight: '800' }}>{summary.followUpDate}</Text></Text>
                  </View>
                )}
                {summary.followUpNotes && (
                  <Text style={s.followUpNotes}>{summary.followUpNotes}</Text>
                )}
              </View>
            </View>
          )}

          {/* Footer stamp */}
          <View style={s.stampRow}>
            <Ionicons name="shield-checkmark" size={12} color={T.inkFaint} />
            <Text style={s.stampText}>
              {t('prescribed_by')} {summary.doctorName} · {formatDate(summary.createdAt)}
            </Text>
          </View>

        </ScrollView>
      </View>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function Summaries() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [summaries, setSummaries] = useState<Summary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<Summary | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'recent'>('all');

  const fetchSummaries = async () => {
    if (!user?.uid) return;
    try {
      const snap = await getDocs(
        query(
          collection(db, 'summaries'),
          where('userId', '==', user.uid),
          orderBy('createdAt', 'desc'),
        )
      );
      setSummaries(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Summary)));
    } catch (e) {
      console.error('Summaries fetch error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(useCallback(() => { fetchSummaries(); }, []));
  const onRefresh = () => { setRefreshing(true); fetchSummaries(); };

  const openSummary = (s: Summary) => { setSelected(s); setModalVisible(true); };

  // Filter: recent = last 30 days
  const filtered = summaries.filter((s) => {
    if (activeFilter === 'all') return true;
    const d = toDate(s.createdAt);
    if (!d) return false;
    const diff = (Date.now() - d.getTime()) / (1000 * 60 * 60 * 24);
    return diff <= 30;
  });

  const totalMeds = summaries.reduce((acc, s) => acc + (s.medicines?.length ?? 0), 0);

  return (
    <SafeAreaView style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <View style={s.headerTitleMain}>
          <Text style={s.title}>{t('clinical_dossier')}</Text>
          <Text style={s.subtitle}>{t('complete_medical_history')}</Text>
        </View>
        <View style={s.headerStats}>
          <View style={s.headerStatBox}>
            <Text style={s.headerStatNum}>{summaries.length}</Text>
            <Text style={s.headerStatLabel}>{t('visits')}</Text>
          </View>
          <View style={[s.headerStatBox, { marginLeft: 12 }]}>
            <Text style={s.headerStatNum}>{totalMeds}</Text>
            <Text style={s.headerStatLabel}>{t('medicines_lbl')}</Text>
          </View>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={s.filterRow}>
        {(['all', 'recent'] as const).map((f) => (
          <TouchableOpacity
            key={f}
            style={[s.filterTab, activeFilter === f && s.filterTabActive]}
            onPress={() => setActiveFilter(f)}
            activeOpacity={0.8}
          >
            <Text style={[s.filterTabText, activeFilter === f && s.filterTabTextActive]}>
              {f === 'all' ? t('filter_all_records') : t('filter_last_30')}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={T.accent} style={s.loader} />
      ) : filtered.length === 0 ? (
        <View style={s.empty}>
          <View style={s.emptyIcon}>
            <Ionicons name="document-text-outline" size={48} color={T.inkFaint} />
          </View>
          <Text style={s.emptyTitle}>{t('no_records_found')}</Text>
          <Text style={s.emptySub}>
            {activeFilter === 'recent'
              ? t('no_prescriptions_30')
              : t('prescriptions_appear')}
          </Text>
        </View>
      ) : (
        <ScrollView
          style={s.list}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 140 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={T.accent} />}
        >
          {filtered.map((summary) => {
            const medCount = summary.medicines?.length ?? 0;
            const hasTests = (summary.labTests?.length ?? 0) > 0;
            const hasFollowUp = !!(summary.followUpDate || summary.followUpNotes);

            return (
              <TouchableOpacity
                key={summary.id}
                style={s.folderCard}
                onPress={() => openSummary(summary)}
                activeOpacity={0.9}
              >
                {/* Folder Top Tab */}
                <View style={s.folderTabRow}>
                  <View style={s.folderTab}>
                    <Text style={s.folderTabText}>FILE #{summary.id.slice(0, 6).toUpperCase()}</Text>
                  </View>
                  <View style={s.folderTabDate}>
                    <Ionicons name="calendar" size={12} color={T.inkFaint} />
                    <Text style={s.folderTabDateText}>{formatDate(summary.appointmentDate || summary.createdAt)}</Text>
                  </View>
                </View>

                {/* Folder Body */}
                <View style={s.folderBody}>
                  <View style={s.folderHeader}>
                    <View style={s.cardRxBadge}>
                      <Text style={s.cardRxText}>℞</Text>
                    </View>
                    <View style={s.cardInfo}>
                      <Text style={s.cardDoctor}>Dr. {summary.doctorName || 'Doctor'}</Text>
                      <Text style={s.cardSpec}>{summary.doctorSpecialty || 'General'}</Text>
                    </View>
                  </View>

                  {/* Diagnosis preview */}
                  {summary.diagnosis && (
                    <View style={s.cardDiagnosis}>
                      <Ionicons name="medical" size={14} color={T.error} />
                      <Text style={s.cardDiagnosisText} numberOfLines={1}>{summary.diagnosis}</Text>
                    </View>
                  )}

                  {/* Activity Strip */}
                  <View style={s.folderActivityStrip}>
                    {medCount > 0 && (
                      <View style={s.folderActivityItem}>
                         <Ionicons name="medkit" size={14} color={T.accent} />
                         <Text style={s.folderActivityText}>{medCount} Meds</Text>
                      </View>
                    )}
                    {summary.prescriptionImage && (
                      <>
                        {medCount > 0 && <View style={s.folderDivider} />}
                        <View style={s.folderActivityItem}>
                          <Ionicons name="image" size={14} color="#3B82F6" />
                          <Text style={s.folderActivityText}>Image Rx</Text>
                        </View>
                      </>
                    )}
                    {hasTests && (
                      <>
                        {(medCount > 0 || summary.prescriptionImage) && <View style={s.folderDivider} />}
                        <View style={s.folderActivityItem}>
                          <Ionicons name="flask" size={14} color={T.purple} />
                          <Text style={s.folderActivityText}>Lab Tests</Text>
                        </View>
                      </>
                    )}
                    {hasFollowUp && (
                      <>
                        {(medCount > 0 || summary.prescriptionImage || hasTests) && <View style={s.folderDivider} />}
                        <View style={s.folderActivityItem}>
                           <Ionicons name="calendar-outline" size={14} color={T.gold} />
                           <Text style={s.folderActivityText}>Follow Up</Text>
                        </View>
                      </>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      <SummaryModal summary={selected} visible={modalVisible} onClose={() => setModalVisible(false)} />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },

  header: {
    paddingHorizontal: 24, paddingTop: 16, paddingBottom: 12, gap: 16,
  },
  headerTitleMain: {},
  title: { fontSize: 24, fontWeight: '800', color: T.ink },
  subtitle: { fontSize: 13, color: T.inkMid, marginTop: 4 },
  headerStats: { flexDirection: 'row', alignItems: 'center' },
  headerStatBox: {
    alignItems: 'center', backgroundColor: T.surface,
    borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8,
    borderWidth: 1, borderColor: T.border,
  },
  headerStatNum: { fontSize: 20, fontWeight: '800', color: T.accent },
  headerStatLabel: { fontSize: 10, color: T.inkMid, marginTop: 2, fontWeight: '600', textTransform: 'uppercase' },

  filterRow: {
    flexDirection: 'row', paddingHorizontal: 24,
    marginBottom: 16, gap: 8,
  },
  filterTab: {
    paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: 20, backgroundColor: T.surfaceAlt,
    borderWidth: 1, borderColor: T.border,
  },
  filterTabActive: { backgroundColor: T.accent, borderColor: T.accent },
  filterTabText: { fontSize: 13, fontWeight: '600', color: T.inkMid },
  filterTabTextActive: { color: '#fff', fontWeight: '700' },

  loader: { marginTop: 80 },
  list: { flex: 1, paddingHorizontal: 24 },

  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  emptyIcon: {
    width: 90, height: 90, borderRadius: 45,
    backgroundColor: T.surfaceAlt, justifyContent: 'center', alignItems: 'center', marginBottom: 20,
    borderWidth: 1, borderColor: T.borderStrong,
  },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: T.ink },
  emptySub: { fontSize: 13, color: T.inkFaint, textAlign: 'center', marginTop: 8, lineHeight: 20 },

  // Folder Card
  folderCard: {
    marginBottom: 20,
  },
  folderTabRow: {
    flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 4,
  },
  folderTab: {
    backgroundColor: T.surfaceAlt, paddingHorizontal: 16, paddingVertical: 10,
    borderTopLeftRadius: 16, borderTopRightRadius: 16,
    borderWidth: 1, borderBottomWidth: 0, borderColor: T.borderStrong,
  },
  folderTabText: { fontSize: 11, fontWeight: '800', color: T.inkMid, letterSpacing: 1 },
  folderTabDate: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingBottom: 8, paddingRight: 4 },
  folderTabDateText: { fontSize: 12, color: T.inkFaint, fontWeight: '600' },
  
  folderBody: {
    backgroundColor: T.surface, padding: 18,
    borderTopRightRadius: 20, borderBottomLeftRadius: 20, borderBottomRightRadius: 20,
    borderWidth: 1, borderColor: T.borderStrong,
  },
  folderHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  cardRxBadge: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: T.accentFaint, justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(217,83,21,0.2)',
  },
  cardRxText: { fontSize: 22, fontWeight: '800', color: T.accent },
  cardInfo: { flex: 1, marginLeft: 14 },
  cardDoctor: { fontSize: 18, fontWeight: '800', color: T.ink },
  cardSpec: { fontSize: 13, color: T.inkMid, marginTop: 2, fontWeight: '500' },
  
  cardDiagnosis: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: T.errorFaint, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10,
    marginBottom: 16, borderWidth: 1, borderColor: 'rgba(248, 113, 113, 0.2)',
  },
  cardDiagnosisText: { flex: 1, fontSize: 14, color: T.error, fontWeight: '600' },

  folderActivityStrip: {
    flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap',
    backgroundColor: T.surfaceAlt, borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 12,
    borderWidth: 1, borderColor: T.border, gap: 12,
  },
  folderActivityItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  folderActivityText: { fontSize: 12, color: T.ink, fontWeight: '600' },
  folderDivider: { width: 1, height: 16, backgroundColor: T.borderStrong },

  // Modal Overlay
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  overlayPressable: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: '#1E1614', // Rich dark premium background
    borderTopLeftRadius: 32, borderTopRightRadius: 32,
    paddingHorizontal: 24, paddingTop: 16,
    maxHeight: SCREEN_HEIGHT * 0.90,
    borderWidth: 1, borderColor: T.border,
    shadowColor: '#000', shadowOffset: { width: 0, height: -10 }, shadowOpacity: 0.5, shadowRadius: 30, elevation: 30,
  },
  handle: { width: 48, height: 5, borderRadius: 3, backgroundColor: T.borderStrong, alignSelf: 'center', marginBottom: 24 },

  modalTopRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 24, paddingBottom: 24, borderBottomWidth: 1, borderBottomColor: T.border },
  rxBadge: {
    width: 60, height: 60, borderRadius: 18,
    backgroundColor: T.accentFaint, justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(217,83,21,0.3)',
  },
  rxText: { fontSize: 32, fontWeight: '900', color: T.accent },
  modalDoctorName: { fontSize: 22, fontWeight: '800', color: T.ink },
  modalDoctorSpec: { fontSize: 14, color: T.accent, marginTop: 4, fontWeight: '600' },
  modalDateBox: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: T.surfaceAlt, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10,
    borderWidth: 1, borderColor: T.border,
  },
  modalDateText: { fontSize: 12, color: T.inkMid, fontWeight: '600' },

  patientRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: T.surfaceAlt, borderRadius: 16,
    paddingHorizontal: 16, paddingVertical: 14,
    marginBottom: 24, borderWidth: 1, borderColor: T.border,
  },
  patientRowText: { fontSize: 14, color: T.ink, fontWeight: '600' },

  section: { marginBottom: 28 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  sectionDot: { width: 10, height: 10, borderRadius: 5 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: T.ink, textTransform: 'uppercase', letterSpacing: 1 },
  medCountBadge: {
    backgroundColor: T.accentFaint, borderRadius: 12,
    paddingHorizontal: 10, paddingVertical: 4,
    borderWidth: 1, borderColor: 'rgba(217,83,21,0.2)',
  },
  medCountText: { fontSize: 12, color: T.accent, fontWeight: '800' },

  diagnosisBox: {
    backgroundColor: T.errorFaint, borderRadius: 16,
    padding: 16, borderWidth: 1, borderColor: 'rgba(248, 113, 113, 0.3)',
  },
  diagnosisText: { fontSize: 16, color: T.error, fontWeight: '700', lineHeight: 24 },

  bodyText: { fontSize: 14, color: T.inkMid, lineHeight: 22, fontWeight: '500' },

  // Medicine cards
  medCard: {
    backgroundColor: T.surfaceAlt, borderRadius: 16,
    padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: T.borderStrong,
  },
  medTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 10 },
  medNumberBadge: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: T.accent, justifyContent: 'center', alignItems: 'center',
    shadowColor: T.accent, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.4, shadowRadius: 4,
  },
  medNumber: { fontSize: 11, fontWeight: '800', color: '#fff' },
  medName: { flex: 1, fontSize: 16, fontWeight: '800', color: T.ink },
  dosageBadge: {
    backgroundColor: T.surface, borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 4,
    borderWidth: 1, borderColor: T.border,
  },
  dosageText: { fontSize: 12, color: T.inkMid, fontWeight: '700' },
  medDetails: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  medChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6,
    borderWidth: 1,
  },
  medChipText: { fontSize: 12, fontWeight: '700' },
  medInstructions: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    marginTop: 12, paddingTop: 12,
    borderTopWidth: 1, borderTopColor: T.border,
  },
  medInstructionsText: { flex: 1, fontSize: 12, color: T.inkMid, lineHeight: 18, fontWeight: '500' },

  // Lab tests
  labTestsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  labTestChip: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: T.purpleFaint, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 8,
    borderWidth: 1, borderColor: 'rgba(167, 139, 250, 0.3)',
  },
  labTestText: { fontSize: 13, color: T.purple, fontWeight: '700' },

  // Image Box
  prescriptionImageBox: {
    width: '100%', height: 300,
    backgroundColor: T.surfaceAlt, borderRadius: 16,
    overflow: 'hidden', borderWidth: 1, borderColor: T.borderStrong,
  },
  prescriptionImage: {
    width: '100%', height: '100%',
  },

  // Advice
  adviceBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    backgroundColor: T.greenFaint, borderRadius: 16,
    padding: 18, borderWidth: 1, borderColor: 'rgba(14, 138, 94, 0.3)',
  },
  adviceText: { flex: 1, fontSize: 14, color: T.green, lineHeight: 22, fontWeight: '600' },

  // Follow up
  followUpBox: {
    backgroundColor: T.goldFaint, borderRadius: 16,
    padding: 18, borderWidth: 1, borderColor: 'rgba(252, 211, 77, 0.3)',
  },
  followUpRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  followUpDate: { fontSize: 14, color: T.gold, fontWeight: '600' },
  followUpNotes: { fontSize: 13, color: T.gold, lineHeight: 20 },

  // Stamp
  stampRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingTop: 24, borderTopWidth: 1, borderTopColor: T.border,
  },
  stampText: { fontSize: 11, color: T.inkFaint, fontWeight: '500' },
});