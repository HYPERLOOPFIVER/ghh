import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, ActivityIndicator, Clipboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

const T = {
  bg: '#0D0604', surface: 'rgba(255,255,255,0.05)', surfaceAlt: 'rgba(255,255,255,0.02)',
  accent: '#10B981', accentFaint: 'rgba(16,185,129,0.12)', accentMid: '#34D399',
  ink: '#FFFFFF', inkMid: '#A1A1AA', inkFaint: '#8A7A70',
  border: 'rgba(255,255,255,0.08)', borderStrong: 'rgba(255,255,255,0.15)',
  gold: '#FCD34D', goldFaint: 'rgba(252,211,77,0.12)',
  error: '#F87171', errorFaint: 'rgba(248,113,113,0.12)',
};

const TEST_CATEGORIES = ['Blood Test', 'Cardio Test', 'Liver Function', 'Kidney Function', 'Urine Test', 'Sugar Test', 'Thyroid Test'];

const CATEGORY_ICONS: Record<string, string> = {
  'Blood Test': 'water-outline',
  'Cardio Test': 'heart-outline',
  'Liver Function': 'fitness-outline',
  'Kidney Function': 'pulse-outline',
  'Urine Test': 'flask-outline',
  'Sugar Test': 'nutrition-outline',
  'Thyroid Test': 'body-outline',
};

export default function LabProfile() {
  const { user, logout } = useAuth();
  const [labData, setLabData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [labName, setLabName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [services, setServices] = useState<any[]>([]);

  useEffect(() => {
    if (!user?.uid) return;
    getDoc(doc(db, 'labs', user.uid)).then((snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setLabData(data);
        setLabName(data.name || '');
        setCity(data.city || '');
        setAddress(data.address || '');
        setServices(data.services || []);
      }
      setLoading(false);
    });
  }, [user?.uid]);

  const handleSave = async () => {
    if (!user?.uid) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'labs', user.uid), {
        name: labName, city: city.toLowerCase().trim(), address, services,
      });
      setLabData({ ...labData, name: labName, city, address, services });
      setEditing(false);
      Alert.alert('Saved', 'Profile updated successfully');
    } catch (e: any) { Alert.alert('Error', e.message); }
    setSaving(false);
  };

  const addService = () => setServices([...services, { name: '', price: 0, category: 'Blood Test' }]);
  const updateService = (i: number, field: string, val: any) => {
    const u = [...services];
    u[i] = { ...u[i], [field]: field === 'price' ? Number(val) : val };
    setServices(u);
  };
  const removeService = (i: number) => setServices(services.filter((_, idx) => idx !== i));

  if (loading) {
    return <View style={[s.container, { justifyContent: 'center', alignItems: 'center' }]}><ActivityIndicator size="large" color={T.accent} /></View>;
  }

  return (
    <SafeAreaView style={s.container}>
      <View style={s.header}>
        <Text style={s.headerTitle}>Profile</Text>
        <TouchableOpacity
          style={[s.editBtn, editing && { backgroundColor: T.accent }]}
          onPress={() => editing ? handleSave() : setEditing(true)}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Ionicons name={editing ? 'checkmark' : 'create-outline'} size={18} color={editing ? '#fff' : T.accent} />
              <Text style={[s.editBtnText, editing && { color: '#fff' }]}>{editing ? 'Save' : 'Edit'}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 24, paddingBottom: 120 }}>
        {/* Lab Avatar */}
        <View style={s.avatarSection}>
          <View style={s.avatar}>
            <Ionicons name="flask" size={32} color={T.accent} />
          </View>
          <Text style={s.labNameBig}>{labName || 'Lab Name'}</Text>
          <Text style={s.labCity}>{city || 'City'}</Text>
        </View>

        {/* Lab Info Card */}
        <View style={s.card}>
          <Text style={s.cardHead}>LAB DETAILS</Text>

          <Text style={s.inputLabel}>Lab Name</Text>
          <TextInput style={[s.input, !editing && s.inputDisabled]} value={labName} onChangeText={setLabName} editable={editing} placeholderTextColor={T.inkFaint} placeholder="Enter lab name" />

          <Text style={s.inputLabel}>City</Text>
          <TextInput style={[s.input, !editing && s.inputDisabled]} value={city} onChangeText={setCity} editable={editing} placeholderTextColor={T.inkFaint} placeholder="e.g. Delhi" />

          <Text style={s.inputLabel}>Address</Text>
          <TextInput style={[s.input, s.inputMulti, !editing && s.inputDisabled]} value={address} onChangeText={setAddress} editable={editing} multiline placeholderTextColor={T.inkFaint} placeholder="Full address" />
        </View>

        {/* Lab ID */}
        <TouchableOpacity style={s.idCard} onPress={() => { Clipboard?.setString?.(user?.uid || ''); Alert.alert('Copied', 'Lab ID copied to clipboard'); }} activeOpacity={0.7}>
          <View style={s.idIcon}><Ionicons name="key-outline" size={18} color={T.gold} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.idLabel}>Lab ID (Share with Compounders)</Text>
            <Text style={s.idValue}>{user?.uid}</Text>
          </View>
          <Ionicons name="copy-outline" size={18} color={T.gold} />
        </TouchableOpacity>

        {/* Services */}
        <View style={s.card}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={s.cardHead}>TESTS & PRICING</Text>
            {editing && (
              <TouchableOpacity style={s.addBtn} onPress={addService}>
                <Ionicons name="add" size={16} color={T.accent} />
                <Text style={{ color: T.accent, fontWeight: '700', fontSize: 12 }}>Add</Text>
              </TouchableOpacity>
            )}
          </View>

          {services.length === 0 && (
            <View style={{ alignItems: 'center', paddingVertical: 30 }}>
              <Ionicons name="flask-outline" size={28} color={T.border} />
              <Text style={{ color: T.inkFaint, fontSize: 13, marginTop: 8 }}>No tests added</Text>
            </View>
          )}

          {services.map((svc: any, i: number) => (
            <View key={i} style={s.serviceCard}>
              {editing ? (
                <>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <Text style={{ color: T.inkFaint, fontSize: 11, fontWeight: '700', letterSpacing: 0.5 }}>TEST #{i + 1}</Text>
                    <TouchableOpacity onPress={() => removeService(i)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                      <Ionicons name="trash-outline" size={16} color={T.error} />
                    </TouchableOpacity>
                  </View>
                  <TextInput style={s.svcInput} value={svc.name} onChangeText={(v) => updateService(i, 'name', v)} placeholder="Test name (e.g. CBC)" placeholderTextColor={T.inkFaint} />
                  <TextInput style={s.svcInput} value={String(svc.price || '')} onChangeText={(v) => updateService(i, 'price', v)} placeholder="Price (INR)" placeholderTextColor={T.inkFaint} keyboardType="numeric" />
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {TEST_CATEGORIES.map((cat) => (
                        <TouchableOpacity key={cat}
                          style={[s.catChip, svc.category === cat && s.catChipActive]}
                          onPress={() => updateService(i, 'category', cat)}>
                          <Ionicons name={CATEGORY_ICONS[cat] as any} size={12} color={svc.category === cat ? '#fff' : T.inkMid} />
                          <Text style={[s.catChipText, svc.category === cat && { color: '#fff' }]}>{cat}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </ScrollView>
                </>
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={s.svcIcon}>
                    <Ionicons name={(CATEGORY_ICONS[svc.category] || 'flask-outline') as any} size={18} color={T.accent} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={{ color: T.ink, fontSize: 15, fontWeight: '700' }}>{svc.name || 'Unnamed'}</Text>
                    <Text style={{ color: T.inkFaint, fontSize: 12, marginTop: 2 }}>{svc.category}</Text>
                  </View>
                  <Text style={{ color: T.gold, fontSize: 17, fontWeight: '900' }}>₹{svc.price}</Text>
                </View>
              )}
            </View>
          ))}
        </View>

        {/* Logout */}
        <TouchableOpacity style={s.logoutBtn} onPress={() => Alert.alert('Logout', 'Are you sure?', [{ text: 'Cancel' }, { text: 'Logout', onPress: logout, style: 'destructive' }])}>
          <Ionicons name="log-out-outline" size={20} color={T.error} />
          <Text style={{ color: T.error, fontWeight: '700', fontSize: 15 }}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 12 },
  headerTitle: { fontSize: 24, fontWeight: '900', color: T.ink, letterSpacing: -0.3 },
  editBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: 12, backgroundColor: T.accentFaint, borderWidth: 1, borderColor: T.accent + '30',
  },
  editBtnText: { color: T.accent, fontWeight: '700', fontSize: 13 },

  avatarSection: { alignItems: 'center', marginBottom: 24 },
  avatar: {
    width: 80, height: 80, borderRadius: 24, backgroundColor: T.accentFaint,
    justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: T.accent + '30', marginBottom: 12,
  },
  labNameBig: { fontSize: 22, fontWeight: '900', color: T.ink },
  labCity: { fontSize: 14, color: T.inkMid, marginTop: 2, textTransform: 'capitalize' },

  card: {
    backgroundColor: T.surface, borderRadius: 20, padding: 18, marginBottom: 16,
    borderWidth: 1, borderColor: T.border,
  },
  cardHead: { fontSize: 11, fontWeight: '700', color: T.inkFaint, letterSpacing: 1.5, marginBottom: 14 },

  inputLabel: { fontSize: 12, fontWeight: '600', color: T.inkFaint, marginBottom: 6, marginTop: 12, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 14, paddingHorizontal: 16,
    paddingVertical: 14, color: T.ink, fontSize: 15, borderWidth: 1, borderColor: T.border,
  },
  inputMulti: { height: 80, textAlignVertical: 'top' },
  inputDisabled: { backgroundColor: T.surfaceAlt, borderColor: 'transparent' },

  idCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16,
    backgroundColor: T.goldFaint, borderRadius: 16, marginBottom: 16,
    borderWidth: 1, borderColor: 'rgba(252,211,77,0.2)',
  },
  idIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(252,211,77,0.15)', justifyContent: 'center', alignItems: 'center' },
  idLabel: { fontSize: 11, fontWeight: '700', color: T.inkFaint, letterSpacing: 0.5 },
  idValue: { fontSize: 12, color: T.gold, fontWeight: '600', marginTop: 3 },

  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: T.accentFaint },

  serviceCard: {
    padding: 14, backgroundColor: T.surfaceAlt, borderRadius: 14, marginBottom: 10,
    borderWidth: 1, borderColor: T.border,
  },
  svcInput: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
    color: T.ink, fontSize: 14, borderWidth: 1, borderColor: T.border, marginBottom: 8,
  },
  svcIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: T.accentFaint, justifyContent: 'center', alignItems: 'center' },
  catChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 8, backgroundColor: T.surface, borderWidth: 1, borderColor: T.border,
  },
  catChipActive: { backgroundColor: T.accent, borderColor: T.accent },
  catChipText: { fontSize: 10, fontWeight: '600', color: T.inkMid },

  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 16, backgroundColor: T.errorFaint, borderRadius: 16, marginTop: 8,
    borderWidth: 1, borderColor: 'rgba(248,113,113,0.15)',
  },
});
