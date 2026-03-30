import React, { useState, useRef, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  Alert, ActivityIndicator, StyleSheet, StatusBar, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { collection, addDoc, Timestamp, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useFocusEffect } from 'expo-router';

// ─── Design Tokens (Zeyphra Health Deep Space Gold/Purple) ────────────────────────────────────────
const C = {
  bg:          '#0B0B0C',
  surface:     '#131315',
  surfaceAlt:  '#1A1A1E',
  border:      'rgba(255,255,255,0.07)',
  accent:      '#dab76e',
  accentFaded: 'rgba(218,183,110,0.13)',
  text:        '#F5F0E8',
  textSub:     'rgba(245,240,232,0.55)',
  textMuted:   'rgba(245,240,232,0.30)',
  red:         '#F87171',
  green:       '#34D399',
};

const CATEGORIES = ['Antibiotic', 'Analgesic', 'Antiviral', 'Vitamin', 'Cardiac', 'Diabetes', 'Gastro', 'Neuro', 'Other'];

const AddProduct = () => {
  const { user }    = useAuth();
  const router      = useRouter();
  const [name, setName]           = useState('');
  const [description, setDesc]    = useState('');
  const [price, setPrice]         = useState('');
  const [category, setCategory]   = useState('');
  const [stock, setStock]         = useState('');
  const [loading, setLoading]     = useState(false);
  const [shopId, setShopId]       = useState<string | null>(null);
  const [checking, setChecking]   = useState(true);

  // ── Gate: must have a registered shop ──────────────────────────────────────
  useFocusEffect(useCallback(() => {
    if (!user?.uid) return;
    (async () => {
      setChecking(true);
      const snap = await getDocs(query(collection(db, 'shops'), where('doctorId', '==', user.uid)));
      if (snap.empty) {
        router.replace('/(doctor)/shop-register');
      } else {
        const shopData = snap.docs[0].data() as any;
        setShopId(shopData.shopId);
      }
      setChecking(false);
    })();
  }, [user?.uid]));

  const handleSubmit = async () => {
    if (!name.trim())        { Alert.alert('Required', 'Enter medicine name'); return; }
    if (!description.trim()) { Alert.alert('Required', 'Enter a description'); return; }
    if (!price || parseFloat(price) <= 0) { Alert.alert('Required', 'Enter a valid price'); return; }
    if (!category.trim())    { Alert.alert('Required', 'Select or type a category'); return; }
    if (!stock || parseInt(stock) < 0) { Alert.alert('Required', 'Enter valid stock quantity'); return; }
    if (!user || !shopId)    { Alert.alert('Error', 'Shop not registered'); return; }

    setLoading(true);
    try {
      await addDoc(collection(db, 'products'), {
        name: name.trim(),
        description: description.trim(),
        price: parseFloat(price),
        category: category.trim(),
        stock: parseInt(stock),
        shopId,
        doctorId: user.uid,
        createdAt: Timestamp.now(),
        isActive: true,
      });
      Alert.alert('✅ Added', `${name.trim()} has been added to your inventory.`);
      setName(''); setDesc(''); setPrice(''); setCategory(''); setStock('');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to add medicine');
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', alignItems: 'center' }} edges={['top']}>
        <ActivityIndicator size="large" color={C.accent} />
        <Text style={{ color: C.textMuted, marginTop: 14, fontSize: 13 }}>Checking pharmacy…</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={S.root} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      {/* Header */}
      <View style={S.header}>
        <View style={S.headerLeft}>
          <Text style={S.title}>Add Medicine</Text>
          <Text style={S.subtitle}>Inventory & product management</Text>
        </View>
        <View style={S.headerIcon}>
          <Ionicons name="medkit" size={22} color={C.accent} />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={S.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {/* Medicine Name */}
        <View style={S.group}>
          <Text style={S.label}>Medicine Name *</Text>
          <View style={S.inputWrap}>
            <Ionicons name="cube-outline" size={16} color={C.textMuted} />
            <TextInput
              style={S.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Amoxicillin 500mg"
              placeholderTextColor={C.textMuted}
            />
          </View>
        </View>

        {/* Description */}
        <View style={S.group}>
          <Text style={S.label}>Description *</Text>
          <TextInput
            style={[S.inputPlain, S.textarea]}
            value={description}
            onChangeText={setDesc}
            placeholder="What does this medicine treat? Dosage info, etc."
            placeholderTextColor={C.textMuted}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />
        </View>

        {/* Price & Stock */}
        <View style={S.row}>
          <View style={[S.group, { flex: 1 }]}>
            <Text style={S.label}>Price (₹) *</Text>
            <View style={S.inputWrap}>
              <Text style={S.rupee}>₹</Text>
              <TextInput
                style={S.input}
                value={price}
                onChangeText={setPrice}
                placeholder="0.00"
                placeholderTextColor={C.textMuted}
                keyboardType="decimal-pad"
              />
            </View>
          </View>
          <View style={[S.group, { flex: 1 }]}>
            <Text style={S.label}>Stock *</Text>
            <View style={S.inputWrap}>
              <Ionicons name="layers-outline" size={16} color={C.textMuted} />
              <TextInput
                style={S.input}
                value={stock}
                onChangeText={setStock}
                placeholder="Units"
                placeholderTextColor={C.textMuted}
                keyboardType="numeric"
              />
            </View>
          </View>
        </View>

        {/* Category Quick Select */}
        <View style={S.group}>
          <Text style={S.label}>Category *</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }} contentContainerStyle={{ gap: 8 }}>
            {CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[S.catChip, category === cat && S.catChipActive]}
                onPress={() => setCategory(cat)}
                activeOpacity={0.75}
              >
                <Text style={[S.catChipText, category === cat && S.catChipTextActive]}>{cat}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <View style={S.inputWrap}>
            <Ionicons name="pricetag-outline" size={16} color={C.textMuted} />
            <TextInput
              style={S.input}
              value={category}
              onChangeText={setCategory}
              placeholder="Or type a custom category"
              placeholderTextColor={C.textMuted}
            />
          </View>
        </View>

        {/* Info Banner */}
        <View style={S.infoBanner}>
          <Ionicons name="information-circle-outline" size={15} color={C.accent} />
          <Text style={S.infoText}>
            This product will appear in the Zeyphra Health medicine store and will be visible to patients browsing the platform.
          </Text>
        </View>

        {/* Submit */}
        <TouchableOpacity
          style={[S.submitBtn, loading && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading
            ? <ActivityIndicator color="#0B0B0C" size="small" />
            : <>
                <Ionicons name="add-circle-outline" size={20} color="#0B0B0C" />
                <Text style={S.submitText}>Add to Inventory</Text>
              </>
          }
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
};

const S = StyleSheet.create({
  root:        { flex: 1, backgroundColor: C.bg },
  scroll:      { paddingHorizontal: 20, paddingBottom: 32 },

  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: Platform.OS === 'ios' ? 8 : 20, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: C.border },
  headerLeft:  { flex: 1 },
  title:       { fontSize: 26, fontWeight: '800', color: C.text, letterSpacing: -0.5 },
  subtitle:    { fontSize: 12, color: C.textMuted, marginTop: 3 },
  headerIcon:  { width: 44, height: 44, borderRadius: 22, backgroundColor: C.accentFaded, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: C.accent + '40' },

  group:       { marginTop: 20 },
  row:         { flexDirection: 'row', gap: 12, marginTop: 20 },
  label:       { fontSize: 13, fontWeight: '700', color: C.textSub, marginBottom: 8, letterSpacing: 0.3, textTransform: 'uppercase' },

  inputWrap:   { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.surfaceAlt, borderRadius: 14, paddingHorizontal: 14, height: 50, borderWidth: 1, borderColor: C.border },
  input:       { flex: 1, fontSize: 15, color: C.text, fontWeight: '500' },
  inputPlain:  { backgroundColor: C.surfaceAlt, borderRadius: 14, paddingHorizontal: 14, paddingTop: 12, fontSize: 15, color: C.text, borderWidth: 1, borderColor: C.border },
  textarea:    { minHeight: 90, textAlignVertical: 'top', paddingBottom: 12 },
  rupee:       { fontSize: 17, fontWeight: '700', color: C.accent },

  catChip:     { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: C.surfaceAlt, borderWidth: 1.5, borderColor: C.border },
  catChipActive:     { backgroundColor: C.accentFaded, borderColor: C.accent },
  catChipText:       { fontSize: 12, fontWeight: '600', color: C.textMuted },
  catChipTextActive: { color: C.accent },

  infoBanner:  { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: C.accentFaded, borderRadius: 12, padding: 14, marginTop: 24, borderWidth: 1, borderColor: C.accent + '30' },
  infoText:    { flex: 1, fontSize: 12, color: C.textSub, lineHeight: 18 },

  submitBtn:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: C.accent, borderRadius: 16, height: 54, marginTop: 28, shadowColor: C.accent, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 14, elevation: 8 },
  submitText:  { fontSize: 16, fontWeight: '800', color: '#0B0B0C', letterSpacing: 0.2 },
});

export default AddProduct;