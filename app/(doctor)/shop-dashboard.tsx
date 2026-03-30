import React, { useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, StatusBar, Alert, ActivityIndicator, Modal,
  Pressable, KeyboardAvoidingView, Platform, Clipboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useFocusEffect } from 'expo-router';
import {
  collection, query, where, getDocs, doc, updateDoc, setDoc,
  Timestamp, arrayUnion, arrayRemove,
} from 'firebase/firestore';
import { getAuth, createUserWithEmailAndPassword } from 'firebase/auth';
import { initializeApp, getApps } from 'firebase/app';
import { db } from '../firebase';
import { useAuth } from '../../context/AuthContext';

// ─── Design Tokens ─────────────────────────────────────────────────────────────
const C = {
  bg:          '#0B0B0C',
  surface:     '#131315',
  card:        '#1A1A1E',
  cardRaised:  '#222228',
  border:      'rgba(255,255,255,0.07)',
  accent:      '#dab76e',
  accentFaded: 'rgba(218,183,110,0.13)',
  purple:      '#A246A5',
  purpleFaded: 'rgba(162,70,165,0.13)',
  green:       '#34D399',
  greenFaded:  'rgba(52,211,153,0.13)',
  red:         '#F87171',
  redFaded:    'rgba(248,113,113,0.13)',
  amber:       '#FBBF24',
  amberFaded:  'rgba(251,191,36,0.13)',
  text:        '#F5F0E8',
  textSub:     'rgba(245,240,232,0.55)',
  textMuted:   'rgba(245,240,232,0.30)',
};

interface ShopData {
  docId:     string;
  shopId:    string;
  doctorId:  string;
  shopName:  string;
  address:   string;
  pincode:   string;
  phone:     string;
  ownerName: string;
  pan:       string;
  gstin:     string;
  aadhar:    string;
  status:    string;
  managers:  string[];
  staff:     StaffMember[];
  createdAt: any;
}

interface StaffMember {
  email:   string;
  name:    string;
  role:    'manager' | 'staff';
  uid?:    string;
  addedAt?: any;
}

// ─── Helper: create account without logging OUT the current doctor ─────────────
// We use a separate secondary Firebase app instance so the doctor stays signed in.
async function createStaffAccount(email: string, password: string): Promise<string> {
  const firebaseConfig = {
    apiKey:            'AIzaSyAstdGS3FDlzR_ODf4qCPL7sPo8rCkSSKI',
    authDomain:        'zivante-c3601.firebaseapp.com',
    projectId:         'zivante-c3601',
    storageBucket:     'zivante-c3601.firebasestorage.app',
    messagingSenderId: '1065306857265',
    appId:             '1:1065306857265:web:8e4a8be62e66962c7d1a10',
  };
  const secondaryApp = getApps().find(a => a.name === 'staffCreator')
    || initializeApp(firebaseConfig, 'staffCreator');
  const secondaryAuth = getAuth(secondaryApp);
  const res = await createUserWithEmailAndPassword(secondaryAuth, email, password);
  await secondaryAuth.signOut();
  return res.user.uid;
}

// ─── Add Member Modal ─────────────────────────────────────────────────────────
function AddMemberModal({ visible, onClose, shopDocId, shopData, onSaved }: {
  visible: boolean; onClose: () => void; shopDocId: string; shopData: ShopData | null; onSaved: () => void;
}) {
  const [name,     setName]     = useState('');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [confirm,  setConfirm]  = useState('');
  const [role,     setRole]     = useState<'manager' | 'staff'>('staff');
  const [saving,   setSaving]   = useState(false);
  const [showPass, setShowPass] = useState(false);

  const reset = () => { setName(''); setEmail(''); setPassword(''); setConfirm(''); setRole('staff'); };

  const handleAdd = async () => {
    if (!name.trim())  { Alert.alert('Required', 'Enter member name'); return; }
    if (!email.trim() || !email.includes('@')) { Alert.alert('Required', 'Enter a valid email'); return; }
    if (password.length < 6) { Alert.alert('Weak Password', 'Password must be at least 6 characters'); return; }
    if (password !== confirm) { Alert.alert('Mismatch', 'Passwords do not match'); return; }
    setSaving(true);
    try {
      // Step 1: Create Firebase Auth account for the staff member
      const uid = await createStaffAccount(email.trim().toLowerCase(), password);

      // Step 2: Write their Firestore user doc with role + linkedDoctorId
      await setDoc(doc(db, 'users', uid), {
        name:            name.trim(),
        email:           email.trim().toLowerCase(),
        role,
        linkedDoctorId:  shopData?.doctorId || '',
        shopId:          shopData?.shopId   || '',
        createdAt:       Timestamp.now(),
        expoPushToken:   null,
      });

      // Step 3: Add to shop's staff array
      const member: StaffMember = {
        email:   email.trim().toLowerCase(),
        name:    name.trim(),
        role,
        uid,
        addedAt: Timestamp.now(),
      };
      await updateDoc(doc(db, 'shops', shopDocId), { staff: arrayUnion(member) });

      const savedEmail    = email.trim().toLowerCase();
      const savedPassword = password;
      reset();
      onSaved();
      onClose();

      // Show credentials so doctor can share with staff
      Alert.alert(
        `✅ ${role === 'manager' ? 'Manager' : 'Staff'} Account Created!`,
        `Share these login credentials with ${name.trim()}:\n\n📧 Email: ${savedEmail}\n🔑 Password: ${savedPassword}\n\nThey can log in on the Zeyphra Health app immediately.`,
        [
          { text: 'Copy Credentials', onPress: () => Clipboard.setString(`Email: ${savedEmail}\nPassword: ${savedPassword}`) },
          { text: 'Done' },
        ]
      );
    } catch (e: any) {
      let msg = e.message || 'Failed to create account';
      if (e.code === 'auth/email-already-in-use') msg = 'This email is already registered. Ask them to log in and you can link them by email.';
      Alert.alert('Error', msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={M.overlay} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
        <ScrollView keyboardShouldPersistTaps="handled">
          <View style={M.sheet}>
            <View style={M.pill} />
            <Text style={M.title}>Add Team Member</Text>
            <Text style={M.sub}>Creates their login account instantly</Text>

            {/* Role Selector */}
            <View style={M.roleRow}>
              {(['manager', 'staff'] as const).map(r => (
                <TouchableOpacity
                  key={r}
                  style={[M.roleChip, role === r && (r === 'manager' ? M.roleChipManager : M.roleChipStaff)]}
                  onPress={() => setRole(r)}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={r === 'manager' ? 'shield-outline' : 'person-outline'}
                    size={16}
                    color={role === r ? (r === 'manager' ? C.purple : C.accent) : C.textMuted}
                  />
                  <View>
                    <Text style={[M.roleChipTitle, role === r && { color: r === 'manager' ? C.purple : C.accent }]}>
                      {r === 'manager' ? 'Manager' : 'Staff'}
                    </Text>
                    <Text style={M.roleChipSub}>
                      {r === 'manager' ? 'Full clinic + shop access' : 'Orders & products only'}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>

            {/* Name */}
            <Text style={M.fieldLabel}>Full Name</Text>
            <View style={M.inputWrap}>
              <Ionicons name="person-outline" size={16} color={C.textMuted} />
              <TextInput style={M.input} value={name} onChangeText={setName}
                placeholder="Their full name" placeholderTextColor={C.textMuted} />
            </View>

            {/* Email */}
            <Text style={M.fieldLabel}>Email Address</Text>
            <View style={M.inputWrap}>
              <Ionicons name="mail-outline" size={16} color={C.textMuted} />
              <TextInput style={M.input} value={email} onChangeText={setEmail}
                placeholder="Their email for login" placeholderTextColor={C.textMuted}
                keyboardType="email-address" autoCapitalize="none" />
            </View>

            {/* Password */}
            <Text style={M.fieldLabel}>Set a Temporary Password</Text>
            <View style={M.inputWrap}>
              <Ionicons name="lock-closed-outline" size={16} color={C.textMuted} />
              <TextInput style={M.input} value={password} onChangeText={setPassword}
                placeholder="Min 6 characters" placeholderTextColor={C.textMuted}
                secureTextEntry={!showPass} />
              <TouchableOpacity onPress={() => setShowPass(v => !v)}>
                <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={16} color={C.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Confirm Password */}
            <Text style={M.fieldLabel}>Confirm Password</Text>
            <View style={[M.inputWrap, confirm.length > 0 && password !== confirm && { borderColor: C.red + '80' }]}>
              <Ionicons name="lock-closed-outline" size={16} color={C.textMuted} />
              <TextInput style={M.input} value={confirm} onChangeText={setConfirm}
                placeholder="Re-enter password" placeholderTextColor={C.textMuted}
                secureTextEntry={!showPass} />
              {confirm.length > 0 && (
                <Ionicons
                  name={password === confirm ? 'checkmark-circle' : 'close-circle'}
                  size={16}
                  color={password === confirm ? C.green : C.red}
                />
              )}
            </View>

            {/* Info box */}
            <View style={[M.accessBox, { borderColor: C.accent + '40', backgroundColor: C.accentFaded }]}>
              <Ionicons name="information-circle-outline" size={14} color={C.accent} />
              <Text style={[M.accessText, { color: C.accent }]}>
                After adding, you'll see their email + password to share with them. They log in on the Zeyphra Health app with these credentials.
              </Text>
            </View>

            <TouchableOpacity
              style={[M.addBtn, saving && { opacity: 0.6 }, { backgroundColor: role === 'manager' ? C.purple : C.accent }]}
              onPress={handleAdd} disabled={saving} activeOpacity={0.85}
            >
              {saving
                ? <ActivityIndicator color="#fff" size="small" />
                : <><Ionicons name="person-add-outline" size={18} color="#fff" /><Text style={M.addBtnText}>Create {role === 'manager' ? 'Manager' : 'Staff'} Account</Text></>
              }
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const M = StyleSheet.create({
  overlay:       { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet:         { backgroundColor: C.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, paddingTop: 12, paddingBottom: 44, shadowColor: '#000', shadowOffset: { width: 0, height: -8 }, shadowOpacity: 0.5, shadowRadius: 20, elevation: 20 },
  pill:          { width: 38, height: 4, borderRadius: 2, backgroundColor: C.border, alignSelf: 'center', marginBottom: 20 },
  title:         { fontSize: 20, fontWeight: '800', color: C.text, marginBottom: 4 },
  sub:           { fontSize: 13, color: C.textMuted, marginBottom: 20 },
  roleRow:       { flexDirection: 'row', gap: 12, marginBottom: 20 },
  roleChip:      { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderRadius: 14, padding: 14, borderWidth: 1.5, borderColor: C.border },
  roleChipManager: { backgroundColor: C.purpleFaded, borderColor: C.purple + '60' },
  roleChipStaff:   { backgroundColor: C.accentFaded, borderColor: C.accent + '60' },
  roleChipTitle: { fontSize: 13, fontWeight: '700', color: C.textSub },
  roleChipSub:   { fontSize: 10, color: C.textMuted, marginTop: 1 },
  fieldLabel:    { fontSize: 12, fontWeight: '700', color: C.textSub, marginBottom: 8, letterSpacing: 0.5, textTransform: 'uppercase' },
  inputWrap:     { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderRadius: 13, paddingHorizontal: 14, height: 50, borderWidth: 1, borderColor: C.border, marginBottom: 16 },
  input:         { flex: 1, fontSize: 15, color: C.text },
  accessBox:     { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 12, padding: 12, marginBottom: 20, borderWidth: 1 },
  accessText:    { flex: 1, fontSize: 12, lineHeight: 18, fontWeight: '500' },
  addBtn:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 16, height: 52 },
  addBtnText:    { fontSize: 15, fontWeight: '800', color: '#fff' },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function ShopDashboard() {
  const { user } = useAuth();
  const router   = useRouter();
  const [shop,        setShop]        = useState<ShopData | null>(null);
  const [loading,     setLoading]     = useState(true);
  const [addModal,    setAddModal]    = useState(false);

  // ── Fetch shop ──────────────────────────────────────────────────────────────
  const fetchShop = async () => {
    if (!user?.uid) return;
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'shops'), where('doctorId', '==', user.uid)));
      if (!snap.empty) {
        const d = snap.docs[0];
        setShop({ docId: d.id, ...(d.data() as any) });
      } else {
        router.replace('/(doctor)/shop-register');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { fetchShop(); }, [user?.uid]));

  const removeStaff = async (member: StaffMember) => {
    if (!shop) return;
    Alert.alert('Remove Member', `Remove ${member.name} from your team?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive', onPress: async () => {
          try {
            await updateDoc(doc(db, 'shops', shop.docId), { staff: arrayRemove(member) });
            fetchShop();
          } catch (e: any) { Alert.alert('Error', e.message); }
        }
      }
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', alignItems: 'center' }} edges={['top']}>
        <ActivityIndicator size="large" color={C.accent} />
        <Text style={{ color: C.textMuted, marginTop: 14, fontSize: 13 }}>Loading pharmacy…</Text>
      </SafeAreaView>
    );
  }

  if (!shop) return null;

  const managers = shop.staff?.filter(s => s.role === 'manager') || [];
  const staffList = shop.staff?.filter(s => s.role === 'staff') || [];

  return (
    <SafeAreaView style={S.root} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      {/* Header */}
      <View style={S.header}>
        <TouchableOpacity onPress={() => router.back()} style={S.backBtn}>
          <Ionicons name="arrow-back" size={22} color={C.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={S.headerTitle}>{shop.shopName}</Text>
          <View style={S.statusRow}>
            <View style={S.statusDot} />
            <Text style={S.statusText}>Active · {shop.shopId}</Text>
          </View>
        </View>
        <TouchableOpacity style={S.addBtn} onPress={() => setAddModal(true)} activeOpacity={0.8}>
          <Ionicons name="person-add-outline" size={16} color={C.accent} />
          <Text style={S.addBtnText}>Add Team</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={S.scroll}>

        {/* Shop ID Card */}
        <View style={S.shopIdCard}>
          <View style={S.shopIdLeft}>
            <Text style={S.shopIdLabel}>Your Shop ID</Text>
            <Text style={S.shopIdValue}>{shop.shopId}</Text>
            <Text style={S.shopIdSub}>Use this ID for invoices and references</Text>
          </View>
          <View style={S.shopIdIcon}>
            <Ionicons name="storefront" size={28} color={C.accent} />
          </View>
        </View>

        {/* Quick Actions */}
        <Text style={S.sectionTitle}>Quick Actions</Text>
        <View style={S.actionsGrid}>
          <TouchableOpacity style={[S.actionCard, { borderColor: C.accent + '40' }]}
            onPress={() => router.push('/(doctor)/addmedicines')} activeOpacity={0.8}>
            <View style={[S.actionIcon, { backgroundColor: C.accentFaded }]}>
              <Ionicons name="add-circle-outline" size={24} color={C.accent} />
            </View>
            <Text style={[S.actionLabel, { color: C.accent }]}>Add Products</Text>
            <Text style={S.actionSub}>List medicines for sale</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[S.actionCard, { borderColor: C.purple + '40' }]}
            onPress={() => {}} activeOpacity={0.8}>
            <View style={[S.actionIcon, { backgroundColor: C.purpleFaded }]}>
              <Ionicons name="receipt-outline" size={24} color={C.purple} />
            </View>
            <Text style={[S.actionLabel, { color: C.purple }]}>Orders</Text>
            <Text style={S.actionSub}>View & manage orders</Text>
          </TouchableOpacity>
        </View>

        {/* Shop Info */}
        <Text style={S.sectionTitle}>Shop Information</Text>
        <View style={S.infoCard}>
          <InfoRow icon="location-outline" label="Address" value={`${shop.address}, ${shop.pincode}`} />
          <InfoRow icon="call-outline" label="Phone" value={shop.phone} />
          <InfoRow icon="person-outline" label="Owner" value={shop.ownerName} />
          <InfoRow icon="card-outline" label="PAN" value={shop.pan} />
          <InfoRow icon="receipt-outline" label="GSTIN" value={shop.gstin} />
          <InfoRow icon="finger-print-outline" label="Aadhar" value={'XXXX XXXX ' + shop.aadhar?.slice(-4)} last />
        </View>

        {/* Managers */}
        <View style={S.sectionHeader}>
          <Text style={S.sectionTitle}>Managers ({managers.length})</Text>
          <TouchableOpacity onPress={() => setAddModal(true)}>
            <Text style={S.addLink}>+ Add</Text>
          </TouchableOpacity>
        </View>
        {managers.length === 0 ? (
          <View style={S.emptyCard}>
            <Ionicons name="shield-outline" size={28} color={C.textMuted} />
            <Text style={S.emptyText}>No managers yet</Text>
            <Text style={S.emptySub}>Managers get full clinic & pharmacy access</Text>
          </View>
        ) : managers.map((m, i) => (
          <MemberCard key={i} member={m} onRemove={() => removeStaff(m)} />
        ))}

        {/* Staff */}
        <View style={S.sectionHeader}>
          <Text style={S.sectionTitle}>Staff ({staffList.length})</Text>
          <TouchableOpacity onPress={() => setAddModal(true)}>
            <Text style={[S.addLink, { color: C.accent }]}>+ Add</Text>
          </TouchableOpacity>
        </View>
        {staffList.length === 0 ? (
          <View style={S.emptyCard}>
            <Ionicons name="people-outline" size={28} color={C.textMuted} />
            <Text style={S.emptyText}>No staff added</Text>
            <Text style={S.emptySub}>Staff can manage orders and add products</Text>
          </View>
        ) : staffList.map((m, i) => (
          <MemberCard key={i} member={m} onRemove={() => removeStaff(m)} />
        ))}

        <View style={{ height: 40 }} />
      </ScrollView>

      <AddMemberModal
        visible={addModal}
        onClose={() => setAddModal(false)}
        shopDocId={shop.docId}
        shopData={shop}
        onSaved={fetchShop}
      />
    </SafeAreaView>
  );
}

// ─── Member Card ──────────────────────────────────────────────────────────────
function MemberCard({ member, onRemove }: { member: StaffMember; onRemove: () => void }) {
  const isManager = member.role === 'manager';
  const color = isManager ? C.purple : C.accent;
  const faded = isManager ? C.purpleFaded : C.accentFaded;
  return (
    <View style={MC.card}>
      <View style={[MC.avatar, { backgroundColor: faded }]}>
        <Ionicons name={isManager ? 'shield-outline' : 'person-outline'} size={18} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={MC.name}>{member.name}</Text>
        <Text style={MC.email}>{member.email}</Text>
        <View style={[MC.badge, { backgroundColor: faded }]}>
          <Text style={[MC.badgeText, { color }]}>{isManager ? 'Manager — Full Access' : 'Staff — Limited Access'}</Text>
        </View>
      </View>
      <TouchableOpacity style={MC.removeBtn} onPress={onRemove}>
        <Ionicons name="trash-outline" size={16} color={C.red} />
      </TouchableOpacity>
    </View>
  );
}
const MC = StyleSheet.create({
  card:     { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: C.border },
  avatar:   { width: 46, height: 46, borderRadius: 23, justifyContent: 'center', alignItems: 'center' },
  name:     { fontSize: 14, fontWeight: '700', color: C.text },
  email:    { fontSize: 12, color: C.textMuted, marginTop: 2 },
  badge:    { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, alignSelf: 'flex-start', marginTop: 5 },
  badgeText:{ fontSize: 11, fontWeight: '700' },
  removeBtn:{ padding: 6 },
});

// ─── Info Row ─────────────────────────────────────────────────────────────────
function InfoRow({ icon, label, value, last }: any) {
  return (
    <View style={[IR.row, !last && IR.rowBorder]}>
      <Ionicons name={icon} size={14} color={C.textMuted} />
      <Text style={IR.label}>{label}</Text>
      <Text style={IR.value}>{value}</Text>
    </View>
  );
}
const IR = StyleSheet.create({
  row:      { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 11 },
  rowBorder:{ borderBottomWidth: 1, borderBottomColor: C.border },
  label:    { fontSize: 12, color: C.textMuted, width: 60 },
  value:    { flex: 1, fontSize: 13, color: C.text, fontWeight: '600', textAlign: 'right' },
});

const S = StyleSheet.create({
  root:         { flex: 1, backgroundColor: C.bg },
  header:       { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.border, gap: 14 },
  backBtn:      { width: 36, height: 36, justifyContent: 'center' },
  headerTitle:  { fontSize: 17, fontWeight: '800', color: C.text },
  statusRow:    { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  statusDot:    { width: 7, height: 7, borderRadius: 4, backgroundColor: C.green },
  statusText:   { fontSize: 12, color: C.green, fontWeight: '600' },
  addBtn:       { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.accentFaded, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: C.accent + '40' },
  addBtnText:   { fontSize: 12, fontWeight: '700', color: C.accent },
  scroll:       { paddingHorizontal: 20, paddingTop: 18 },
  shopIdCard:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.card, borderRadius: 18, padding: 18, marginBottom: 22, borderWidth: 1, borderColor: C.accent + '30' },
  shopIdLeft:   { flex: 1 },
  shopIdLabel:  { fontSize: 11, color: C.textMuted, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' },
  shopIdValue:  { fontSize: 22, fontWeight: '900', color: C.accent, marginTop: 4, letterSpacing: 1 },
  shopIdSub:    { fontSize: 11, color: C.textMuted, marginTop: 4 },
  shopIdIcon:   { width: 56, height: 56, borderRadius: 28, backgroundColor: C.accentFaded, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: C.accent + '30' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: C.text, marginBottom: 12 },
  sectionHeader:{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  addLink:      { fontSize: 13, fontWeight: '700', color: C.purple },
  actionsGrid:  { flexDirection: 'row', gap: 12, marginBottom: 24 },
  actionCard:   { flex: 1, backgroundColor: C.card, borderRadius: 16, padding: 16, borderWidth: 1, alignItems: 'center', gap: 8 },
  actionIcon:   { width: 52, height: 52, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  actionLabel:  { fontSize: 14, fontWeight: '800' },
  actionSub:    { fontSize: 11, color: C.textMuted, textAlign: 'center' },
  infoCard:     { backgroundColor: C.card, borderRadius: 16, paddingHorizontal: 16, marginBottom: 24, borderWidth: 1, borderColor: C.border },
  emptyCard:    { backgroundColor: C.card, borderRadius: 14, padding: 28, alignItems: 'center', borderWidth: 1, borderColor: C.border, marginBottom: 20, gap: 6 },
  emptyText:    { fontSize: 14, fontWeight: '700', color: C.text },
  emptySub:     { fontSize: 12, color: C.textMuted, textAlign: 'center' },
});
