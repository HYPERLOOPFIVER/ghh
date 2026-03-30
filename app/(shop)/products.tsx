import React, { useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, StatusBar, Alert, ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { collection, addDoc, getDocs, updateDoc, doc, query, where, Timestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../../context/AuthContext';

const C = {
  bg:'#0B0B0C', surface:'#131315', card:'#1A1A1E',
  border:'rgba(255,255,255,0.07)', accent:'#dab76e', accentFaded:'rgba(218,183,110,0.13)',
  green:'#34D399', greenFaded:'rgba(52,211,153,0.13)',
  red:'#F87171', redFaded:'rgba(248,113,113,0.13)',
  amber:'#FBBF24',
  text:'#F5F0E8', textSub:'rgba(245,240,232,0.55)', textMuted:'rgba(245,240,232,0.30)',
};

const CATEGORIES = ['Antibiotic','Analgesic','Antiviral','Vitamin','Cardiac','Diabetes','Gastro','Neuro','Other'];

interface Product {
  id: string; name: string; description: string;
  price: number; category: string; stock: number; isActive: boolean;
}

export default function ShopProducts() {
  const { user, effectiveDoctorId } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [shopId, setShopId]     = useState<string | null>(null);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addMode, setAddMode]   = useState(false);

  // Form state
  const [name,     setName]     = useState('');
  const [desc,     setDesc]     = useState('');
  const [price,    setPrice]    = useState('');
  const [category, setCat]      = useState('');
  const [stock,    setStock]    = useState('');
  const [saving,   setSaving]   = useState(false);

  const fetchData = async () => {
    const doctorId = effectiveDoctorId || user?.uid;
    if (!doctorId) return;
    setLoading(true);
    try {
      const shopSnap = await getDocs(query(collection(db, 'shops'), where('doctorId', '==', doctorId)));
      if (shopSnap.empty) return;
      const sid = shopSnap.docs[0].data().shopId as string;
      setShopId(sid);

      const prodSnap = await getDocs(query(collection(db, 'products'), where('shopId', '==', sid)));
      setProducts(prodSnap.docs.map(d => ({ id: d.id, ...d.data() } as Product)));
    } catch (e) { console.error(e); }
    finally { setLoading(false); setRefreshing(false); }
  };

  useFocusEffect(useCallback(() => { fetchData(); }, [user?.uid, effectiveDoctorId]));

  const handleAdd = async () => {
    if (!name.trim() || !price || !category.trim() || !stock) {
      Alert.alert('Required', 'Fill all fields'); return;
    }
    if (!shopId || !user) { Alert.alert('Error', 'Shop not found'); return; }
    setSaving(true);
    try {
      const newDoc = await addDoc(collection(db, 'products'), {
        name: name.trim(), description: desc.trim(),
        price: parseFloat(price), category: category.trim(),
        stock: parseInt(stock), shopId, doctorId: user.uid,
        isActive: true, createdAt: Timestamp.now(),
      });
      setProducts(prev => [...prev, { id: newDoc.id, name: name.trim(), description: desc.trim(), price: parseFloat(price), category: category.trim(), stock: parseInt(stock), isActive: true }]);
      setName(''); setDesc(''); setPrice(''); setCat(''); setStock('');
      setAddMode(false);
      Alert.alert('✅ Added', `${name.trim()} added to inventory`);
    } catch (e: any) { Alert.alert('Error', e.message); }
    finally { setSaving(false); }
  };

  const toggleActive = async (product: Product) => {
    try {
      await updateDoc(doc(db, 'products', product.id), { isActive: !product.isActive });
      setProducts(prev => prev.map(p => p.id === product.id ? { ...p, isActive: !p.isActive } : p));
    } catch (e: any) { Alert.alert('Error', e.message); }
  };

  return (
    <SafeAreaView style={S.root} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      {/* Header */}
      <View style={S.header}>
        <View>
          <Text style={S.title}>Products</Text>
          <Text style={S.subtitle}>{products.length} items in inventory</Text>
        </View>
        <TouchableOpacity style={S.addBtn} onPress={() => setAddMode(!addMode)} activeOpacity={0.8}>
          <Ionicons name={addMode ? 'close' : 'add'} size={20} color={C.accent} />
          <Text style={S.addBtnText}>{addMode ? 'Cancel' : 'Add'}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(); }} tintColor={C.accent} />}
      >
        {/* Add Form */}
        {addMode && (
          <View style={S.addForm}>
            <Text style={S.formTitle}>New Product</Text>
            <Field label="Medicine Name" value={name} onChange={setName} placeholder="e.g. Amoxicillin 500mg" />
            <Field label="Description" value={desc} onChange={setDesc} placeholder="What it treats..." multiline />
            <View style={S.row}>
              <View style={{ flex: 1 }}>
                <Field label="Price (₹)" value={price} onChange={setPrice} placeholder="0.00" keyboard="decimal-pad" />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Stock" value={stock} onChange={setStock} placeholder="Units" keyboard="numeric" />
              </View>
            </View>
            {/* Category chips */}
            <Text style={S.fieldLabel}>Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }} contentContainerStyle={{ gap: 8 }}>
              {CATEGORIES.map(cat => (
                <TouchableOpacity key={cat} style={[S.chip, category === cat && S.chipActive]} onPress={() => setCat(cat)}>
                  <Text style={[S.chipText, category === cat && S.chipTextActive]}>{cat}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Field label="Or type category" value={category} onChange={setCat} placeholder="Custom category" />
            <TouchableOpacity style={[S.saveBtn, saving && { opacity: 0.6 }]} onPress={handleAdd} disabled={saving}>
              {saving ? <ActivityIndicator color="#0B0B0C" size="small" />
                : <><Ionicons name="add-circle-outline" size={18} color="#0B0B0C" /><Text style={S.saveBtnText}>Add to Inventory</Text></>}
            </TouchableOpacity>
          </View>
        )}

        {/* Product List */}
        {loading ? (
          <View style={{ paddingTop: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={C.accent} />
          </View>
        ) : products.length === 0 ? (
          <View style={S.empty}>
            <Ionicons name="cube-outline" size={40} color={C.textMuted} />
            <Text style={S.emptyTitle}>No products yet</Text>
            <Text style={S.emptySub}>Tap "Add" to list your first medicine</Text>
          </View>
        ) : products.map(p => (
          <View key={p.id} style={[S.productCard, !p.isActive && S.productInactive]}>
            <View style={{ flex: 1 }}>
              <View style={S.productHead}>
                <Text style={S.productName}>{p.name}</Text>
                <View style={[S.catBadge]}>
                  <Text style={S.catBadgeText}>{p.category}</Text>
                </View>
              </View>
              {!!p.description && <Text style={S.productDesc} numberOfLines={1}>{p.description}</Text>}
              <View style={S.productMeta}>
                <Text style={S.productPrice}>₹{p.price}</Text>
                <Text style={S.productStock}>Stock: {p.stock}</Text>
              </View>
            </View>
            <TouchableOpacity
              style={[S.toggle, p.isActive ? S.toggleActive : S.toggleInactive]}
              onPress={() => toggleActive(p)}
            >
              <Text style={[S.toggleText, { color: p.isActive ? C.green : C.red }]}>
                {p.isActive ? 'Active' : 'Off'}
              </Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({ label, value, onChange, placeholder, multiline, keyboard }: any) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={S.fieldLabel}>{label}</Text>
      <TextInput
        style={[S.input, multiline && { minHeight: 70, textAlignVertical: 'top', paddingTop: 12 }]}
        value={value} onChangeText={onChange} placeholder={placeholder}
        placeholderTextColor={C.textMuted} keyboardType={keyboard || 'default'}
        multiline={multiline} autoCapitalize="none"
      />
    </View>
  );
}

const S = StyleSheet.create({
  root:           { flex: 1, backgroundColor: C.bg },
  header:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 16 },
  title:          { fontSize: 26, fontWeight: '900', color: C.text, letterSpacing: -0.5 },
  subtitle:       { fontSize: 12, color: C.textMuted, marginTop: 3 },
  addBtn:         { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.accentFaded, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 9, borderWidth: 1, borderColor: C.accent + '40' },
  addBtnText:     { fontSize: 13, fontWeight: '700', color: C.accent },
  addForm:        { backgroundColor: C.card, borderRadius: 18, padding: 18, marginBottom: 18, borderWidth: 1, borderColor: C.border },
  formTitle:      { fontSize: 16, fontWeight: '800', color: C.text, marginBottom: 16 },
  row:            { flexDirection: 'row', gap: 12 },
  fieldLabel:     { fontSize: 11, fontWeight: '700', color: C.textSub, marginBottom: 6, letterSpacing: 0.5, textTransform: 'uppercase' },
  input:          { backgroundColor: C.surface, borderRadius: 12, paddingHorizontal: 14, height: 46, fontSize: 14, color: C.text, borderWidth: 1, borderColor: C.border },
  chip:           { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.border },
  chipActive:     { backgroundColor: C.accentFaded, borderColor: C.accent },
  chipText:       { fontSize: 12, fontWeight: '600', color: C.textMuted },
  chipTextActive: { color: C.accent },
  saveBtn:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.accent, borderRadius: 14, height: 50, marginTop: 8 },
  saveBtnText:    { fontSize: 15, fontWeight: '800', color: '#0B0B0C' },
  empty:          { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyTitle:     { fontSize: 17, fontWeight: '800', color: C.text },
  emptySub:       { fontSize: 13, color: C.textMuted },
  productCard:    { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: C.border, gap: 12 },
  productInactive:{ opacity: 0.5 },
  productHead:    { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  productName:    { fontSize: 14, fontWeight: '700', color: C.text, flex: 1 },
  catBadge:       { backgroundColor: C.accentFaded, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  catBadgeText:   { fontSize: 10, color: C.accent, fontWeight: '700' },
  productDesc:    { fontSize: 12, color: C.textMuted, marginBottom: 6 },
  productMeta:    { flexDirection: 'row', alignItems: 'center', gap: 12 },
  productPrice:   { fontSize: 16, fontWeight: '900', color: C.accent },
  productStock:   { fontSize: 12, color: C.textMuted },
  toggle:         { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  toggleActive:   { backgroundColor: C.greenFaded, borderColor: C.green + '50' },
  toggleInactive: { backgroundColor: C.redFaded, borderColor: C.red + '50' },
  toggleText:     { fontSize: 12, fontWeight: '700' },
});
