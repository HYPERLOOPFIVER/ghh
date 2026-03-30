import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert,
  ActivityIndicator, Modal, TextInput, Switch, Pressable,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from 'expo-router';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Colors, Spacing, BorderRadius, FontSize, FontWeight, Shadow } from '../../constants/theme';

// ─── Design tokens (matches Zeyphra Health dark theme) ─────────────────────────────

const T = {
  bg:          '#0D0604',
  surface:     'rgba(255,255,255,0.05)',
  surfaceMid:  'rgba(255,255,255,0.08)',
  accent:      '#D95315',
  accentFaint: 'rgba(217,83,21,0.12)',
  ink:         '#FFFFFF',
  inkMid:      '#A1A1AA',
  inkFaint:    '#8A7A70',
  border:      'rgba(255,255,255,0.08)',
  borderStr:   'rgba(255,255,255,0.15)',
  error:       '#F87171',
  errorFaint:  'rgba(248,113,113,0.12)',
  gold:        '#FCD34D',
  goldFaint:   'rgba(252,211,77,0.12)',
  green:       '#10B981',
};

const TERMS_TEXT = `TERMS OF SERVICE — ZEYPHRA HEALTH

Last updated: March 2026

1. ACCEPTANCE
By using Zeyphra Health ("App"), you agree to these Terms. If you disagree, please stop using the App.

2. SERVICES
Zeyphra Health provides doctor appointment booking, medicine ordering, health reminders, and related health-tech services. We do not provide direct medical advice or emergency care.

3. USER RESPONSIBILITIES
You agree to:
• Provide accurate personal and health information.
• Keep your login credentials confidential.
• Not misuse the platform for fraudulent activities.

4. HEALTH DISCLAIMER
Information on this platform is for convenience only. Always consult a licensed medical professional for diagnosis and treatment.

5. PRIVACY
We collect and process data as described in our Privacy Policy. We do not sell your personal health data.

6. PAYMENTS
Payments for bookings and orders are processed securely. Refunds are subject to our Refund Policy.

7. LIMITATIONS
Zeyphra Health is not liable for medical decisions made based on app content. Service availability may vary by region.

8. ACCOUNT TERMINATION
We may suspend accounts that violate these Terms.

9. CHANGES
We may update these Terms. Continued use after changes constitutes acceptance.

10. CONTACT
Questions? Email: support@zeyphrahealth.com

PRIVACY POLICY — ZEYPHRA HEALTH

1. DATA WE COLLECT
• Name, email, phone number, date of birth
• Health records and prescriptions (only from your doctors via the app)
• Device info and usage data for analytics

2. HOW WE USE DATA
• To provide booking, reminders, and pharmacy services
• To send appointment and medication reminders
• To improve the app experience

3. DATA SHARING
We do not sell your data. We share data only with:
• Your chosen doctors (booking info)
• Pharmacy partners (order info)
• Service providers under strict confidentiality

4. YOUR RIGHTS
• Access, correct, or delete your personal data
• Opt out of marketing communications
• Request data export

5. SECURITY
We use industry-standard encryption and secure Firebase infrastructure to protect your data.

6. RETENTION
Data is retained as long as your account is active, or as required by law.

7. CONTACT
Privacy questions: hello@zeyphra.com`;

export default function Profile() {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [profileData, setProfileData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Edit modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editName,    setEditName]    = useState('');
  const [editAge,     setEditAge]     = useState('');
  const [editGender,  setEditGender]  = useState('');
  const [editBlood,   setEditBlood]   = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editSaving,  setEditSaving]  = useState(false);

  // Terms modal
  const [termsOpen, setTermsOpen] = useState(false);

  // ── Fetch ───────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!user?.uid) return;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (snap.exists()) setProfileData(snap.data());
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    })();
  }, [user?.uid]);

  const openEdit = () => {
    setEditName(profileData?.name || user?.name || '');
    setEditAge(profileData?.age?.toString() || '');
    setEditGender(profileData?.gender || '');
    setEditBlood(profileData?.bloodType || '');
    setEditAddress(profileData?.address?.formatted || '');
    setEditOpen(true);
  };

  const saveProfile = async () => {
    if (!user?.uid) return;
    setEditSaving(true);
    try {
      const updates: any = {
        name: editName.trim(),
        age: editAge ? Number(editAge) : null,
        gender: editGender.trim(),
        bloodType: editBlood.trim(),
      };
      if (editAddress.trim()) {
        updates['address.formatted'] = editAddress.trim();
      }
      await updateDoc(doc(db, 'users', user.uid), updates);
      setProfileData((prev: any) => ({
        ...prev, name: updates.name, age: updates.age,
        gender: updates.gender, bloodType: updates.bloodType,
        address: { ...prev?.address, formatted: editAddress.trim() },
      }));
      setEditOpen(false);
    } catch (e) {
      Alert.alert('Error', 'Failed to save profile');
    } finally { setEditSaving(false); }
  };

  const updatePreference = async (field: string, value: any) => {
    if (!user?.uid) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), { [field]: value });
      setProfileData((prev: any) => ({ ...prev, [field]: value }));
    } catch (e) { Alert.alert('Error', 'Failed to update'); }
  };

  const selectLanguage = () => {
    Alert.alert(t('appLanguage'), t('chooseLanguage'), [
      { text: 'English', onPress: () => updatePreference('language', 'en') },
      { text: 'हिंदी (Hindi)', onPress: () => updatePreference('language', 'hi') },
      { text: t('cancel'), style: 'cancel' },
    ]);
  };

  const handleLogout = () => {
    Alert.alert(t('logout'), t('logoutPrompt'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('logout'), style: 'destructive', onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        }
      },
    ]);
  };

  if (loading) {
    return (
      <View style={[s.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={T.accent} />
      </View>
    );
  }

  const name = profileData?.name || user?.name || 'Patient';
  const email = profileData?.email || user?.email || '';
  const phone = profileData?.phone || user?.phone || '';
  const lang = profileData?.language === 'hi' ? 'हिंदी' : 'English';
  const notifsEnabled = profileData?.notifications !== false;
  const avatarLetter = name[0]?.toUpperCase() || 'P';

  return (
    <View style={s.container}>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 60 }}>

          {/* Header */}
          <View style={s.header}>
            <Text style={s.headerTitle}>{t('profile')}</Text>
          </View>

          {/* Profile Card */}
          <View style={s.profileCard}>
            <View style={s.avatarRing}>
              <View style={s.avatar}>
                <Text style={s.avatarText}>{avatarLetter}</Text>
              </View>
            </View>
            <Text style={s.name}>{name}</Text>
            {email ? <Text style={s.meta}>{email}</Text> : null}
            {phone ? <Text style={s.meta}>{phone}</Text> : null}

            {/* Quick info pills */}
            <View style={s.pillsRow}>
              {profileData?.age && (
                <View style={s.pill}><Text style={s.pillText}>Age {profileData.age}</Text></View>
              )}
              {profileData?.gender && (
                <View style={s.pill}><Text style={s.pillText}>{profileData.gender}</Text></View>
              )}
              {profileData?.bloodType && (
                <View style={[s.pill, { backgroundColor: 'rgba(248,113,113,0.15)' }]}>
                  <Text style={[s.pillText, { color: T.error }]}>{profileData.bloodType}</Text>
                </View>
              )}
            </View>

            <TouchableOpacity style={s.editProfileBtn} onPress={openEdit}>
              <Ionicons name="pencil" size={15} color={T.accent} />
              <Text style={s.editProfileBtnText}>Edit Profile</Text>
            </TouchableOpacity>
          </View>

          {/* Preferences */}
          <SectionTitle label={t('preferences')} />
          <View style={s.menu}>
            <MenuItem
              icon="language-outline" color={T.accent}
              label={t('appLanguage')} sub={lang}
              rightIcon="sync-outline"
              onPress={selectLanguage}
            />
            <MenuItem
              icon="notifications-outline" color={T.gold}
              label={t('pushNotifications')} sub={notifsEnabled ? t('enabled') : t('disabled')}
              rightIcon={notifsEnabled ? 'toggle' : 'toggle-outline'}
              rightIconColor={notifsEnabled ? T.accent : T.inkFaint}
              onPress={() => updatePreference('notifications', !notifsEnabled)}
              isLast
            />
          </View>

          {/* General */}
          <SectionTitle label={t('general')} />
          <View style={s.menu}>
            <MenuItem
              icon="document-text-outline" color={T.green}
              label="Terms & Privacy Policy"
              onPress={() => setTermsOpen(true)}
              isLast
            />
          </View>

          {/* Logout */}
          <TouchableOpacity style={s.logoutButton} onPress={handleLogout} activeOpacity={0.7}>
            <Ionicons name="log-out-outline" size={22} color={T.error} />
            <Text style={s.logoutText}>{t('signOut')}</Text>
          </TouchableOpacity>

          <Text style={s.version}>Zeyphra Health v1.0.0</Text>
        </ScrollView>
      </SafeAreaView>

      {/* ══ EDIT PROFILE MODAL ═══════════════════════════════════════════════ */}
      <Modal visible={editOpen} animationType="slide" transparent onRequestClose={() => setEditOpen(false)}>
        <Pressable style={s.overlay} onPress={() => setEditOpen(false)} />
        <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} pointerEvents="none" />
        <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          <View style={s.handle} />
          <Text style={s.modalTitle}>Edit Profile</Text>
          <Text style={s.modalSub}>Email and phone cannot be changed here</Text>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }}>
            {/* Read-only fields */}
            <View style={s.readOnlyRow}>
              <Ionicons name="mail" size={16} color={T.inkFaint} />
              <Text style={s.readOnlyText}>{email || '—'}</Text>
              <View style={s.lockBadge}><Ionicons name="lock-closed" size={11} color={T.inkFaint} /></View>
            </View>
            {phone ? (
              <View style={s.readOnlyRow}>
                <Ionicons name="call" size={16} color={T.inkFaint} />
                <Text style={s.readOnlyText}>{phone}</Text>
                <View style={s.lockBadge}><Ionicons name="lock-closed" size={11} color={T.inkFaint} /></View>
              </View>
            ) : null}

            {/* Editable fields */}
            <EditField label="Full Name" value={editName} onChangeText={setEditName} placeholder="Your name" />
            <EditField label="Age" value={editAge} onChangeText={setEditAge} placeholder="e.g., 28" keyboardType="numeric" />

            {/* Gender picker */}
            <View style={s.fieldBlock}>
              <Text style={s.fieldLabel}>Gender</Text>
              <View style={s.genderRow}>
                {['Male', 'Female', 'Other'].map((g) => (
                  <TouchableOpacity
                    key={g}
                    style={[s.genderChip, editGender === g && s.genderChipActive]}
                    onPress={() => setEditGender(g)}
                  >
                    <Text style={[s.genderChipText, editGender === g && s.genderChipTextActive]}>{g}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Blood type */}
            <View style={s.fieldBlock}>
              <Text style={s.fieldLabel}>Blood Type</Text>
              <View style={s.genderRow}>
                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => (
                  <TouchableOpacity
                    key={b}
                    style={[s.genderChip, editBlood === b && { ...s.genderChipActive, backgroundColor: 'rgba(248,113,113,0.25)', borderColor: T.error }]}
                    onPress={() => setEditBlood(b)}
                  >
                    <Text style={[s.genderChipText, editBlood === b && { color: T.error, fontWeight: '800' }]}>{b}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <EditField label="Home Address" value={editAddress} onChangeText={setEditAddress} placeholder="Street, City, State" />
          </ScrollView>

          <View style={s.modalActions}>
            <TouchableOpacity style={s.cancelBtn} onPress={() => setEditOpen(false)}>
              <Text style={s.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.saveBtn, editSaving && { opacity: 0.6 }]} onPress={saveProfile} disabled={editSaving}>
              {editSaving
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={s.saveBtnText}>Save Changes</Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ══ TERMS & POLICY MODAL ════════════════════════════════════════════ */}
      <Modal visible={termsOpen} animationType="slide" transparent onRequestClose={() => setTermsOpen(false)}>
        <Pressable style={s.overlay} onPress={() => setTermsOpen(false)} />
        <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} pointerEvents="none" />
        <View style={[s.sheet, s.termsSheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          <View style={s.handle} />
          <View style={s.termsHeader}>
            <Text style={s.modalTitle}>Terms & Privacy Policy</Text>
            <TouchableOpacity onPress={() => setTermsOpen(false)}>
              <Ionicons name="close" size={22} color={T.inkMid} />
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
            <Text style={s.termsText}>{TERMS_TEXT}</Text>
          </ScrollView>
          <TouchableOpacity style={[s.saveBtn, { marginTop: 12 }]} onPress={() => setTermsOpen(false)}>
            <Text style={s.saveBtnText}>I understand</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  );
}

// ─── Helper Components ────────────────────────────────────────────────────────

function SectionTitle({ label }: { label: string }) {
  return (
    <View style={s.sectionTitleBox}>
      <Text style={s.sectionTitleText}>{label}</Text>
    </View>
  );
}

function MenuItem({ icon, label, sub, color, onPress, rightIcon, rightIconColor, isLast }: any) {
  return (
    <TouchableOpacity
      style={[s.menuItem, isLast && { borderBottomWidth: 0 }]}
      activeOpacity={0.7} onPress={onPress}
    >
      <View style={[s.menuIcon, { backgroundColor: color + '1A' }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <View style={{ flex: 1, marginLeft: 14 }}>
        <Text style={s.menuLabel}>{label}</Text>
        {sub && <Text style={s.menuSub}>{sub}</Text>}
      </View>
      <Ionicons
        name={rightIcon || 'chevron-forward'}
        size={rightIcon === 'toggle' || rightIcon === 'toggle-outline' ? 28 : 18}
        color={rightIconColor || T.inkFaint}
      />
    </TouchableOpacity>
  );
}

function EditField({ label, value, onChangeText, placeholder, keyboardType }: any) {
  return (
    <View style={s.fieldBlock}>
      <Text style={s.fieldLabel}>{label}</Text>
      <TextInput
        style={s.fieldInput}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={T.inkFaint}
        keyboardType={keyboardType || 'default'}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },
  header: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 8 },
  headerTitle: { fontSize: 28, fontWeight: '900', color: T.ink },

  // Profile card
  profileCard: {
    marginHorizontal: 20, marginTop: 12,
    backgroundColor: T.surface, borderRadius: 24,
    paddingVertical: 28, paddingHorizontal: 20,
    alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
  },
  avatarRing: {
    width: 88, height: 88, borderRadius: 44,
    borderWidth: 2, borderColor: T.accent,
    justifyContent: 'center', alignItems: 'center', marginBottom: 14,
  },
  avatar: {
    width: 76, height: 76, borderRadius: 38,
    backgroundColor: T.accentFaint, justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { fontSize: 34, fontWeight: '900', color: T.accent },
  name: { fontSize: 22, fontWeight: '800', color: T.ink },
  meta: { fontSize: 13, color: T.inkMid, marginTop: 3 },
  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14, justifyContent: 'center' },
  pill: { backgroundColor: T.surfaceMid, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12 },
  pillText: { fontSize: 12, fontWeight: '700', color: T.inkMid },
  editProfileBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginTop: 18, backgroundColor: T.accentFaint, borderRadius: 14,
    paddingHorizontal: 20, paddingVertical: 10,
    borderWidth: 1, borderColor: T.accent + '30',
  },
  editProfileBtnText: { fontSize: 13, fontWeight: '700', color: T.accent },

  // Section
  sectionTitleBox: { marginHorizontal: 20, marginTop: 24, marginBottom: 8 },
  sectionTitleText: { fontSize: 11, fontWeight: '800', color: T.inkFaint, textTransform: 'uppercase', letterSpacing: 1 },

  // Menu
  menu: {
    marginHorizontal: 20, backgroundColor: T.surface,
    borderRadius: 20, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
  },
  menuItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 16,
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  menuIcon: {
    width: 42, height: 42, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center',
  },
  menuLabel: { fontSize: 15, fontWeight: '600', color: T.ink },
  menuSub: { fontSize: 12, color: T.inkFaint, marginTop: 2 },

  // Logout
  logoutButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: T.errorFaint, marginHorizontal: 20, marginTop: 24,
    paddingVertical: 16, borderRadius: 18,
    borderWidth: 1, borderColor: 'rgba(248,113,113,0.2)',
  },
  logoutText: { fontSize: 15, fontWeight: '700', color: T.error },
  version: { textAlign: 'center', fontSize: 11, color: T.inkFaint, marginTop: 20 },

  // Shared modal
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.65)' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: '#1C1210', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: 20, paddingTop: 12, maxHeight: '92%',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
    shadowColor: '#000', shadowOffset: { width: 0, height: -10 }, shadowOpacity: 0.5, shadowRadius: 30, elevation: 30,
  },
  handle: { width: 48, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.15)', alignSelf: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 22, fontWeight: '900', color: T.ink },
  modalSub: { fontSize: 12, color: T.inkFaint, marginTop: 4, marginBottom: 16 },

  // Read-only
  readOnlyRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
  },
  readOnlyText: { flex: 1, fontSize: 14, color: T.inkFaint },
  lockBadge: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 8,
    padding: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
  },

  // Edit fields
  fieldBlock: { marginBottom: 14 },
  fieldLabel: { fontSize: 11, fontWeight: '700', color: T.inkFaint, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  fieldInput: {
    backgroundColor: T.surface, borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 14, color: T.ink,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  genderRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  genderChip: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12,
    backgroundColor: T.surface, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  genderChipActive: { backgroundColor: T.accentFaint, borderColor: T.accent },
  genderChipText: { fontSize: 13, fontWeight: '600', color: T.inkMid },
  genderChipTextActive: { color: T.accent, fontWeight: '800' },

  // Modal actions
  modalActions: { flexDirection: 'row', gap: 12, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)' },
  cancelBtn: {
    flex: 1, height: 52, justifyContent: 'center', alignItems: 'center',
    backgroundColor: T.surface, borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  cancelBtnText: { fontSize: 14, fontWeight: '700', color: T.inkMid },
  saveBtn: {
    flex: 1, height: 52, justifyContent: 'center', alignItems: 'center',
    backgroundColor: T.accent, borderRadius: 14,
  },
  saveBtnText: { fontSize: 14, fontWeight: '800', color: '#fff' },

  // Terms
  termsSheet: { maxHeight: '90%', flex: undefined },
  termsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  termsText: { fontSize: 13, color: T.inkMid, lineHeight: 22, paddingBottom: 20 },
});
