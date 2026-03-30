// app/(user)/home.tsx
import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Modal, Pressable, Dimensions,
  TextInput, Alert, KeyboardAvoidingView, Platform,
  Image, Animated, Share
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useRouter, useFocusEffect } from 'expo-router'; // ✅ Fixed import
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  collection, query, where, doc, getDoc,
  orderBy, limit, addDoc, Timestamp,
  onSnapshot, updateDoc, increment, getDocs,
} from 'firebase/firestore';
import { db } from '../firebase';
import { Spacing, BorderRadius, FontSize, FontWeight } from '../../constants/theme';
import { registerForPushNotifications } from '../../services/notification';

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── Design Tokens ────────────────────────────────────────────────────────────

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

interface Doctor {
  id: string;
  name: string;
  specialization?: string;
  specialty?: string;
  category?: string;
  rating?: number;
  totalPatients?: number;
  experience?: number;
  fees?: number;
  timings?: string;
  availableDays?: string[];
  bio?: string;
  degree?: string;
  degrees?: string[];
  college?: string;
  university?: string;
  certifications?: string[];
  clinicName?: string;
  clinicAddress?: string;
  address?: string;
  phone?: string;
  phoneNumber?: string;
  email?: string;
  languages?: string[];
  awards?: string[];
  publications?: number;
  photoURL?: string;
  profilePic?: string;
  gender?: string;
  about?: string;
  consultationType?: string[];
  online?: boolean;
  isOnline?: boolean;
}

interface DoctorReview {
  id: string;
  userId?: string;
  userName?: string;
  userPhoto?: string;
  rating?: number;
  comment?: string;
  review?: string;
  text?: string;
  createdAt?: any;
  date?: any;
}

interface Booking {
  id: string;
  doctorName?: string;
  doctorSpecialty?: string;
  appointmentDate?: any;
  appointmentDateHint?: string;
  status?: string;
  queueNumber?: number;
  isCallback?: boolean;
  isFreeConsultation?: boolean;
  totalAmount?: number;
}

interface BookingForm {
  selectedDate: Date | null;
  selectedDay: string;
  selectedTime: string;
  patientName: string;
  patientAge: string;
  symptoms: string;
  existingConditions: string;
  notes: string;
  paymentMethod: 'cash' | null;
}

const DAYS      = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FULL_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const TIME_SLOTS = [
  { id: 'morning',   label: '09:00 – 12:00', period: 'Morning',   icon: 'sunny-outline' },
  { id: 'afternoon', label: '12:00 – 03:00', period: 'Afternoon', icon: 'partly-sunny-outline' },
  { id: 'evening',   label: '03:00 – 06:00', period: 'Evening',   icon: 'cloudy-outline' },
  { id: 'night',     label: '06:00 – 09:00', period: 'Night',     icon: 'moon-outline' },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const getStatusColor = (s?: string) => {
  switch (s) {
    case 'confirmed': return '#0A7EA4';
    case 'pending':   return '#C17B25';
    case 'cancelled': return '#C0392B';
    case 'completed': return '#27AE60';
    default:          return '#888';
  }
};

const getStatusLabel = (s?: string) => {
  switch (s) {
    case 'confirmed': return 'Confirmed';
    case 'pending':   return 'Pending';
    case 'cancelled': return 'Cancelled';
    case 'completed': return 'Done';
    default:          return 'Pending';
  }
};

const toDate = (val: any): Date | null => {
  if (!val) return null;
  if (val?.toDate) return val.toDate();
  if (val?.seconds) return new Date(val.seconds * 1000);
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
};

const formatDateShort = (val: any, hint?: string) => {
  if (val) {
    const d = toDate(val);
    if (d) return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }
  if (hint) return hint;
  return 'TBD';
};

const getNext14Days = () => {
  const dates: Date[] = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    dates.push(d);
  }
  return dates;
};

const NA = (val: any, fallback = 'Not available') => {
  if (val === null || val === undefined || val === '') return fallback;
  if (Array.isArray(val)) return val.length === 0 ? fallback : val;
  return val;
};

// ─── Live Pulse Indicator ─────────────────────────────────────────────────────

function LiveDot() {
  const { t } = useLanguage();
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.25, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [pulse]);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Animated.View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#27AE60', opacity: pulse }} />
      <Text style={{ fontSize: 9, color: '#27AE60', fontWeight: '800', letterSpacing: 1.2 }}>{t('live')}</Text>
    </View>
  );
}

// ─── Toast Notification ──────────────────────────────────────────────────────

interface ToastConfig {
  message: string;
  sub?: string;
  type: 'success' | 'warning' | 'error' | 'info';
}

const TOAST_ICONS: Record<string, string> = {
  success: 'checkmark-circle',
  warning: 'time',
  error:   'close-circle',
  info:    'information-circle',
};

const TOAST_COLORS: Record<string, { bg: string; border: string; icon: string }> = {
  success: { bg: '#F0FDF4', border: '#86EFAC', icon: '#16A34A' },
  warning: { bg: '#FFFBEB', border: '#FDE68A', icon: '#D97706' },
  error:   { bg: '#FEF2F2', border: '#FECACA', icon: '#DC2626' },
  info:    { bg: '#EFF6FF', border: '#BFDBFE', icon: '#2563EB' },
};

function Toast({ toast, onHide }: { toast: ToastConfig | null; onHide: () => void }) {
  const translateY = useRef(new Animated.Value(-120)).current;
  const opacity    = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!toast) return;
    Animated.parallel([
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, tension: 80, friction: 10 }),
      Animated.timing(opacity,    { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(translateY, { toValue: -120, duration: 300, useNativeDriver: true }),
        Animated.timing(opacity,    { toValue: 0,    duration: 300, useNativeDriver: true }),
      ]).start(() => onHide());
    }, 3500);

    return () => clearTimeout(timer);
  }, [toast, translateY, opacity, onHide]);

  if (!toast) return null;
  const colors = TOAST_COLORS[toast.type];

  return (
    <Animated.View style={[toastSt.wrap, { transform: [{ translateY }], opacity, backgroundColor: colors.bg, borderColor: colors.border }]}>
      <Ionicons name={TOAST_ICONS[toast.type] as any} size={20} color={colors.icon} />
      <View style={{ flex: 1 }}>
        <Text style={[toastSt.msg, { color: T.ink }]}>{toast.message}</Text>
        {toast.sub && <Text style={[toastSt.sub, { color: T.inkMid }]}>{toast.sub}</Text>}
      </View>
    </Animated.View>
  );
}

const toastSt = StyleSheet.create({
  wrap: { position: 'absolute', top: 56, left: 16, right: 16, flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14, borderRadius: 16, borderWidth: 1.5, zIndex: 9999, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.12, shadowRadius: 12, elevation: 20 },
  msg:  { fontSize: 14, fontWeight: '700', lineHeight: 18 },
  sub:  { fontSize: 12, marginTop: 2, lineHeight: 16 },
});

// ─── Doctor Avatar ────────────────────────────────────────────────────────────

function DoctorAvatar({ doctor, size = 52, fs = 18 }: { doctor: Doctor; size?: number; fs?: number }) {
  const [err, setErr] = useState(false);
  const uri = doctor.photoURL || doctor.profilePic;
  if (uri && !err) {
    return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} onError={() => setErr(true)} />;
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: T.accentFaint, justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ fontSize: fs, fontWeight: '700', color: T.accent }}>{(doctor.name || 'D')[0].toUpperCase()}</Text>
    </View>
  );
}

// ─── Star Rating Row ──────────────────────────────────────────────────────────

function StarRow({ rating, size = 13 }: { rating: number; size?: number }) {
  const roundedRating = Math.round(rating);
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Ionicons
          key={i}
          name={i <= roundedRating ? 'star' : i - 0.5 <= rating ? 'star-half' : 'star-outline'}
          size={size}
          color={T.gold}
        />
      ))}
    </View>
  );
}

// ─── Info Row Helper ──────────────────────────────────────────────────────────

function InfoRow({ icon, label, value, color }: { icon: string; label: string; value: string; color?: string }) {
  const isNA = value === 'Not available' || value === 'Not found';
  return (
    <View style={pr.infoRow}>
      <View style={[pr.infoIcon, { backgroundColor: color ? color + '18' : T.accentFaint }]}>
        <Ionicons name={icon as any} size={15} color={color || T.accentMid} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={pr.infoLabel}>{label}</Text>
        <Text style={[pr.infoValue, isNA && { color: T.inkFaint, fontStyle: 'italic' }]}>{value}</Text>
      </View>
    </View>
  );
}

// ─── Doctor Profile Modal (Full Detail) ───────────────────────────────────────

function DoctorProfileModal({ doctor, visible, onClose, onBook }: {
  doctor: Doctor | null;
  visible: boolean;
  onClose: () => void;
  onBook: (d: Doctor) => void;
}) {
  const { t } = useLanguage();
  const [fullDoctor, setFullDoctor]       = useState<Doctor | null>(null);
  const [reviews, setReviews]             = useState<DoctorReview[]>([]);
  const [loadingDoctor, setLoadingDoctor] = useState(false);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [activeTab, setActiveTab]         = useState<'info' | 'reviews'>('info');
  const [imgErr, setImgErr]               = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const headerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible || !doctor) {
      setFullDoctor(null);
      setReviews([]);
      setActiveTab('info');
      setImgErr(false);
      return;
    }

    // Fetch full doctor details
    setLoadingDoctor(true);
    getDoc(doc(db, 'doctors', doctor.id))
      .then((snap) => {
        if (snap.exists()) {
          setFullDoctor({ id: snap.id, ...snap.data() } as Doctor);
        } else {
          setFullDoctor(doctor);
        }
      })
      .catch(() => setFullDoctor(doctor))
      .finally(() => setLoadingDoctor(false));

    // Fetch reviews
    setLoadingReviews(true);
    const fetchReviews = async () => {
      try {
        const q = query(collection(db, 'ratings'), where('doctorId', '==', doctor.id), orderBy('createdAt', 'desc'), limit(20));
        const snap = await getDocs(q);
        if (!snap.empty) {
          setReviews(snap.docs.map((d) => ({ id: d.id, ...d.data() } as DoctorReview)));
        } else {
          setReviews([]);
        }
      } catch (e) {
        console.error('Reviews fetch error:', e);
        setReviews([]);
      } finally {
        setLoadingReviews(false);
      }
    };
    fetchReviews();
  }, [visible, doctor]);

  if (!doctor) return null;

  const d = fullDoctor || doctor;
  const fee = d.fees ?? 699;
  const spec = d.specialization || d.specialty || d.category || 'General';
  const photoUri = d.photoURL || d.profilePic;

  const avgRating = reviews.length > 0
    ? reviews.reduce((acc, r) => acc + (r.rating || 0), 0) / reviews.length
    : d.rating || 0;

  const degrees = d.degrees?.length ? d.degrees : d.degree ? [d.degree] : [];
  const certifications = d.certifications || [];
  const clinicName = d.clinicName || 'Not available';
  const clinicAddress = d.clinicAddress || d.address || 'Not available';
  const phone = d.phone || d.phoneNumber || 'Not available';
  const college = d.college || d.university || 'Not available';
  const languages = d.languages || [];

  const formatReviewDate = (val: any) => {
    const date = toDate(val);
    if (!date) return '';
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: T.bg }}>
        <View style={pr.heroHeader}>
          <TouchableOpacity style={pr.backBtn} onPress={onClose}>
            <Ionicons name="arrow-back" size={20} color={T.ink} />
          </TouchableOpacity>
          <Text style={pr.headerTitle} numberOfLines={1}>{t('doctor_profile')}</Text>
          <TouchableOpacity 
            style={pr.shareBtn} 
            onPress={() => Share.share({ message: `Book an appointment with Dr. ${d.name} on Zeyphra Health!\n\nhttps://zeyphrahealth.com/doctor-profile?id=${d.id}` })}
          >
            <Ionicons name="share-outline" size={20} color={T.ink} />
          </TouchableOpacity>
        </View>

        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 120 }}
        >
          {loadingDoctor ? (
            <View style={{ alignItems: 'center', paddingVertical: 80 }}>
              <ActivityIndicator size="large" color={T.accent} />
              <Text style={{ marginTop: 16, color: T.inkFaint, fontSize: 14 }}>{t('loading_doctor_details')}</Text>
            </View>
          ) : (
            <>
              <View style={pr.banner}>
                <View style={pr.avatarWrap}>
                  {photoUri && !imgErr ? (
                    <Image
                      source={{ uri: photoUri }}
                      style={pr.avatarImg}
                      onError={() => setImgErr(true)}
                    />
                  ) : (
                    <View style={pr.avatarFallback}>
                      <Text style={pr.avatarInitial}>{(d.name || 'D')[0].toUpperCase()}</Text>
                    </View>
                  )}
                  <View style={pr.verifiedBadge}>
                    <Ionicons name="checkmark-circle" size={22} color="#fff" />
                  </View>
                </View>

                <Text style={pr.docName}>Dr. {d.name}</Text>
                <Text style={pr.docSpec}>{spec}</Text>
                {degrees.length > 0 && (
                  <Text style={pr.docDegrees}>{degrees.join(' · ')}</Text>
                )}

                {avgRating > 0 && (
                  <View style={pr.ratingRow}>
                    <StarRow rating={avgRating} size={15} />
                    <Text style={pr.ratingVal}>{avgRating.toFixed(1)}</Text>
                    {reviews.length > 0 && (
                      <Text style={pr.ratingCount}>({reviews.length} {t('reviews')})</Text>
                    )}
                  </View>
                )}

                <View style={pr.statsRow}>
                  <View style={pr.statItem}>
                    <Text style={pr.statNum}>{d.experience != null ? `${d.experience}+` : '—'}</Text>
                    <Text style={pr.statLabel}>{t('years_exp_lbl')}</Text>
                  </View>
                  <View style={pr.statDiv} />
                  <View style={pr.statItem}>
                    <Text style={pr.statNum}>{d.totalPatients ?? '—'}</Text>
                    <Text style={pr.statLabel}>{t('patients')}</Text>
                  </View>
                  <View style={pr.statDiv} />
                  <View style={pr.statItem}>
                    <Text style={pr.statNum}>{certifications.length > 0 ? certifications.length : degrees.length > 0 ? degrees.length : '—'}</Text>
                    <Text style={pr.statLabel}>{t('certs_lbl')}</Text>
                  </View>
                  <View style={pr.statDiv} />
                  <View style={pr.statItem}>
                    <Text style={[pr.statNum, { color: T.gold }]}>₹{fee}</Text>
                    <Text style={pr.statLabel}>{t('fee_lbl')}</Text>
                  </View>
                </View>
              </View>

              <View style={pr.tabBar}>
                {(['info', 'reviews'] as const).map((tab) => (
                  <TouchableOpacity
                    key={tab}
                    style={[pr.tab, activeTab === tab && pr.tabActive]}
                    onPress={() => setActiveTab(tab)}
                    activeOpacity={0.75}
                  >
                    <Text style={[pr.tabTxt, activeTab === tab && pr.tabTxtActive]}>
                      {tab === 'info' ? t('about_and_info') : `${t('reviews')}${reviews.length > 0 ? ` (${reviews.length})` : ''}`}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {activeTab === 'info' && (
                <View style={pr.tabContent}>
                  {(d.bio || d.about) && (
                    <View style={pr.card}>
                      <Text style={pr.cardTitle}>{t('about_title')}</Text>
                      <Text style={pr.bioText}>{d.bio || d.about}</Text>
                    </View>
                  )}

                  <View style={pr.card}>
                    <Text style={pr.cardTitle}>{t('clinic_contact_title')}</Text>
                    <InfoRow icon="business-outline" label={t('clinic_name')} value={clinicName} color="#1A6BA0" />
                    <InfoRow icon="location-outline" label={t('clinic_address')} value={clinicAddress} color="#C0392B" />
                    <InfoRow icon="call-outline" label={t('phone')} value={phone} color="#27AE60" />
                    {d.email && <InfoRow icon="mail-outline" label={t('email')} value={d.email} color="#7C3AED" />}
                  </View>

                  <View style={pr.card}>
                    <Text style={pr.cardTitle}>{t('education')}</Text>
                    <InfoRow icon="school-outline" label={t('college_university')} value={college} color={T.accentMid} />
                    <View style={pr.infoRow}>
                      <View style={[pr.infoIcon, { backgroundColor: T.goldFaint }]}>
                        <Ionicons name="ribbon-outline" size={15} color={T.gold} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={pr.infoLabel}>{t('degrees')}</Text>
                        {degrees.length > 0 ? (
                          degrees.map((deg, i) => (
                            <View key={i} style={pr.tagChip}>
                              <Text style={pr.tagText}>{deg}</Text>
                            </View>
                          ))
                        ) : (
                          <Text style={[pr.infoValue, { color: T.inkFaint, fontStyle: 'italic' }]}>{t('not_available')}</Text>
                        )}
                      </View>
                    </View>
                  </View>

                  {certifications.length > 0 && (
                    <View style={pr.card}>
                      <Text style={pr.cardTitle}>{t('certifications')}</Text>
                      {certifications.map((cert, i) => (
                        <View key={i} style={pr.certRow}>
                          <View style={pr.certIcon}>
                            <Ionicons name="checkmark-circle" size={16} color="#27AE60" />
                          </View>
                          <Text style={pr.certText}>{cert}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {((d.availableDays?.length ?? 0) > 0 || d.timings) && (
                    <View style={pr.card}>
                      <Text style={pr.cardTitle}>{t('availability')}</Text>
                      {(d.availableDays?.length ?? 0) > 0 && (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                          {DAYS.map((day) => {
                            const on = d.availableDays!.some((ad) => ad.toLowerCase().startsWith(day.toLowerCase()));
                            return (
                              <View key={day} style={[pr.dayPill, on && pr.dayPillOn]}>
                                <Text style={[pr.dayPillTxt, on && pr.dayPillTxtOn]}>{day}</Text>
                              </View>
                            );
                          })}
                        </View>
                      )}
                      {d.timings && <InfoRow icon="time-outline" label="Timings" value={d.timings} color={T.green} />}
                    </View>
                  )}

                  {languages.length > 0 && (
                    <View style={pr.card}>
                      <Text style={pr.cardTitle}>{t('languages_spoken')}</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {languages.map((lang, i) => (
                          <View key={i} style={[pr.tagChip, { backgroundColor: T.greenFaint }]}>
                            <Text style={[pr.tagText, { color: T.green }]}>{lang}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}
                </View>
              )}

              {activeTab === 'reviews' && (
                <View style={pr.tabContent}>
                  {loadingReviews ? (
                    <View style={{ alignItems: 'center', paddingVertical: 50 }}>
                      <ActivityIndicator color={T.accent} />
                      <Text style={{ marginTop: 12, color: T.inkFaint, fontSize: 13 }}>{t('loading_reviews')}</Text>
                    </View>
                  ) : reviews.length === 0 ? (
                    <View style={pr.emptyReviews}>
                      <Text style={{ fontSize: 36 }}>💬</Text>
                      <Text style={pr.emptyTitle}>{t('no_reviews_yet')}</Text>
                      <Text style={pr.emptySub}>{t('be_first_share_experience')} {d.name}</Text>
                    </View>
                  ) : (
                    <>
                      {avgRating > 0 && (
                        <View style={pr.ratingCard}>
                          <View style={{ alignItems: 'center', marginRight: 20 }}>
                            <Text style={pr.bigRating}>{avgRating.toFixed(1)}</Text>
                            <StarRow rating={avgRating} size={14} />
                            <Text style={{ fontSize: 12, color: T.inkFaint, marginTop: 4 }}>{reviews.length} {t('reviews')}</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            {[5, 4, 3, 2, 1].map((star) => {
                              const count = reviews.filter((r) => Math.round(r.rating || 0) === star).length;
                              const pct = reviews.length > 0 ? count / reviews.length : 0;
                              return (
                                <View key={star} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                                  <Text style={{ fontSize: 11, color: T.inkFaint, width: 10 }}>{star}</Text>
                                  <Ionicons name="star" size={10} color={T.gold} />
                                  <View style={pr.ratingBarBg}>
                                    <View style={[pr.ratingBarFill, { width: `${pct * 100}%` }]} />
                                  </View>
                                  <Text style={{ fontSize: 11, color: T.inkFaint, width: 16 }}>{count}</Text>
                                </View>
                              );
                            })}
                          </View>
                        </View>
                      )}

                      {reviews.map((review) => {
                        const reviewText = review.comment || review.review || review.text || '';
                        const reviewerName = review.userName || t('anonymous_patient');
                        const reviewerPhoto = review.userPhoto;
                        const rating = review.rating || 0;
                        const dateStr = formatReviewDate(review.createdAt || review.date);
                        const [photoErr, setPhotoErr] = useState(false);

                        return (
                          <View key={review.id} style={pr.reviewCard}>
                            <View style={pr.reviewHeader}>
                              {reviewerPhoto && !photoErr ? (
                                <Image
                                  source={{ uri: reviewerPhoto }}
                                  style={pr.reviewerAvatar}
                                  onError={() => setPhotoErr(true)}
                                />
                              ) : (
                                <View style={pr.reviewerAvatarFallback}>
                                  <Text style={pr.reviewerInitial}>{reviewerName[0].toUpperCase()}</Text>
                                </View>
                              )}
                              <View style={{ flex: 1, marginLeft: 12 }}>
                                <Text style={pr.reviewerName}>{reviewerName}</Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                                  {rating > 0 && <StarRow rating={rating} size={11} />}
                                  {dateStr && <Text style={pr.reviewDate}>{dateStr}</Text>}
                                </View>
                              </View>
                              {rating > 0 && (
                                <View style={pr.ratingBadge}>
                                  <Text style={pr.ratingBadgeTxt}>{rating.toFixed(1)}</Text>
                                </View>
                              )}
                            </View>
                            {reviewText.length > 0 && <Text style={pr.reviewText}>{reviewText}</Text>}
                          </View>
                        );
                      })}
                    </>
                  )}
                </View>
              )}
            </>
          )}
        </ScrollView>

        <View style={pr.footer}>
          <View style={{ flex: 1 }}>
            <Text style={pr.footerFeeLabel}>{t('consultation_fee')}</Text>
            <Text style={pr.footerFee}>₹{fee}</Text>
          </View>
          <TouchableOpacity
            style={[pr.bookBtn, (d.online === false || d.isOnline === false) && { backgroundColor: T.surfaceAlt }]}
            onPress={() => { onClose(); setTimeout(() => onBook(d), 150); }}
            activeOpacity={0.85}
            disabled={d.online === false || d.isOnline === false}
          >
            {d.online !== false && d.isOnline !== false && <Ionicons name="calendar-outline" size={18} color="#fff" />}
            <Text style={[pr.bookBtnTxt, (d.online === false || d.isOnline === false) && { color: T.inkFaint }]}>
              {d.online === false || d.isOnline === false ? t('currently_offline') : t('book_appointment')}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

// ─── Search Modal ─────────────────────────────────────────────────────────────

function SearchModal({ visible, onClose, onSelect, initialQuery = '' }: {
  visible: boolean; onClose: () => void; onSelect: (d: Doctor) => void; initialQuery?: string;
}) {
  const { t } = useLanguage();
  const [q, setQ] = useState(initialQuery);
  const [all, setAll] = useState<Doctor[]>([]);
  const [results, setResults] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(false);
  const unsubRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (visible) {
      setQ(initialQuery);
      setLoading(true);
      unsubRef.current = onSnapshot(collection(db, 'doctors'), (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Doctor));
        setAll(list); setResults(list); setLoading(false);
      });
    } else {
      setQ(''); setAll([]); setResults([]);
      if (unsubRef.current) unsubRef.current();
    }
    return () => {
      if (unsubRef.current) unsubRef.current();
    };
  }, [visible]);

  useEffect(() => {
    const qLower = q.trim().toLowerCase();
    if (!qLower) { setResults(all); return; }
    
    const aliases: Record<string, string[]> = {
      'derma': ['dermatologist', 'dermatology', 'skin'],
      'neuro': ['neurologist', 'neurology', 'brain'],
      'cardio': ['cardiologist', 'cardiology', 'heart'],
      'ortho': ['orthopedic', 'orthopedics', 'bone'],
      'pedia': ['pediatrician', 'pediatrics', 'child'],
      'denti': ['dentist', 'dental', 'teeth'],
    };

    setResults(all.filter((d) => {
      const str = [d.name, d.specialization, d.specialty, d.category, d.degree].join(' ').toLowerCase();
      if (str.includes(qLower)) return true;
      for (const [key, vals] of Object.entries(aliases)) {
        if (qLower.includes(key) && vals.some(v => str.includes(v))) return true;
      }
      return false;
    }));
  }, [q, all]);

  return (
    <Modal visible={visible} animationType="fade" transparent={true} onRequestClose={onClose}>
      <BlurView intensity={100} tint="dark" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)' }}>
        <SafeAreaView style={{ flex: 1 }}>
          <View style={ss.headerBlur}>
            <TouchableOpacity onPress={onClose} style={ss.backBtn}>
              <Ionicons name="arrow-down" size={24} color={T.ink} />
            </TouchableOpacity>
            <View style={ss.inputWrapBlur}>
              <Ionicons name="search" size={20} color={T.accent} />
              <TextInput style={ss.inputBig} value={q} onChangeText={setQ}
                placeholder={t('find_specialist_symptom')} placeholderTextColor={T.inkFaint} autoFocus />
              {q.length > 0 && <TouchableOpacity onPress={() => setQ('')}><Ionicons name="close-circle" size={20} color={T.inkFaint} /></TouchableOpacity>}
            </View>
          </View>

          {loading ? (
            <ActivityIndicator style={{ marginTop: 60 }} color={T.accent} size="large" />
          ) : (
            <ScrollView style={{ flex: 1, paddingHorizontal: 20 }} keyboardShouldPersistTaps="handled">
              <View style={ss.meta}>
                <Text style={ss.metaTxt}>{results.length} {t('specialists_found')}</Text>
                <LiveDot />
              </View>

              <View style={{ gap: 12 }}>
                {results.map((doctor) => (
                  <TouchableOpacity key={doctor.id} style={ss.cardBlur}
                    onPress={() => { onClose(); setTimeout(() => onSelect(doctor), 150); }} activeOpacity={0.7}>
                    <DoctorAvatar doctor={doctor} size={60} fs={20} />
                    <View style={{ flex: 1, marginLeft: 16 }}>
                      <Text style={ss.nameBig}>Dr. {doctor.name}</Text>
                      <Text style={ss.specBig}>{doctor.specialization || doctor.specialty || doctor.category || t('general')}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
                        {doctor.rating != null && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: T.goldFaint, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                            <Ionicons name="star" size={12} color={T.gold} />
                            <Text style={ss.statBold}>{doctor.rating}</Text>
                          </View>
                        )}
                        {doctor.experience != null && <Text style={ss.statText}>{doctor.experience} {t('yrs_exp')}</Text>}
                        <Text style={ss.statText}>₹{doctor.fees ?? 699}</Text>
                      </View>
                    </View>
                    <View style={ss.actionArr}>
                      <Ionicons name="chevron-forward" size={20} color={T.accent} />
                    </View>
                  </TouchableOpacity>
                ))}
              </View>

              {results.length === 0 && q.length > 0 && (
                <View style={{ alignItems: 'center', paddingVertical: 100 }}>
                  <Ionicons name="search-outline" size={64} color={T.borderStrong} />
                  <Text style={{ fontSize: 18, color: T.ink, marginTop: 20, fontWeight: '700' }}>{t('no_specialists_found')}</Text>
                  <Text style={{ fontSize: 14, color: T.inkMid, marginTop: 8 }}>{t('try_different_symptom')}</Text>
                </View>
              )}
              <View style={{ height: 100 }} />
            </ScrollView>
          )}
        </SafeAreaView>
      </BlurView>
    </Modal>
  );
}

// ─── Doctor Profile Sheet (Quick View) ───────────────────────────────────────

function DoctorSheet({ doctor, visible, onClose, onBook, onViewProfile }: {
  doctor: Doctor | null; visible: boolean; onClose: () => void;
  onBook: (d: Doctor) => void; onViewProfile: (d: Doctor) => void;
}) {
  const { t } = useLanguage();
  if (!doctor) return null;
  const fee  = doctor.fees ?? 699;
  const spec = doctor.specialization || doctor.specialty || doctor.category || 'General';

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={sh.overlay} onPress={onClose} />
      <View style={sh.sheet}>
        <View style={sh.pill} />
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={sh.hero}>
            <DoctorAvatar doctor={doctor} size={80} fs={28} />
            <View style={{ flex: 1, marginLeft: 16 }}>
              <Text style={sh.heroName}>Dr. {doctor.name}</Text>
              <Text style={sh.heroSpec}>{spec}</Text>
              {doctor.degree && <Text style={sh.heroDeg}>{doctor.degree}</Text>}
            </View>
          </View>

          <View style={sh.statsRow}>
            {[
              { icon: 'star',   val: doctor.rating ?? '—',                          label: t('rating'),   color: T.gold },
              { icon: 'people', val: doctor.totalPatients ?? '—',                   label: t('patients'), color: T.accentMid },
              { icon: 'time',   val: doctor.experience != null ? `${doctor.experience}y` : '—', label: t('exp'), color: T.green },
            ].map((s, i) => (
              <React.Fragment key={s.label}>
                {i > 0 && <View style={sh.statSep} />}
                <View style={sh.stat}>
                  <Ionicons name={s.icon as any} size={18} color={s.color} />
                  <Text style={sh.statVal}>{s.val}</Text>
                  <Text style={sh.statLbl}>{s.label}</Text>
                </View>
              </React.Fragment>
            ))}
          </View>

          <View style={sh.feeRow}>
            <View>
              <Text style={sh.feeLbl}>{t('consultation_fee')}</Text>
              {!doctor.fees && <Text style={sh.feeNote}>{t('default_rate_applied')}</Text>}
            </View>
            <Text style={sh.feeAmt}>₹{fee}</Text>
          </View>

          {((doctor.availableDays?.length ?? 0) > 0 || doctor.timings) && (
            <View style={sh.section}>
              <Text style={sh.secTitle}>{t('availability')}</Text>
              {(doctor.availableDays?.length ?? 0) > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  {DAYS.map((d) => {
                    const on = doctor.availableDays!.some((day) => day.toLowerCase().startsWith(d.toLowerCase()));
                    return (
                      <View key={d} style={[sh.dayChip, on && sh.dayChipOn]}>
                        <Text style={[sh.dayTxt, on && sh.dayTxtOn]}>{d}</Text>
                      </View>
                    );
                  })}
                </View>
              )}
              {doctor.timings && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="time-outline" size={13} color={T.inkFaint} />
                  <Text style={{ fontSize: 13, color: T.inkMid }}>{doctor.timings}</Text>
                </View>
              )}
            </View>
          )}

          {doctor.category && (
            <View style={sh.section}>
              <Text style={sh.secTitle}>{t('category')}</Text>
              <View style={{ alignSelf: 'flex-start', backgroundColor: T.accentFaint, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: T.accentMid }}>{doctor.category}</Text>
              </View>
            </View>
          )}

          {(doctor.bio || doctor.about) && (
            <View style={sh.section}>
              <Text style={sh.secTitle}>{t('about')}</Text>
              <Text style={{ fontSize: 14, color: T.inkMid, lineHeight: 21 }}>{doctor.bio || doctor.about}</Text>
            </View>
          )}

          <TouchableOpacity
            style={sh.viewProfileBtn}
            onPress={() => { onClose(); setTimeout(() => onViewProfile(doctor), 300); }}
            activeOpacity={0.8}
          >
            <Ionicons name="person-outline" size={16} color={T.accentMid} />
            <Text style={sh.viewProfileTxt}>{t('view_full_profile')}</Text>
            <Ionicons name="chevron-forward" size={14} color={T.accentMid} />
          </TouchableOpacity>

          <View style={{ height: 20 }} />
        </ScrollView>

        <View style={sh.footer}>
          <TouchableOpacity 
            style={[sh.bookBtn, (doctor.online === false || doctor.isOnline === false) && { backgroundColor: T.surfaceAlt }]} 
            onPress={() => onBook(doctor)} 
            activeOpacity={0.85}
            disabled={doctor.online === false || doctor.isOnline === false}
          >
            <Text style={[sh.bookBtnTxt, (doctor.online === false || doctor.isOnline === false) && { color: T.inkFaint }]}>
              {doctor.online === false || doctor.isOnline === false ? t('currently_offline') : t('book_appointment')}
            </Text>
            {doctor.online !== false && doctor.isOnline !== false && <Text style={sh.bookBtnFee}>₹{fee}</Text>}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── Booking Flow ─────────────────────────────────────────────────────────────

function BookingFlow({ doctor, visible, onClose, userData, userId, onSuccess }: {
  doctor: Doctor | null; visible: boolean; onClose: () => void;
  userData: any; userId: string; onSuccess: () => void;
}) {
  const { t } = useLanguage();
  const [step, setStep]             = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [queueCount, setQueueCount] = useState<number | null>(null);
  const [checkingQ, setCheckingQ]   = useState(false);
  const qUnsubRef = useRef<(() => void) | null>(null);

  const [form, setForm] = useState<BookingForm>({
    selectedDate: null, selectedDay: '', selectedTime: '',
    patientName: '', patientAge: '', symptoms: '',
    existingConditions: '', notes: '', paymentMethod: null,
  });

  const baseFee = doctor?.fees ?? 699;
  const extra   = 25;
  const total   = baseFee + extra;
  const dates   = getNext14Days();

  const availableSlots = useMemo(() => {
    if (!doctor || !doctor.timings) return TIME_SLOTS;
    try {
      const match = doctor.timings.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
      if (match) {
        let startH = parseInt(match[1]);
        let startM = parseInt(match[2] || '0');
        let startAmPm = (match[3] || '').toUpperCase();
        let endH = parseInt(match[4]);
        let endM = parseInt(match[5] || '0');
        let endAmPm = (match[6] || '').toUpperCase();

        if (!startAmPm && !endAmPm) { startAmPm = 'AM'; endAmPm = 'PM'; }
        else if (!startAmPm) startAmPm = endAmPm === 'PM' && startH < 12 ? 'AM' : endAmPm;
        else if (!endAmPm) endAmPm = startAmPm === 'AM' && endH < 12 ? 'PM' : startAmPm;

        if (startAmPm === 'PM' && startH < 12) startH += 12;
        if (startAmPm === 'AM' && startH === 12) startH = 0;
        if (endAmPm === 'PM' && endH < 12) endH += 12;
        if (endAmPm === 'AM' && endH === 12) endH = 0;

        if (endH < startH) endH += 24;

        const slots = [];
        let curH = startH;
        let curM = startM;

        const now = new Date();
        const isToday = form.selectedDate && form.selectedDate.toDateString() === now.toDateString();
        const currentH = now.getHours();
        const currentM = now.getMinutes();

        let iters = 0;
        while (curH < endH || (curH === endH && curM < endM)) {
          iters++;
          let nextM = curM + 30;
          let nextH = curH;
          if (nextM >= 60) { nextM -= 60; nextH += 1; }
          if (nextH > endH || (nextH === endH && nextM > endM)) { nextH = endH; nextM = endM; }

          const isPast = isToday && (curH < currentH || (curH === currentH && curM <= currentM));

          if (!isPast) {
            const formatH = (h: number) => {
              let h12 = h % 24;
              const ap = h12 >= 12 ? 'PM' : 'AM';
              h12 = h12 % 12 || 12;
              return { h12, ap };
            };

            const sFmt = formatH(curH);
            const eFmt = formatH(nextH);
            const startStr = `${sFmt.h12.toString().padStart(2, '0')}:${curM.toString().padStart(2, '0')} ${sFmt.ap}`;
            const endStr = `${eFmt.h12.toString().padStart(2, '0')}:${nextM.toString().padStart(2, '0')} ${eFmt.ap}`;

            const period = curH < 12 ? 'Morning' : curH < 17 ? 'Afternoon' : curH < 20 ? 'Evening' : 'Night';
            const icon = curH < 12 ? 'sunny-outline' : curH < 17 ? 'partly-sunny-outline' : curH < 20 ? 'cloudy-outline' : 'moon-outline';

            slots.push({ id: `${startStr} - ${endStr}`, label: `${startStr} - ${endStr}`, period, icon });
          }
          curH = nextH; curM = nextM;
          if (iters > 48) break;
        }
        if (slots.length > 0) return slots;
        if (isToday) return [];
      }
    } catch (e) {
      console.log('Error parsing timings', e);
    }
    return [{ id: 'custom_timing', label: doctor.timings, period: 'Availability', icon: 'time-outline' }];
  }, [doctor, form.selectedDate]);

  useEffect(() => {
    if (visible) {
      setStep(1); setQueueCount(null);
      setForm({
        selectedDate: null, selectedDay: '', selectedTime: '',
        patientName: userData?.name || '', patientAge: userData?.age?.toString() || '',
        symptoms: '', existingConditions: '', notes: '', paymentMethod: null,
      });
    }
    return () => {
      if (qUnsubRef.current) qUnsubRef.current();
    };
  }, [visible, userData]);

  const listenQueue = useCallback((date: Date) => {
    if (!doctor) return;
    if (qUnsubRef.current) qUnsubRef.current();
    setCheckingQ(true);
    const dateStr = date.toISOString().split('T')[0];
    qUnsubRef.current = onSnapshot(
      query(collection(db, 'bookings'), where('doctorId', '==', doctor.id), where('appointmentDateStr', '==', dateStr)),
      (snap) => { setQueueCount(snap.size); setCheckingQ(false); },
      () => { setQueueCount(null); setCheckingQ(false); }
    );
  }, [doctor]);

  const selectDate = useCallback((d: Date) => {
    setForm((f) => ({ ...f, selectedDate: d, selectedDay: FULL_DAYS[d.getDay()], selectedTime: '' }));
    listenQueue(d);
  }, [listenQueue]);

  const isDayOk = useCallback((date: Date) => {
    if (!doctor?.availableDays?.length) return true;
    const dn = FULL_DAYS[date.getDay()];
    return doctor.availableDays.some((d) => d.toLowerCase().startsWith(dn.toLowerCase().slice(0, 3)));
  }, [doctor]);

  const canNext = useCallback(() => {
    if (step === 1) return !!(form.selectedDate && form.selectedTime);
    if (step === 2) return !!(form.patientName && form.patientAge && form.symptoms);
    if (step === 3) return form.paymentMethod === 'cash';
    return false;
  }, [step, form.selectedDate, form.selectedTime, form.patientName, form.patientAge, form.symptoms, form.paymentMethod]);

  const handleConfirm = async () => {
    if (!doctor || !form.selectedDate) return;
    setSubmitting(true);
    try {
      const dateStr = form.selectedDate.toISOString().split('T')[0];
      const qPos    = (queueCount ?? 0) + 1;

      await addDoc(collection(db, 'bookings'), {
        doctorId: doctor.id, doctorName: doctor.name,
        doctorSpecialty: doctor.specialization || doctor.specialty || doctor.category || 'General',
        doctorPhoto: doctor.photoURL || doctor.profilePic || '',
        userId, userName: userData?.name || '',
        userPhone: userData?.phone || '', userEmail: userData?.email || '',
        patientName: form.patientName, patientAge: parseInt(form.patientAge) || 0,
        symptoms: form.symptoms, existingConditions: form.existingConditions, notes: form.notes,
        appointmentDate: Timestamp.fromDate(form.selectedDate),
        appointmentDateStr: dateStr, appointmentDay: form.selectedDay,
        appointmentTimeSlot: form.selectedTime,
        queueNumber: qPos, paymentMethod: 'cash_on_counter',
        consultationFee: baseFee, extraCharge: extra, totalAmount: total,
        paymentStatus: 'pending', status: 'pending', confirmedByDoctor: false,
        createdAt: Timestamp.now(),
      });

      try { await updateDoc(doc(db, 'doctors', doctor.id), { totalPatients: increment(1) }); } catch (_) {}

      setSubmitting(false);
      onSuccess();
      Alert.alert(
        t('booking_submitted'),
        `${form.selectedDate.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}\nQueue #${qPos} · ₹${total}\n\n${t('awaiting_confirmation')}`,
        [{ text: 'OK', onPress: onClose }]
      );
    } catch (e: any) { setSubmitting(false); Alert.alert(t('failed'), e.message || t('something_went_wrong')); }
  };

  if (!doctor) return null;
  const STEP_LABELS = [t('date_and_time'), t('patient_info'), t('payment')];

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={sh.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
        <View style={[sh.sheet, { maxHeight: SCREEN_HEIGHT * 0.94 }]}>
          <View style={sh.pill} />

          <View style={bk.stepHead}>
            <TouchableOpacity onPress={step === 1 ? onClose : () => setStep(step - 1)} style={bk.stepBack}>
              <Ionicons name={step === 1 ? 'close' : 'arrow-back'} size={20} color={T.ink} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={bk.stepTitle}>{STEP_LABELS[step - 1]}</Text>
              <Text style={bk.stepSub}>{t('step')} {step}/3  ·  Dr. {doctor.name}</Text>
            </View>
          </View>

          <View style={bk.prog}>
            {[1, 2, 3].map((s) => (
              <View key={s} style={[bk.progSeg, s <= step && bk.progSegOn]} />
            ))}
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

            {step === 1 && (
              <View style={bk.body}>
                <Text style={bk.lbl}>{t('choose_a_date')}</Text>
                <Text style={bk.hint}>{doctor.availableDays?.length ? `${t('available')}: ${doctor.availableDays.join(', ')}` : t('all_days_available')}</Text>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20 }}>
                  <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 4 }}>
                    {dates.map((date, i) => {
                      const ok  = isDayOk(date);
                      const sel = form.selectedDate?.toDateString() === date.toDateString();
                      return (
                        <TouchableOpacity key={i}
                          style={[bk.dateChip, sel && bk.dateChipSel, !ok && bk.dateChipOff]}
                          onPress={() => ok && selectDate(date)} disabled={!ok} activeOpacity={0.7}>
                          <Text style={[bk.dcDay, sel && bk.dcSelTxt, !ok && bk.dcOffTxt]}>{DAYS[date.getDay()]}</Text>
                          <Text style={[bk.dcNum, sel && bk.dcSelTxt, !ok && bk.dcOffTxt]}>{date.getDate()}</Text>
                          <Text style={[bk.dcMon, sel && bk.dcSelTxt, !ok && bk.dcOffTxt]}>{date.toLocaleString('default', { month: 'short' })}</Text>
                          {i === 0 && !sel && <View style={bk.todayDot} />}
                          {!ok && <Text style={bk.offTxt}>{t('off')}</Text>}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>

                {form.selectedDate && (
                  <View style={bk.qRow}>
                    <LiveDot />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={bk.qTitle}>{t('live_queue')}</Text>
                      {checkingQ ? <ActivityIndicator size="small" color={T.green} /> :
                        queueCount !== null && (
                          <Text style={bk.qSub}>
                            {queueCount === 0 ? t('first_patient') : `${queueCount} ${t('ahead_youll_be')}${queueCount + 1}`}
                          </Text>
                        )}
                    </View>
                  </View>
                )}

                {form.selectedDate && (
                  <>
                    <Text style={[bk.lbl, { marginTop: 20 }]}>{t('choose_a_time_slot')}</Text>
                    <View style={bk.slotGrid}>
                      {availableSlots.length > 0 ? availableSlots.map((s) => {
                        const sel = form.selectedTime === s.id;
                        return (
                          <TouchableOpacity key={s.id}
                            style={[bk.slotCard, sel && bk.slotCardSel]}
                            onPress={() => setForm((f) => ({ ...f, selectedTime: s.id }))} activeOpacity={0.7}>
                            <Ionicons name={s.icon as any} size={20} color={sel ? '#fff' : T.accentMid} />
                            <Text style={[bk.slotPeriod, sel && { color: '#fff' }]}>{s.period}</Text>
                            <Text style={[bk.slotTime, sel && { color: 'rgba(255,255,255,0.75)' }]}>{s.label}</Text>
                          </TouchableOpacity>
                        );
                      }) : (
                        <View style={{ width: '100%', paddingVertical: 20, alignItems: 'center' }}>
                          <Ionicons name="time-outline" size={32} color={T.inkFaint} style={{ marginBottom: 8 }} />
                          <Text style={{ color: T.inkMid, fontSize: 15, fontWeight: '500' }}>{t('no_slots_today')}</Text>
                          <Text style={{ color: T.inkFaint, fontSize: 13, marginTop: 4 }}>{t('please_choose_another_date')}</Text>
                        </View>
                      )}
                    </View>
                  </>
                )}
              </View>
            )}

            {step === 2 && (
              <View style={bk.body}>
                <Text style={bk.lbl}>{t('patient_information')}</Text>
                <Text style={bk.hint}>{t('helps_doctor_prepare')}</Text>

                {[
                  { key: 'patientName', label: t('full_name'),  icon: 'person-outline',   ph: 'Patient name',  kb: 'default' },
                  { key: 'patientAge',  label: t('age'),        icon: 'calendar-outline', ph: 'Age in years',  kb: 'numeric' },
                ].map((f) => (
                  <View key={f.key} style={bk.fieldWrap}>
                    <Text style={bk.fieldLbl}>{f.label}</Text>
                    <View style={bk.fieldBox}>
                      <Ionicons name={f.icon as any} size={15} color={T.inkFaint} />
                      <TextInput style={bk.fieldInput}
                        value={(form as any)[f.key]}
                        onChangeText={(v) => setForm((p) => ({ ...p, [f.key]: v }))}
                        placeholder={f.ph} placeholderTextColor={T.inkFaint}
                        keyboardType={f.kb as any} />
                    </View>
                  </View>
                ))}

                {[
                  { key: 'symptoms',          label: t('symptoms'),                      ph: 'Describe your symptoms in detail…',        h: 90 },
                  { key: 'existingConditions', label: t('existing_conditions'), ph: 'Diabetes, BP, heart disease, allergies…',  h: 65 },
                  { key: 'notes',             label: t('additional_notes'),                ph: 'Anything else the doctor should know…',    h: 55 },
                ].map((f) => (
                  <View key={f.key} style={bk.fieldWrap}>
                    <Text style={bk.fieldLbl}>{f.label}</Text>
                    <View style={[bk.fieldBox, { height: 'auto', alignItems: 'flex-start' }]}>
                      <TextInput style={[bk.fieldInput, { textAlignVertical: 'top', minHeight: f.h }]}
                        value={(form as any)[f.key]}
                        onChangeText={(v) => setForm((p) => ({ ...p, [f.key]: v }))}
                        placeholder={f.ph} placeholderTextColor={T.inkFaint} multiline />
                    </View>
                  </View>
                ))}
              </View>
            )}

            {step === 3 && (
              <View style={bk.body}>
                <Text style={bk.lbl}>{t('review_and_pay')}</Text>

                <View style={bk.summary}>
                  {[
                    { k: t('doctorRow'),  v: `Dr. ${doctor.name}` },
                    { k: t('dateRow'),    v: form.selectedDate?.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) ?? '' },
                    { k: t('timeRow'),    v: availableSlots.find((t) => t.id === form.selectedTime)?.label ?? form.selectedTime },
                    { k: t('patientRow'), v: `${form.patientName}, ${form.patientAge} yrs` },
                    { k: t('queueRow'),   v: `#${(queueCount ?? 0) + 1}` },
                  ].map((r) => (
                    <View key={r.k} style={bk.sumRow}>
                      <Text style={bk.sumKey}>{r.k}</Text>
                      <Text style={bk.sumVal}>{r.v}</Text>
                    </View>
                  ))}
                  <View style={bk.sumLine} />
                  <View style={bk.sumRow}><Text style={bk.sumKey}>{t('consultation')}</Text><Text style={bk.sumVal}>₹{baseFee}</Text></View>
                  <View style={bk.sumRow}><Text style={bk.sumKey}>{t('cash_handling')}</Text><Text style={[bk.sumVal, { color: T.gold }]}>+₹{extra}</Text></View>
                  <View style={[bk.sumRow, { marginTop: 10 }]}>
                    <Text style={[bk.sumKey, { fontWeight: '800', color: T.ink, fontSize: 15 }]}>{t('total')}</Text>
                    <Text style={{ fontSize: 20, fontWeight: '900', color: T.accent }}>₹{total}</Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={[bk.payOpt, form.paymentMethod === 'cash' && bk.payOptSel]}
                  onPress={() => setForm((f) => ({ ...f, paymentMethod: 'cash' }))} activeOpacity={0.8}>
                  <View style={[bk.payIcon, form.paymentMethod === 'cash' && { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
                    <Ionicons name="cash-outline" size={22} color={form.paymentMethod === 'cash' ? '#fff' : T.accentMid} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 14 }}>
                    <Text style={[bk.payTitle, form.paymentMethod === 'cash' && { color: '#fff' }]}>{t('cash_on_counter')}</Text>
                    <Text style={[bk.paySub, form.paymentMethod === 'cash' && { color: 'rgba(255,255,255,0.7)' }]}>{t('pay_at_clinic').replace('{amount}', total.toString())}</Text>
                  </View>
                  <View style={[bk.radio, form.paymentMethod === 'cash' && bk.radioOn]}>
                    {form.paymentMethod === 'cash' && <View style={bk.radioDot} />}
                  </View>
                </TouchableOpacity>

                <View style={[bk.payOpt, { opacity: 0.4 }]}>
                  <View style={bk.payIcon}><Ionicons name="phone-portrait-outline" size={22} color={T.inkFaint} /></View>
                  <View style={{ flex: 1, marginLeft: 14 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={bk.payTitle}>{t('upi_online')}</Text>
                      <View style={bk.comingSoon}><Text style={bk.comingSoonTxt}>{t('soon')}</Text></View>
                    </View>
                    <Text style={bk.paySub}>{t('currently_unavailable')}</Text>
                  </View>
                  <Ionicons name="lock-closed-outline" size={14} color={T.inkFaint} />
                </View>

                <View style={bk.noteRow}>
                  <Ionicons name="information-circle-outline" size={14} color={T.accentMid} />
                  <Text style={bk.noteTxt}>{t('booking_pending_note')}</Text>
                </View>
              </View>
            )}

            <View style={{ height: 24 }} />
          </ScrollView>

          <View style={sh.footer}>
            <TouchableOpacity
              style={[sh.bookBtn, !canNext() && { opacity: 0.3 }]}
              onPress={step < 3 ? () => setStep(step + 1) : handleConfirm}
              disabled={!canNext() || submitting} activeOpacity={0.85}>
              {submitting ? <ActivityIndicator color="#fff" /> : (
                <>
                  <Text style={sh.bookBtnTxt}>{step < 3 ? t('continue_btn') : t('confirm_booking')}</Text>
                  {step === 3
                    ? <Text style={sh.bookBtnFee}>₹{total}</Text>
                    : <Ionicons name="arrow-forward" size={16} color="#fff" />}
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function Home() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const router   = useRouter();

  const [userData, setUserData]             = useState<any>(null);
  const [doctors, setDoctors]               = useState<Doctor[]>([]);
  const [recentBookings, setRecentBookings] = useState<Booking[]>([]);
  const [loading, setLoading]               = useState(true);
  const [doctorPatientCounts, setDoctorPatientCounts] = useState<Record<string, number>>({});

  const [selectedDoctor, setSelectedDoctor]   = useState<Doctor | null>(null);
  const [sheetVisible, setSheetVisible]       = useState(false);
  const [bookVisible, setBookVisible]         = useState(false);
  const [searchVisible, setSearchVisible]     = useState(false);
  const [searchQuery, setSearchQuery]         = useState('');
  const [profileVisible, setProfileVisible]   = useState(false);

  const [toast, setToast] = useState<ToastConfig | null>(null);
  const showToast = useCallback((config: ToastConfig) => { setToast(null); setTimeout(() => setToast(config), 50); }, []);

  const doctorUnsubRef        = useRef<(() => void) | null>(null);
  const bookingUnsubRef       = useRef<(() => void) | null>(null);
  const bookingStatusRef      = useRef<Record<string, string>>({});
  const patientCountUnsubRef  = useRef<(() => void) | null>(null);

  const setupListeners = useCallback(async () => {
    if (!user?.uid) return;

    await registerForPushNotifications(user.uid);

    const snap = await getDoc(doc(db, 'users', user.uid));
    if (snap.exists()) setUserData(snap.data());

    if (doctorUnsubRef.current) doctorUnsubRef.current();
    doctorUnsubRef.current = onSnapshot(
      query(collection(db, 'doctors'), limit(50)),
      (s) => {
        const mapped = s.docs.map((d) => ({ id: d.id, ...d.data() } as Doctor));
        mapped.sort((a, b) => {
          const rA = a.rating || 0; const rB = b.rating || 0;
          if (rA !== rB) return rB - rA;
          const pA = a.totalPatients || 0; const pB = b.totalPatients || 0;
          return pB - pA;
        });
        setDoctors(mapped.slice(0, 5));
        setLoading(false);
      },
      () => setLoading(false)
    );

    if (patientCountUnsubRef.current) patientCountUnsubRef.current();
    patientCountUnsubRef.current = onSnapshot(
      query(collection(db, 'bookings'), where('status', 'in', ['confirmed', 'completed', 'pending'])),
      (s) => {
        const counts: Record<string, number> = {};
        s.docs.forEach((d) => {
          const doctorId = d.data().doctorId;
          if (doctorId) counts[doctorId] = (counts[doctorId] || 0) + 1;
        });
        setDoctorPatientCounts(counts);
      },
      (e) => console.error('Patient count listener error:', e)
    );

    if (bookingUnsubRef.current) bookingUnsubRef.current();
    bookingUnsubRef.current = onSnapshot(
      query(collection(db, 'bookings'), where('userId', '==', user.uid), orderBy('createdAt', 'desc'), limit(3)),
      (s) => {
        const bookings = s.docs.map((d) => ({ id: d.id, ...d.data() } as Booking));
        setRecentBookings(bookings);

        s.docChanges().forEach((change) => {
          const data      = change.doc.data();
          const id        = change.doc.id;
          const newStatus = data.status as string;
          const prevStatus = bookingStatusRef.current[id];

          if (change.type === 'added' && data.isCallback && !bookingStatusRef.current[id]) {
            const docName = data.doctorName ? `Dr. ${data.doctorName}` : 'Your doctor';
            const reason  = data.callbackReason || 'Follow-up';
            const dateHint = data.appointmentDateHint || data.appointmentDateStr || '';
            showToast({ type: 'info', message: `📞 Callback Scheduled by ${docName}`, sub: `${reason}${dateHint ? ` · ${dateHint}` : ''}` });
          }

          if (change.type === 'modified' && prevStatus && prevStatus !== newStatus) {
            const docName = data.doctorName ? `Dr. ${data.doctorName}` : 'Your appointment';
            if (newStatus === 'confirmed') {
              showToast({ type: 'success', message: '✅ Appointment Confirmed!', sub: `${docName} confirmed your booking.` });
            } else if (newStatus === 'cancelled') {
              showToast({ type: 'error', message: '❌ Booking Cancelled', sub: `${docName}'s booking was cancelled.` });
            } else if (newStatus === 'completed') {
              showToast({ type: 'info', message: '🏁 Visit Completed', sub: `Your visit with ${docName} is marked complete.` });
            } else if (newStatus === 'pending') {
              showToast({ type: 'warning', message: '⏳ Booking Pending', sub: `${docName} — awaiting confirmation.` });
            }
          }

          bookingStatusRef.current[id] = newStatus;
        });

        s.docs.forEach((d) => {
          if (!bookingStatusRef.current[d.id]) bookingStatusRef.current[d.id] = d.data().status;
        });
      },
      (e) => console.error('Bookings snapshot error:', e)
    );
  }, [user?.uid, showToast]);

  useFocusEffect(useCallback(() => {
    setupListeners();
    return () => {
      if (doctorUnsubRef.current) doctorUnsubRef.current();
      if (bookingUnsubRef.current) bookingUnsubRef.current();
      if (patientCountUnsubRef.current) patientCountUnsubRef.current();
    };
  }, [setupListeners]));

  const getGreeting = useCallback(() => {
    const h = new Date().getHours();
    if (h < 12) return t('goodMorning'); 
    if (h < 17) return t('goodAfternoon'); 
    return t('goodEvening');
  }, [t]);

  const specialties = [
    { id: 'cardiology',  name: 'Cardiology', icon: 'heart',   image: 'https://images.unsplash.com/photo-1530497610245-94d3c16cda28?q=80&w=400&auto=format&fit=crop' },
    { id: 'dental',      name: 'Dental',     icon: 'happy',   image: 'https://images.unsplash.com/photo-1606811841689-23dfddce3e95?q=80&w=400&auto=format&fit=crop' },
    { id: 'neurology',   name: 'Neurology',  icon: 'pulse',   image: 'https://images.unsplash.com/photo-1559757175-5700dde675bc?q=80&w=400&auto=format&fit=crop' },
    { id: 'pediatrics',  name: 'Pediatrics', icon: 'people',  image: 'https://images.unsplash.com/photo-1581595220892-b0739db3ba8c?q=80&w=400&auto=format&fit=crop' },
    { id: 'orthopedics', name: 'Orthopedics',icon: 'body',    image: 'https://images.unsplash.com/photo-1583324113626-70df0f4deaab?q=80&w=400&auto=format&fit=crop' },
    { id: 'general',     name: 'General',    icon: 'medical', image: 'https://images.unsplash.com/photo-1505751172876-fa1923c5c528?q=80&w=400&auto=format&fit=crop' },
    { id: 'dermatology', name: 'Dermatology',icon: 'leaf',    image: 'https://images.unsplash.com/photo-1616335964860-ae5dfcc2cb5a?q=80&w=400&auto=format&fit=crop' },
    { id: 'eye',         name: 'Eye Care',   icon: 'eye',     image: 'https://images.unsplash.com/photo-1512822003881-22fb14b184f4?q=80&w=400&auto=format&fit=crop' },
  ];

  const displayName = userData?.name || user?.displayName || 'there';

  const openProfile = useCallback((doctor: Doctor) => {
    setSelectedDoctor(doctor);
    setProfileVisible(true);
  }, []);

  return (
    <SafeAreaView style={s.root}>
      <View style={{ flex: 1 }}>
        <ScrollView style={s.scroll} showsVerticalScrollIndicator={false}>
          <View style={s.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <TouchableOpacity style={s.avatarWrap} onPress={() => router.push('/(user)/profile')} activeOpacity={0.8}>
                <Text style={s.avatarInitTitle}>{displayName[0]?.toUpperCase()}</Text>
              </TouchableOpacity>
              <View>
                <Text style={s.greet}>{getGreeting()}</Text>
                <Text style={s.name}>{displayName} 👋</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <LiveDot />
            </View>
          </View>

          <TouchableOpacity style={s.searchWrap} onPress={() => setSearchVisible(true)} activeOpacity={0.9}>
            <BlurView intensity={40} tint="dark" style={s.searchBarBlur}>
              <View style={s.searchIconWrap}>
                <Ionicons name="search" size={18} color={T.accent} />
              </View>
              <Text style={s.searchPH}>{t('searchDoctors')}</Text>
              <View style={s.searchPill}><Text style={s.searchPillTxt}>GO</Text></View>
            </BlurView>
          </TouchableOpacity>

          <View style={s.heroGrid}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.heroCardsScroll} snapToInterval={SCREEN_WIDTH - 32} decelerationRate="fast">
              
              {/* Find Specialist Card */}
              <TouchableOpacity style={s.heroCardLgBase} onPress={() => { setSearchQuery(''); setSearchVisible(true); }} activeOpacity={0.9}>
                <Image source={{ uri: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?q=80&w=800&auto=format&fit=crop' }} style={s.heroImg} />
                <View style={[s.heroGrad, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
                <View style={s.heroContentBase}>
                  <View style={s.heroIconWrap}><Ionicons name="search" size={24} color={T.accent} /></View>
                  <View style={{ flex: 1, marginLeft: 16 }}>
                    <Text style={s.heroTitleLg}>{t('findSpecialist')}</Text>
                    <Text style={s.heroSubLg}>{t('bookInstant')}</Text>
                  </View>
                  <Ionicons name="arrow-forward-circle" size={32} color="#fff" style={{ opacity: 0.8 }} />
                </View>
              </TouchableOpacity>

              {/* Buy Medicines Card */}
              <TouchableOpacity style={s.heroCardLgBase} onPress={() => router.push('/(user)/medicines')} activeOpacity={0.9}>
                <Image source={{ uri: 'https://images.unsplash.com/photo-1584308666744-24d5e4708170?q=80&w=800&auto=format&fit=crop' }} style={s.heroImg} />
                <View style={[s.heroGrad, { backgroundColor: 'rgba(0,0,0,0.5)' }]} />
                <View style={s.heroContentBase}>
                  <View style={s.heroIconWrap}><Ionicons name="medical" size={24} color={T.green} /></View>
                  <View style={{ flex: 1, marginLeft: 16 }}>
                    <Text style={s.heroTitleLg}>{t('buyMedicines')}</Text>
                    <Text style={s.heroSubLg}>{t('deliveryIn45')}</Text>
                  </View>
                  <Ionicons name="arrow-forward-circle" size={32} color="#fff" style={{ opacity: 0.8 }} />
                </View>
              </TouchableOpacity>

            </ScrollView>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.heroRowScroll}>
              <TouchableOpacity style={s.heroCardSm} onPress={() => router.push('/(user)/bookings')} activeOpacity={0.9}>
                <Image source={{ uri: 'https://images.unsplash.com/photo-1506784983877-45594efa4cbe?q=80&w=600&auto=format&fit=crop' }} style={s.heroImg} />
                <View style={[s.heroGrad, { backgroundColor: 'rgba(167, 139, 250, 0.4)' }]} />
                <View style={s.heroContentSm}>
                  <Ionicons name="calendar-outline" size={22} color="#fff" style={{ marginBottom: 6 }} />
                  <Text style={s.heroTitleSm}>{t('myBookings')}</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity style={s.heroCardSm} onPress={() => router.push('/(user)/summary')} activeOpacity={0.9}>
                <Image source={{ uri: 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?q=80&w=600&auto=format&fit=crop' }} style={s.heroImg} />
                <View style={[s.heroGrad, { backgroundColor: 'rgba(16, 185, 129, 0.4)' }]} />
                <View style={s.heroContentSm}>
                  <Ionicons name="folder-outline" size={22} color="#fff" style={{ marginBottom: 6 }} />
                  <Text style={s.heroTitleSm}>{t('records')}</Text>
                </View>
              </TouchableOpacity>
              
              <TouchableOpacity style={s.heroCardSm} onPress={() => router.push('/(user)/reminders')} activeOpacity={0.9}>
                <Image source={{ uri: 'https://images.unsplash.com/photo-1584308666744-24d5e4708170?q=80&w=600&auto=format&fit=crop' }} style={s.heroImg} />
                <View style={[s.heroGrad, { backgroundColor: 'rgba(245, 158, 11, 0.4)' }]} />
                <View style={s.heroContentSm}>
                  <Ionicons name="notifications-outline" size={22} color="#fff" style={{ marginBottom: 6 }} />
                  <Text style={s.heroTitleSm}>{t('reminders')}</Text>
                </View>
              </TouchableOpacity>
            </ScrollView>
          </View>

          <View style={s.section}>
            <TouchableOpacity style={s.ambulanceCard} onPress={() => router.push('/(user)/lab-tests' as any)} activeOpacity={0.9}>
              <Image source={{ uri: 'https://images.unsplash.com/photo-1579154204601-01588f351e67?q=80&w=800&auto=format&fit=crop' }} style={s.heroImg} />
              <View style={[s.heroGrad, { backgroundColor: 'rgba(16, 185, 129, 0.65)' }]} />
              <View style={s.heroContentBase}>
                <View style={[s.heroIconWrap, { backgroundColor: '#fff' }]}>
                  <Ionicons name="flask" size={24} color={T.green} />
                </View>
                <View style={{ flex: 1, marginLeft: 16 }}>
                  <Text style={s.heroTitleLg}>{t('labTests', { defaultValue: 'Lab Tests' })}</Text>
                  <Text style={s.heroSubLg}>{t('bookInstantly', { defaultValue: 'Book instantly' })}</Text>
                </View>
                <Ionicons name="arrow-forward-circle" size={32} color="#fff" style={{ opacity: 0.8 }} />
              </View>
            </TouchableOpacity>
          </View>

          <View style={s.section}>
            <Text style={s.sectionTitle}>{t('browseSpecialty')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 10 }}>
              {specialties.map((sp) => (
                <TouchableOpacity key={sp.id} style={s.specCardImg}
                  onPress={() => { setSearchQuery(sp.name); setSearchVisible(true); }} activeOpacity={0.85}>
                  <Image source={{ uri: sp.image }} style={s.specImage} />
                  <View style={s.specGrad} />
                  <View style={s.specContent}>
                    <View style={s.specIconWrap}>
                      <Ionicons name={sp.icon as any} size={20} color={T.accent} />
                    </View>
                    <Text style={s.specLblImg}>{sp.name}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {recentBookings.length > 0 && (
            <View style={s.section}>
              <View style={s.secHead}>
                <Text style={s.sectionTitle}>{t('recentBookings')}</Text>
                <TouchableOpacity onPress={() => router.push('/(user)/bookings')}>
                  <Text style={s.seeAll}>{t('seeAll')}</Text>
                </TouchableOpacity>
              </View>
              {recentBookings.map((b) => {
                const sc = getStatusColor(b.status);
                return (
                  <View key={b.id} style={s.bkCard}>
                    <View style={[s.bkDot, { backgroundColor: sc + '18' }]}>
                      <View style={[s.bkDotInner, { backgroundColor: sc }]} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.bkDoc}>{b.doctorName || 'Doctor'}</Text>
                      <Text style={s.bkSpec}>{b.doctorSpecialty || ''}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
                        <Text style={s.bkDate}>
                          {b.isCallback
                            ? (b.appointmentDateHint || formatDateShort(b.appointmentDate))
                            : formatDateShort(b.appointmentDate, b.appointmentDateHint)}
                        </Text>
                        {(b.queueNumber ?? 0) > 0 && <View style={s.qChip}><Text style={s.qChipTxt}>#{b.queueNumber}</Text></View>}
                        {b.isCallback && <View style={s.cbChip}><Text style={s.cbChipTxt}>Callback</Text></View>}
                        {b.isFreeConsultation && <View style={[s.qChip, { backgroundColor: '#E9F7EF' }]}><Text style={[s.qChipTxt, { color: '#27AE60' }]}>Free</Text></View>}
                      </View>
                    </View>
                    <View style={[s.bkBadge, { backgroundColor: sc + '15' }]}>
                      <Text style={[s.bkBadgeTxt, { color: sc }]}>{getStatusLabel(b.status)}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          <View style={s.section}>
            <View style={s.secHead}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={s.sectionTitle}>{t('topDoctors')}</Text>
                <LiveDot />
              </View>
              <TouchableOpacity onPress={() => setSearchVisible(true)}>
                <Text style={s.seeAll}>{t('seeAll')}</Text>
              </TouchableOpacity>
            </View>

            {loading ? (
              <ActivityIndicator color={T.accent} style={{ marginVertical: 40 }} />
            ) : doctors.length === 0 ? (
              <View style={s.emptyCard}>
                <Text style={{ fontSize: 32 }}>🏥</Text>
                <Text style={s.emptyTxt}>{t('noDoctors')}</Text>
              </View>
            ) : (
              doctors.map((doctor, idx) => (
                <View key={doctor.id} style={{ marginBottom: 16 }}>
                  <TouchableOpacity
                    style={s.dentaCard}
                    onPress={() => { setSelectedDoctor(doctor); setSheetVisible(true); }}
                    onLongPress={() => openProfile(doctor)}
                    activeOpacity={0.9}
                  >
                    <Image source={doctor.photoURL ? { uri: doctor.photoURL } : { uri: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?q=80&w=1000&auto=format&fit=crop' }} style={s.dentaImg} />
                    <View style={s.dentaGrad} />
                    
                    <View style={s.dentaContent}>
                      <Text style={s.dentaName}>Dr. {doctor.name}</Text>
                      <Text style={s.dentaSpec}>{doctor.specialization || doctor.specialty || doctor.category || 'General'}</Text>
                    </View>

                    {idx === 0 ? (
                      <View style={s.dentaBadgeGreen}>
                        <Text style={s.dentaBadgeTxtGreen}>{t('available')}</Text>
                      </View>
                    ) : (
                      <View style={s.dentaBadgeGrey}>
                        <Text style={s.dentaBadgeTxtGrey}>Thu, May 22</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>

          <View style={{ height: 120 }} />
        </ScrollView>

        <SearchModal visible={searchVisible} onClose={() => setSearchVisible(false)} initialQuery={searchQuery}
          onSelect={(d) => { setSearchVisible(false); setTimeout(() => { setSelectedDoctor(d); setSheetVisible(true); }, 150); }} />

        <DoctorSheet
          doctor={selectedDoctor}
          visible={sheetVisible}
          onClose={() => setSheetVisible(false)}
          onBook={(d) => { setSheetVisible(false); setSelectedDoctor(d); setTimeout(() => setBookVisible(true), 300); }}
          onViewProfile={(d) => { setSelectedDoctor(d); setTimeout(() => setProfileVisible(true), 300); }}
        />

        <DoctorProfileModal
          doctor={selectedDoctor}
          visible={profileVisible}
          onClose={() => setProfileVisible(false)}
          onBook={(d) => {
            setProfileVisible(false);
            setSelectedDoctor(d);
            setTimeout(() => setBookVisible(true), 300);
          }}
        />

        <BookingFlow doctor={selectedDoctor} visible={bookVisible}
          onClose={() => setBookVisible(false)}
          userData={userData} userId={user?.uid || ''}
          onSuccess={() => setBookVisible(false)} />

        <Toast toast={toast} onHide={() => setToast(null)} />
      </View>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  root:   { flex: 1, backgroundColor: T.bg },
  scroll: { flex: 1 },

  header:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: 16, paddingBottom: 20 },
  avatarWrap: { width: 48, height: 48, borderRadius: 24, backgroundColor: T.accentFaint, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(217,83,21,0.3)' },
  avatarInitTitle: { fontSize: 20, fontWeight: '800', color: T.accent },
  greet:   { fontSize: 13, color: T.inkMid, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' },
  name:    { fontSize: 22, fontWeight: '800', color: T.ink, marginTop: 2 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: T.surface, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: T.border },

  searchWrap: { marginHorizontal: 24, marginBottom: 30, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  searchBarBlur: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 60, gap: 12, backgroundColor: 'rgba(255,255,255,0.03)' },
  searchIconWrap: { width: 36, height: 36, borderRadius: 18, backgroundColor: T.accentFaint, justifyContent: 'center', alignItems: 'center' },
  searchPH: { flex: 1, fontSize: 15, color: T.inkMid, fontWeight: '500' },
  searchPill: { backgroundColor: T.accent, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8, shadowColor: T.accent, shadowOpacity: 0.4, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  searchPillTxt: { fontSize: 13, fontWeight: '800', color: '#fff' },

  quickRow:  { flexDirection: 'row', paddingHorizontal: 24, gap: 10, marginBottom: 28 },
  quickCard: { flex: 1, borderRadius: 16, paddingVertical: 18, paddingHorizontal: 12, alignItems: 'center', gap: 8 },
  quickLbl:  { fontSize: 11, fontWeight: '700', color: '#fff', textAlign: 'center', letterSpacing: 0.2, lineHeight: 15 },

  section:      { paddingHorizontal: 24, marginBottom: 28 },
  secHead:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: T.ink, letterSpacing: -0.3 },
  seeAll:       { fontSize: 13, color: T.accentMid, fontWeight: '600' },

  specChip: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  specLbl:  { fontSize: 13, fontWeight: '700' },
  specCardImg: { width: 140, height: 160, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: T.borderStrong },
  specImage:   { width: '100%', height: '100%', resizeMode: 'cover' },
  specGrad:    { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  specContent: { position: 'absolute', bottom: 16, left: 16, right: 16 },
  specIconWrap:{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.95)', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  specLblImg:  { fontSize: 15, fontWeight: '800', color: '#fff', letterSpacing: 0.3 },
  ambulanceCard: { width: '100%', height: 180, borderRadius: 28, overflow: 'hidden', borderWidth: 2, borderColor: T.accentFaint, marginBottom: 12 },

  bkCard:     { flexDirection: 'row', alignItems: 'center', backgroundColor: T.surface, borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: T.border, gap: 12 },
  bkDot:      { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  bkDotInner: { width: 10, height: 10, borderRadius: 5 },
  bkDoc:      { fontSize: 14, fontWeight: '700', color: T.ink },
  bkSpec:     { fontSize: 12, color: T.inkFaint, marginTop: 1 },
  bkDate:     { fontSize: 12, color: T.inkMid },
  qChip:      { backgroundColor: T.accentFaint, borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  qChipTxt:   { fontSize: 10, fontWeight: '700', color: T.accentMid },
  cbChip:     { backgroundColor: T.purpleFaint, borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  cbChipTxt:  { fontSize: 10, fontWeight: '700', color: T.purple },
  bkBadge:    { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  bkBadgeTxt: { fontSize: 11, fontWeight: '700' },

  docCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: T.surface, borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: T.border },
  docName: { fontSize: 15, fontWeight: '700', color: T.ink },
  docSpec: { fontSize: 13, color: T.inkMid, marginTop: 1 },
  docMeta: { fontSize: 12, color: T.inkFaint },

  emptyCard: { alignItems: 'center', paddingVertical: 40, backgroundColor: T.surface, borderRadius: 16, borderWidth: 1, borderColor: T.border },
  emptyTxt:  { fontSize: 14, color: T.inkFaint, marginTop: 10 },

  dentaCard: { width: '100%', height: 320, backgroundColor: '#000', borderRadius: 20, overflow: 'hidden', position: 'relative', marginBottom: 16 },
  dentaImg: { width: '100%', height: '100%', resizeMode: 'cover' },
  dentaGrad: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 120, backgroundColor: 'rgba(0,0,0,0.6)' },
  dentaContent: { position: 'absolute', bottom: 16, left: 16, right: 16 },
  dentaName: { fontSize: 20, fontWeight: '700', color: T.ink },
  dentaSpec: { fontSize: 14, color: T.inkMid, marginTop: 4 },
  
  dentaBadgeGreen: { position: 'absolute', top: 16, right: 16, backgroundColor: '#0A3324', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  dentaBadgeTxtGreen: { color: '#27AE60', fontSize: 12, fontWeight: '600' },
  
  heroGrid: { marginTop: 8, marginBottom: 28 },
  heroCardsScroll: { paddingHorizontal: 24, gap: 16, marginBottom: 16 },
  heroCardLgBase: { width: SCREEN_WIDTH - 48, height: 140, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: T.borderStrong },
  heroImg: { width: '100%', height: '100%', resizeMode: 'cover' },
  heroGrad: { ...StyleSheet.absoluteFillObject },
  heroContentBase: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 18, flexDirection: 'row', alignItems: 'center' },
  heroIconWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center' },
  heroTitleLg: { fontSize: 20, fontWeight: '800', color: '#fff' },
  heroSubLg: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  
  heroRowScroll: { paddingHorizontal: 24, gap: 12 },
  heroCardSm: { width: 140, height: 110, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: T.borderStrong },
  heroContentSm: { position: 'absolute', bottom: 14, left: 14 },
  heroTitleSm: { fontSize: 15, fontWeight: '700', color: '#fff', letterSpacing: 0.5 },

  dentaBadgeGrey: { position: 'absolute', top: 16, right: 16, backgroundColor: '#2A2A2A', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, opacity: 0.9 },
  dentaBadgeTxtGrey: { color: '#A1A1AA', fontSize: 12, fontWeight: '600' },
});

const ss = StyleSheet.create({
  headerBlur:   { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 20, gap: 12 },
  backBtn:  { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: T.surface, borderRadius: 22, borderWidth: 1, borderColor: T.border },
  inputWrapBlur: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: 20, paddingHorizontal: 18, height: 56, gap: 12, borderWidth: 1, borderColor: T.borderStrong },
  inputBig:    { flex: 1, fontSize: 16, color: T.ink, fontWeight: '500' },
  meta:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 4 },
  metaTxt:  { fontSize: 13, color: T.inkMid, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' },
  cardBlur: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 24, padding: 16, borderWidth: 1, borderColor: T.borderStrong },
  nameBig:  { fontSize: 17, fontWeight: '800', color: T.ink, letterSpacing: -0.3 },
  specBig:  { fontSize: 14, color: T.inkMid, marginTop: 2 },
  statText: { fontSize: 13, color: T.inkFaint, fontWeight: '500' },
  statBold: { fontSize: 12, color: T.gold, fontWeight: '800' },
  actionArr: { width: 36, height: 36, borderRadius: 18, backgroundColor: T.surface, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: T.border },
});

const sh = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)' },
  sheet:   { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#161618', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 10, maxHeight: SCREEN_HEIGHT * 0.88, shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.1, shadowRadius: 16, elevation: 20 },
  pill:    { width: 36, height: 4, borderRadius: 2, backgroundColor: T.borderStrong, alignSelf: 'center', marginBottom: 20 },

  hero:     { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  heroName: { fontSize: 20, fontWeight: '800', color: T.ink },
  heroSpec: { fontSize: 14, color: T.accentMid, marginTop: 2 },
  heroDeg:  { fontSize: 12, color: T.inkFaint, marginTop: 2 },

  statsRow: { flexDirection: 'row', backgroundColor: T.surfaceAlt, borderRadius: 16, padding: 16, marginBottom: 16 },
  stat:     { flex: 1, alignItems: 'center', gap: 4 },
  statSep:  { width: 1, backgroundColor: T.border },
  statVal:  { fontSize: 17, fontWeight: '800', color: T.ink },
  statLbl:  { fontSize: 11, color: T.inkFaint },

  feeRow:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: T.goldFaint, borderRadius: 14, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#F5DDB5' },
  feeLbl:  { fontSize: 14, fontWeight: '600', color: T.ink },
  feeNote: { fontSize: 11, color: T.inkFaint, marginTop: 2 },
  feeAmt:  { fontSize: 24, fontWeight: '900', color: T.gold },

  section:  { marginBottom: 16 },
  secTitle: { fontSize: 11, fontWeight: '700', color: T.inkFaint, letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' },
  dayChip:  { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: T.surfaceAlt, borderWidth: 1, borderColor: T.border },
  dayChipOn: { backgroundColor: T.accent, borderColor: T.accent },
  dayTxt:   { fontSize: 12, fontWeight: '600', color: T.inkMid },
  dayTxtOn: { color: '#fff' },

  footer:      { paddingVertical: 16, borderTopWidth: 1, borderTopColor: T.border },
  bookBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: T.accent, borderRadius: 16, height: 56, paddingHorizontal: 24 },
  bookBtnTxt:  { color: '#fff', fontSize: 16, fontWeight: '800' },
  bookBtnFee:  { color: 'rgba(255,255,255,0.65)', fontSize: 15, fontWeight: '700' },

  viewProfileBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: T.accentFaint, borderRadius: 14, paddingVertical: 14, marginTop: 4, borderWidth: 1, borderColor: T.border },
  viewProfileTxt: { fontSize: 14, fontWeight: '700', color: T.accentMid },
});

const bk = StyleSheet.create({
  stepHead:  { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 12 },
  stepBack:  { width: 36, height: 36, justifyContent: 'center' },
  stepTitle: { fontSize: 17, fontWeight: '800', color: T.ink },
  stepSub:   { fontSize: 12, color: T.inkFaint, marginTop: 2 },

  prog:      { flexDirection: 'row', gap: 6, marginBottom: 20 },
  progSeg:   { flex: 1, height: 3, borderRadius: 2, backgroundColor: T.border },
  progSegOn: { backgroundColor: T.accent },

  body: { paddingBottom: 8 },
  lbl:  { fontSize: 16, fontWeight: '800', color: T.ink, marginBottom: 4 },
  hint: { fontSize: 13, color: T.inkFaint, marginBottom: 16 },

  dateChip:   { width: 58, alignItems: 'center', paddingVertical: 10, borderRadius: 14, borderWidth: 1.5, borderColor: T.border, backgroundColor: T.surface },
  dateChipSel: { backgroundColor: T.accent, borderColor: T.accent },
  dateChipOff: { opacity: 0.4, backgroundColor: T.surfaceAlt },
  dcDay:      { fontSize: 10, fontWeight: '700', color: T.inkMid },
  dcNum:      { fontSize: 18, fontWeight: '800', color: T.ink, marginVertical: 2 },
  dcMon:      { fontSize: 9, color: T.inkFaint },
  dcSelTxt:   { color: '#fff' },
  dcOffTxt:   { color: T.inkFaint },
  todayDot:   { width: 4, height: 4, borderRadius: 2, backgroundColor: T.accent, marginTop: 2 },
  offTxt:     { fontSize: 8, color: T.error, fontWeight: '700', marginTop: 1 },

  qRow:   { flexDirection: 'row', alignItems: 'center', backgroundColor: T.greenFaint, borderRadius: 14, padding: 14, marginBottom: 4, borderWidth: 1, borderColor: '#B3DDE8' },
  qTitle: { fontSize: 13, fontWeight: '700', color: T.green },
  qSub:   { fontSize: 12, color: T.inkMid, marginTop: 2 },

  slotGrid:   { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  slotCard:   { flex: 1, minWidth: '45%', backgroundColor: T.surface, borderWidth: 1.5, borderColor: T.border, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center', gap: 4 },
  slotCardSel: { backgroundColor: T.accent, borderColor: T.accent },
  slotPeriod: { fontSize: 13, fontWeight: '700', color: T.accentMid },
  slotTime:   { fontSize: 11, color: T.inkFaint },

  fieldWrap:  { marginBottom: 16 },
  fieldLbl:   { fontSize: 12, fontWeight: '700', color: T.inkMid, marginBottom: 6, letterSpacing: 0.3, textTransform: 'uppercase' },
  fieldBox:   { flexDirection: 'row', alignItems: 'center', backgroundColor: T.surfaceAlt, borderRadius: 12, paddingHorizontal: 14, height: 50, borderWidth: 1, borderColor: T.border, gap: 10 },
  fieldInput: { flex: 1, fontSize: 14, color: T.ink },

  summary: { backgroundColor: T.surfaceAlt, borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: T.border },
  sumRow:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sumKey:  { fontSize: 13, color: T.inkFaint },
  sumVal:  { fontSize: 13, fontWeight: '600', color: T.ink },
  sumLine: { height: 1, backgroundColor: T.border, marginVertical: 8 },

  payOpt:    { flexDirection: 'row', alignItems: 'center', backgroundColor: T.surface, borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1.5, borderColor: T.border },
  payOptSel: { backgroundColor: T.accent, borderColor: T.accent },
  payIcon:   { width: 46, height: 46, borderRadius: 12, backgroundColor: T.accentFaint, justifyContent: 'center', alignItems: 'center' },
  payTitle:  { fontSize: 15, fontWeight: '700', color: T.ink },
  paySub:    { fontSize: 12, color: T.inkFaint, marginTop: 2 },
  radio:     { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: T.border, justifyContent: 'center', alignItems: 'center' },
  radioOn:   { borderColor: '#fff' },
  radioDot:  { width: 10, height: 10, borderRadius: 5, backgroundColor: '#fff' },
  comingSoon:    { backgroundColor: T.surfaceAlt, borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  comingSoonTxt: { fontSize: 10, fontWeight: '700', color: T.inkFaint },

  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: T.accentFaint, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: T.border, marginTop: 4 },
  noteTxt: { flex: 1, fontSize: 12, color: T.inkMid, lineHeight: 18 },
});

const pr = StyleSheet.create({
  heroHeader:  { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: T.border, backgroundColor: T.surface, gap: 12 },
  headerTitle: { flex: 1, fontSize: 16, fontWeight: '800', color: T.ink, textAlign: 'center' },
  backBtn:     { width: 36, height: 36, justifyContent: 'center', alignItems: 'center', backgroundColor: T.surfaceAlt, borderRadius: 10 },
  shareBtn:    { width: 36, height: 36, justifyContent: 'center', alignItems: 'center', backgroundColor: T.surfaceAlt, borderRadius: 10 },

  banner:       { backgroundColor: T.surface, paddingHorizontal: 24, paddingTop: 32, paddingBottom: 24, borderBottomWidth: 1, borderBottomColor: T.border, alignItems: 'center' },
  avatarWrap:   { position: 'relative', marginBottom: 16 },
  avatarImg:    { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: T.accentFaint },
  avatarFallback: { width: 100, height: 100, borderRadius: 50, backgroundColor: T.accentFaint, justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: T.border },
  avatarInitial: { fontSize: 36, fontWeight: '800', color: T.accent },
  verifiedBadge: { position: 'absolute', bottom: 2, right: 2, backgroundColor: T.accent, borderRadius: 12, width: 24, height: 24, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: T.surface },

  docName:    { fontSize: 22, fontWeight: '900', color: T.ink, textAlign: 'center' },
  docSpec:    { fontSize: 15, color: T.accentMid, fontWeight: '600', marginTop: 4, textAlign: 'center' },
  docDegrees: { fontSize: 12, color: T.inkFaint, marginTop: 4, textAlign: 'center' },

  ratingRow:  { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  ratingVal:  { fontSize: 15, fontWeight: '800', color: T.ink },
  ratingCount: { fontSize: 12, color: T.inkFaint },

  statsRow:   { flexDirection: 'row', backgroundColor: T.surfaceAlt, borderRadius: 20, padding: 18, marginTop: 20, gap: 0, width: '100%', borderWidth: 1, borderColor: T.border },
  statItem:   { flex: 1, alignItems: 'center', gap: 3 },
  statDiv:    { width: 1, backgroundColor: T.border },
  statNum:    { fontSize: 18, fontWeight: '900', color: T.ink },
  statLabel:  { fontSize: 11, color: T.inkFaint, fontWeight: '500' },

  tabBar:       { flexDirection: 'row', backgroundColor: T.surface, borderBottomWidth: 1, borderBottomColor: T.border },
  tab:          { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabActive:    { borderBottomWidth: 2, borderBottomColor: T.accent },
  tabTxt:       { fontSize: 14, fontWeight: '600', color: T.inkFaint },
  tabTxtActive: { color: T.accent, fontWeight: '800' },

  tabContent: { paddingHorizontal: 20, paddingTop: 16 },

  card:      { backgroundColor: T.surface, borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: T.border },
  cardTitle: { fontSize: 12, fontWeight: '800', color: T.inkFaint, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 14 },

  bioText: { fontSize: 14, color: T.inkMid, lineHeight: 22 },

  infoRow:    { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 12 },
  infoIcon:   { width: 34, height: 34, borderRadius: 10, justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  infoLabel:  { fontSize: 11, color: T.inkFaint, fontWeight: '600', letterSpacing: 0.3, textTransform: 'uppercase', marginBottom: 2 },
  infoValue:  { fontSize: 14, color: T.ink, fontWeight: '500', lineHeight: 20 },

  tagChip:  { backgroundColor: T.accentFaint, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, marginBottom: 6, alignSelf: 'flex-start' },
  tagText:  { fontSize: 13, fontWeight: '600', color: T.accentMid },

  certRow:  { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  certIcon: { width: 28, height: 28, borderRadius: 8, backgroundColor: '#E9F7EF', justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  certText: { flex: 1, fontSize: 13, color: T.ink, lineHeight: 20, paddingTop: 4 },

  naRow:  { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  naText: { fontSize: 13, color: T.inkFaint, fontStyle: 'italic' },

  dayPill:      { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: T.surfaceAlt, borderWidth: 1, borderColor: T.border },
  dayPillOn:    { backgroundColor: T.accent, borderColor: T.accent },
  dayPillTxt:   { fontSize: 12, fontWeight: '700', color: T.inkMid },
  dayPillTxtOn: { color: '#fff' },

  emptyReviews: { alignItems: 'center', paddingVertical: 60 },
  emptyTitle:   { fontSize: 17, fontWeight: '700', color: T.ink, marginTop: 12 },
  emptySub:     { fontSize: 13, color: T.inkFaint, textAlign: 'center', marginTop: 6, lineHeight: 20, paddingHorizontal: 20 },

  ratingCard:    { flexDirection: 'row', alignItems: 'center', backgroundColor: T.surface, borderRadius: 16, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: T.border },
  bigRating:     { fontSize: 40, fontWeight: '900', color: T.ink },
  ratingBarBg:   { flex: 1, height: 6, backgroundColor: T.surfaceAlt, borderRadius: 3, overflow: 'hidden' },
  ratingBarFill: { height: '100%', backgroundColor: T.gold, borderRadius: 3 },

  reviewCard:    { backgroundColor: T.surface, borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: T.border },
  reviewHeader:  { flexDirection: 'row', alignItems: 'flex-start' },
  reviewerAvatar: { width: 40, height: 40, borderRadius: 20 },
  reviewerAvatarFallback: { width: 40, height: 40, borderRadius: 20, backgroundColor: T.accentFaint, justifyContent: 'center', alignItems: 'center' },
  reviewerInitial: { fontSize: 16, fontWeight: '700', color: T.accent },
  reviewerName:  { fontSize: 14, fontWeight: '700', color: T.ink },
  reviewDate:    { fontSize: 11, color: T.inkFaint },
  reviewText:    { fontSize: 14, color: T.inkMid, lineHeight: 21, marginTop: 10 },
  ratingBadge:   { backgroundColor: T.goldFaint, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor: '#F5DDB5' },
  ratingBadgeTxt: { fontSize: 13, fontWeight: '800', color: T.gold },

  footer:        { backgroundColor: T.surface, borderTopWidth: 1, borderTopColor: T.border, paddingHorizontal: 20, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 16 },
  footerFeeLabel: { fontSize: 11, color: T.inkFaint },
  footerFee:     { fontSize: 22, fontWeight: '900', color: T.accent },
  bookBtn:       { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: T.accent, borderRadius: 16, height: 52 },
  bookBtnTxt:    { color: '#fff', fontSize: 15, fontWeight: '800' },
});