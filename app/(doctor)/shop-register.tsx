import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, StatusBar, Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { collection, addDoc, query, where, getDocs, Timestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../../context/AuthContext';

// ─── Design Tokens ─────────────────────────────────────────────────────────────
const C = {
  bg:          '#0B0B0C',
  surface:     '#131315',
  card:        '#1A1A1E',
  border:      'rgba(255,255,255,0.07)',
  accent:      '#dab76e',
  accentFaded: 'rgba(218,183,110,0.13)',
  green:       '#34D399',
  greenFaded:  'rgba(52,211,153,0.13)',
  red:         '#F87171',
  redFaded:    'rgba(248,113,113,0.13)',
  text:        '#F5F0E8',
  textSub:     'rgba(245,240,232,0.55)',
  textMuted:   'rgba(245,240,232,0.30)',
};

// ─── Generate Shop ID ──────────────────────────────────────────────────────────
function generateShopId(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let id = 'SHOP-';
  for (let i = 0; i < 6; i++) id += chars[Math.floor(Math.random() * chars.length)];
  return id;
}

// ─── Step Indicators ──────────────────────────────────────────────────────────
function StepBar({ step }: { step: number }) {
  const steps = ['Shop Info', 'KYC Details', 'Review'];
  return (
    <View style={SB.wrap}>
      {steps.map((label, i) => {
        const idx = i + 1;
        const done   = step > idx;
        const active = step === idx;
        return (
          <React.Fragment key={label}>
            <View style={SB.item}>
              <View style={[SB.dot, done && SB.dotDone, active && SB.dotActive]}>
                {done
                  ? <Ionicons name="checkmark" size={12} color="#0B0B0C" />
                  : <Text style={[SB.dotTxt, active && SB.dotTxtActive]}>{idx}</Text>}
              </View>
              <Text style={[SB.label, active && SB.labelActive]}>{label}</Text>
            </View>
            {i < 2 && <View style={[SB.line, done && SB.lineDone]} />}
          </React.Fragment>
        );
      })}
    </View>
  );
}
const SB = StyleSheet.create({
  wrap:         { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 20 },
  item:         { alignItems: 'center', gap: 5 },
  dot:          { width: 28, height: 28, borderRadius: 14, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.border, justifyContent: 'center', alignItems: 'center' },
  dotActive:    { borderColor: C.accent, backgroundColor: C.accentFaded },
  dotDone:      { backgroundColor: C.accent, borderColor: C.accent },
  dotTxt:       { fontSize: 11, fontWeight: '700', color: C.textMuted },
  dotTxtActive: { color: C.accent },
  label:        { fontSize: 10, fontWeight: '600', color: C.textMuted, letterSpacing: 0.3 },
  labelActive:  { color: C.accent },
  line:         { flex: 1, height: 1.5, backgroundColor: C.border, marginBottom: 18 },
  lineDone:     { backgroundColor: C.accent },
});

// ─── Input Field ──────────────────────────────────────────────────────────────
function Field({ label, value, onChangeText, placeholder, keyboardType, maxLength, multiline, required, icon }: any) {
  return (
    <View style={F.group}>
      <Text style={F.label}>{label}{required && <Text style={{ color: C.red }}> *</Text>}</Text>
      <View style={[F.wrap, multiline && F.wrapMulti]}>
        {icon && <Ionicons name={icon} size={16} color={C.textMuted} />}
        <TextInput
          style={[F.input, multiline && F.inputMulti]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={C.textMuted}
          keyboardType={keyboardType || 'default'}
          maxLength={maxLength}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          autoCapitalize={keyboardType === 'email-address' ? 'none' : 'characters'}
        />
        {maxLength && <Text style={F.counter}>{value.length}/{maxLength}</Text>}
      </View>
    </View>
  );
}
const F = StyleSheet.create({
  group:      { marginBottom: 16 },
  label:      { fontSize: 12, fontWeight: '700', color: C.textSub, marginBottom: 8, letterSpacing: 0.5, textTransform: 'uppercase' },
  wrap:       { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderRadius: 14, paddingHorizontal: 14, height: 50, borderWidth: 1, borderColor: C.border },
  wrapMulti:  { height: 'auto' as any, alignItems: 'flex-start', paddingVertical: 12 },
  input:      { flex: 1, fontSize: 15, color: C.text, fontWeight: '500' },
  inputMulti: { minHeight: 70, textAlignVertical: 'top' },
  counter:    { fontSize: 11, color: C.textMuted },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function ShopRegisterScreen() {
  const { user } = useAuth();
  const router   = useRouter();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  // Step 1: Shop Info
  const [shopName,   setShopName]   = useState('');
  const [address,    setAddress]    = useState('');
  const [pincode,    setPincode]    = useState('');
  const [phone,      setPhone]      = useState('');

  // Step 2: KYC
  const [ownerName,  setOwnerName]  = useState('');
  const [pan,        setPan]        = useState('');
  const [gstin,      setGstin]      = useState('');
  const [aadhar,     setAadhar]     = useState('');

  // ── Validation ──────────────────────────────────────────────────────────────
  const validateStep1 = () => {
    if (!shopName.trim())  { Alert.alert('Required', 'Enter your pharmacy shop name'); return false; }
    if (!address.trim())   { Alert.alert('Required', 'Enter the shop address'); return false; }
    if (!pincode.trim() || pincode.length !== 6) { Alert.alert('Required', 'Enter a valid 6-digit pincode'); return false; }
    if (!phone.trim() || phone.length < 10) { Alert.alert('Required', 'Enter a valid phone number'); return false; }
    return true;
  };

  const validateStep2 = () => {
    if (!ownerName.trim()) { Alert.alert('Required', 'Enter owner name'); return false; }
    if (!pan.trim() || pan.length !== 10) { Alert.alert('Invalid PAN', 'PAN must be exactly 10 characters'); return false; }
    if (!gstin.trim() || gstin.length !== 15) { Alert.alert('Invalid GSTIN', 'GSTIN must be exactly 15 characters'); return false; }
    if (!aadhar.trim() || aadhar.length !== 12) { Alert.alert('Invalid Aadhar', 'Aadhar must be exactly 12 digits'); return false; }
    return true;
  };

  // ── Submit ──────────────────────────────────────────────────────────────────
  const handleRegister = async () => {
    if (!user?.uid) return;
    setSaving(true);
    try {
      // Check if doctor already has a shop
      const existing = await getDocs(query(collection(db, 'shops'), where('doctorId', '==', user.uid)));
      if (!existing.empty) {
        Alert.alert('Already Registered', 'Your pharmacy is already registered.');
        router.replace('/(doctor)/shop-dashboard');
        return;
      }

      // Ensure unique shop ID
      let shopId = generateShopId();
      let idCheck = await getDocs(query(collection(db, 'shops'), where('shopId', '==', shopId)));
      while (!idCheck.empty) {
        shopId = generateShopId();
        idCheck = await getDocs(query(collection(db, 'shops'), where('shopId', '==', shopId)));
      }

      await addDoc(collection(db, 'shops'), {
        doctorId:   user.uid,
        shopId,
        shopName:   shopName.trim(),
        address:    address.trim(),
        pincode:    pincode.trim(),
        phone:      phone.trim(),
        ownerName:  ownerName.trim(),
        pan:        pan.trim().toUpperCase(),
        gstin:      gstin.trim().toUpperCase(),
        aadhar:     aadhar.trim(),
        status:     'active',
        managers:   [],
        staff:      [],
        createdAt:  Timestamp.now(),
      });

      Alert.alert(
        '🎉 Shop Registered!',
        `Your pharmacy "${shopName.trim()}" has been registered.\nShop ID: ${shopId}`,
        [{ text: 'Go to Shop Dashboard', onPress: () => router.replace('/(doctor)/shop-dashboard') }]
      );
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to register shop');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={S.root} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>

        {/* Header */}
        <View style={S.header}>
          <TouchableOpacity onPress={() => step > 1 ? setStep(s => s - 1) : router.back()} style={S.backBtn}>
            <Ionicons name="arrow-back" size={22} color={C.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={S.headerTitle}>Register Pharmacy</Text>
            <Text style={S.headerSub}>Set up your clinic's pharmacy shop</Text>
          </View>
          <View style={S.shopIcon}>
            <Ionicons name="storefront" size={20} color={C.accent} />
          </View>
        </View>

        <StepBar step={step} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={S.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── STEP 1: Shop Info ── */}
          {step === 1 && (
            <>
              <Text style={S.sectionTitle}>Pharmacy Details</Text>
              <Text style={S.sectionSub}>Basic information about your pharmacy shop</Text>
              <Field label="Shop / Pharmacy Name" value={shopName} onChangeText={setShopName}
                placeholder="e.g. Dr. Sharma's Medicals" required icon="storefront-outline" />
              <Field label="Full Address" value={address} onChangeText={setAddress}
                placeholder="Shop No., Street, Area, City" required icon="location-outline" multiline />
              <Field label="Pincode" value={pincode} onChangeText={setPincode}
                placeholder="6-digit pincode" keyboardType="numeric" maxLength={6} required icon="map-outline" />
              <Field label="Shop Contact Number" value={phone} onChangeText={setPhone}
                placeholder="10-digit mobile number" keyboardType="phone-pad" maxLength={10} required icon="call-outline" />
            </>
          )}

          {/* ── STEP 2: KYC ── */}
          {step === 2 && (
            <>
              <Text style={S.sectionTitle}>Owner KYC</Text>
              <Text style={S.sectionSub}>Government documents for shop verification</Text>

              <View style={S.kycBanner}>
                <Ionicons name="shield-checkmark-outline" size={18} color={C.accent} />
                <Text style={S.kycBannerText}>
                  Your documents are stored securely and used only for shop verification purposes.
                </Text>
              </View>

              <Field label="Owner / Proprietor Name" value={ownerName} onChangeText={setOwnerName}
                placeholder="As per government documents" required icon="person-outline" />
              <Field label="PAN Number" value={pan} onChangeText={(t: string) => setPan(t.toUpperCase())}
                placeholder="ABCDE1234F (10 characters)" maxLength={10} required icon="card-outline" />
              <Field label="GSTIN" value={gstin} onChangeText={(t: string) => setGstin(t.toUpperCase())}
                placeholder="15-character GST number" maxLength={15} required icon="receipt-outline" />
              <Field label="Aadhar Number" value={aadhar} onChangeText={setAadhar}
                placeholder="12-digit Aadhar number" keyboardType="numeric" maxLength={12} required icon="finger-print-outline" />
            </>
          )}

          {/* ── STEP 3: Review ── */}
          {step === 3 && (
            <>
              <Text style={S.sectionTitle}>Review & Confirm</Text>
              <Text style={S.sectionSub}>Verify your details before submitting</Text>

              <View style={S.reviewCard}>
                <Text style={S.reviewSection}>📦 Shop Details</Text>
                <ReviewRow label="Shop Name"    value={shopName} />
                <ReviewRow label="Address"      value={address} />
                <ReviewRow label="Pincode"      value={pincode} />
                <ReviewRow label="Phone"        value={phone} />
              </View>

              <View style={S.reviewCard}>
                <Text style={S.reviewSection}>🔐 KYC Documents</Text>
                <ReviewRow label="Owner Name"  value={ownerName} />
                <ReviewRow label="PAN"         value={pan} />
                <ReviewRow label="GSTIN"       value={gstin} />
                <ReviewRow label="Aadhar"      value={'XXXX XXXX ' + aadhar.slice(-4)} />
              </View>

              <View style={S.noticeBox}>
                <Ionicons name="information-circle-outline" size={15} color={C.accent} />
                <Text style={S.noticeText}>
                  A unique Shop ID will be generated after registration. Your pharmacy will be instantly active.
                </Text>
              </View>
            </>
          )}

          <View style={{ height: 20 }} />
        </ScrollView>

        {/* Footer Button */}
        <View style={S.footer}>
          {step < 3 ? (
            <TouchableOpacity
              style={S.nextBtn}
              onPress={() => {
                if (step === 1 && validateStep1()) setStep(2);
                else if (step === 2 && validateStep2()) setStep(3);
              }}
              activeOpacity={0.85}
            >
              <Text style={S.nextBtnText}>Continue</Text>
              <Ionicons name="arrow-forward" size={18} color="#0B0B0C" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[S.nextBtn, saving && { opacity: 0.6 }]}
              onPress={handleRegister}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving
                ? <ActivityIndicator color="#0B0B0C" size="small" />
                : <><Ionicons name="checkmark-circle" size={20} color="#0B0B0C" /><Text style={S.nextBtnText}>Register Pharmacy</Text></>
              }
            </TouchableOpacity>
          )}
        </View>

      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={RR.row}>
      <Text style={RR.label}>{label}</Text>
      <Text style={RR.value}>{value}</Text>
    </View>
  );
}
const RR = StyleSheet.create({
  row:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border },
  label: { fontSize: 12, color: C.textMuted, fontWeight: '600', flex: 1 },
  value: { fontSize: 13, color: C.text, fontWeight: '600', flex: 1.5, textAlign: 'right' },
});

const S = StyleSheet.create({
  root:        { flex: 1, backgroundColor: C.bg },
  header:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.border, gap: 14 },
  backBtn:     { width: 36, height: 36, justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: C.text },
  headerSub:   { fontSize: 12, color: C.textMuted, marginTop: 2 },
  shopIcon:    { width: 42, height: 42, borderRadius: 21, backgroundColor: C.accentFaded, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: C.accent + '40' },
  scroll:      { paddingHorizontal: 20, paddingTop: 8 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: C.text, marginBottom: 4, letterSpacing: -0.3 },
  sectionSub:  { fontSize: 13, color: C.textMuted, marginBottom: 20, lineHeight: 19 },
  kycBanner:   { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: C.accentFaded, borderRadius: 14, padding: 14, marginBottom: 20, borderWidth: 1, borderColor: C.accent + '30' },
  kycBannerText: { flex: 1, fontSize: 12, color: C.textSub, lineHeight: 18 },
  reviewCard:  { backgroundColor: C.card, borderRadius: 16, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: C.border },
  reviewSection: { fontSize: 13, fontWeight: '800', color: C.accent, marginBottom: 10 },
  noticeBox:   { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: C.accentFaded, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: C.accent + '30' },
  noticeText:  { flex: 1, fontSize: 12, color: C.textSub, lineHeight: 18 },
  footer:      { paddingHorizontal: 20, paddingVertical: 16, borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.surface },
  nextBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: C.accent, borderRadius: 16, height: 54, shadowColor: C.accent, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 14, elevation: 8 },
  nextBtnText: { fontSize: 16, fontWeight: '800', color: '#0B0B0C', letterSpacing: 0.2 },
});
