import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { doctorAPI, hospitalAPI } from '../../services/api';
import { Colors, Spacing, BorderRadius, FontSize, FontWeight, Shadow } from '../../constants/theme';

export default function Search() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'doctors' | 'hospitals'>(
    params.type === 'hospitals' ? 'hospitals' : 'doctors'
  );
  const [doctors, setDoctors] = useState<any[]>([]);
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [specialty, setSpecialty] = useState((params.specialty as string) || '');

  const specialties = [
    { id: '', name: 'All' },
    { id: 'cardiology', name: 'Heart' },
    { id: 'dentist', name: 'Dental' },
    { id: 'neurology', name: 'Brain' },
    { id: 'pediatrics', name: 'Child' },
    { id: 'orthopedics', name: 'Bone' },
    { id: 'general', name: 'General' },
  ];

  useEffect(() => {
    handleSearch();
  }, [activeTab, specialty]);

  const handleSearch = async () => {
    setLoading(true);
    try {
      if (activeTab === 'doctors') {
        const response = await doctorAPI.getAll({
          search: searchQuery,
          specialty: specialty || undefined,
        });
        setDoctors(response.data);
      } else {
        const response = await hospitalAPI.getAll({ search: searchQuery });
        setHospitals(response.data);
      }
    } catch (error) {
      console.error('Error searching:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color={Colors.textTertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search doctors, hospitals..."
            placeholderTextColor={Colors.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => { setSearchQuery(''); handleSearch(); }}>
              <Ionicons name="close-circle" size={20} color={Colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'doctors' && styles.tabActive]}
          onPress={() => setActiveTab('doctors')}
        >
          <Ionicons name="medical" size={18} color={activeTab === 'doctors' ? Colors.primary : Colors.textTertiary} />
          <Text style={[styles.tabText, activeTab === 'doctors' && styles.tabTextActive]}>Doctors</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'hospitals' && styles.tabActive]}
          onPress={() => setActiveTab('hospitals')}
        >
          <Ionicons name="business" size={18} color={activeTab === 'hospitals' ? Colors.primary : Colors.textTertiary} />
          <Text style={[styles.tabText, activeTab === 'hospitals' && styles.tabTextActive]}>Hospitals</Text>
        </TouchableOpacity>
      </View>

      {/* Specialty Filter */}
      {activeTab === 'doctors' && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterContent}>
          {specialties.map((s) => (
            <TouchableOpacity
              key={s.id}
              style={[styles.filterChip, specialty === s.id && styles.filterChipActive]}
              onPress={() => setSpecialty(s.id)}
            >
              <Text style={[styles.filterText, specialty === s.id && styles.filterTextActive]}>{s.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Results */}
      {loading ? (
        <ActivityIndicator size="large" color={Colors.primary} style={styles.loader} />
      ) : (
        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          {activeTab === 'doctors' ? (
            doctors.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="search-outline" size={56} color={Colors.border} />
                <Text style={styles.emptyTitle}>No doctors found</Text>
                <Text style={styles.emptySubtitle}>Try adjusting your search or filters</Text>
              </View>
            ) : (
              doctors.map((doctor) => (
                <TouchableOpacity
                  key={doctor.id}
                  style={styles.doctorCard}
                  onPress={() => router.push(`/(user)/doctor-profile?id=${doctor.id}`)}
                  activeOpacity={0.7}
                >
                  <View style={styles.doctorAvatar}>
                    <Text style={styles.avatarText}>{(doctor.name || 'D')[0].toUpperCase()}</Text>
                  </View>
                  <View style={styles.doctorInfo}>
                    <Text style={styles.doctorName}>Dr. {doctor.name}</Text>
                    <Text style={styles.doctorSpecialty}>{doctor.specialty || 'General'}</Text>
                    <View style={styles.doctorMeta}>
                      <Ionicons name="star" size={13} color={Colors.warning} />
                      <Text style={styles.metaText}>{doctor.rating || '0'}</Text>
                      <Text style={styles.metaDot}>·</Text>
                      <Text style={styles.metaText}>{doctor.experience || 0} yrs</Text>
                    </View>
                  </View>
                  <View style={styles.feeContainer}>
                    <Text style={styles.feeAmount}>₹{doctor.fees || 0}</Text>
                    <View style={styles.bookMini}>
                      <Text style={styles.bookMiniText}>Book</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))
            )
          ) : hospitals.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="search-outline" size={56} color={Colors.border} />
              <Text style={styles.emptyTitle}>No hospitals found</Text>
            </View>
          ) : (
            hospitals.map((hospital) => (
              <TouchableOpacity
                key={hospital.id}
                style={styles.hospitalCard}
                onPress={() => router.push(`/(user)/hospital-profile?id=${hospital.id}`)}
                activeOpacity={0.7}
              >
                <View style={[styles.hospitalIcon, { backgroundColor: Colors.accentLight }]}>
                  <Ionicons name="business" size={28} color={Colors.accent} />
                </View>
                <View style={styles.hospitalInfo}>
                  <Text style={styles.hospitalName}>{hospital.hospitalName || hospital.name}</Text>
                  <Text style={styles.hospitalAddress}>{hospital.address || 'Address not available'}</Text>
                  <View style={styles.hospitalBeds}>
                    <View style={styles.bedItem}>
                      <Ionicons name="bed" size={13} color={Colors.textSecondary} />
                      <Text style={styles.bedText}>{hospital.bedsAvailable || 0} beds</Text>
                    </View>
                    <View style={styles.bedItem}>
                      <Ionicons name="pulse" size={13} color={Colors.error} />
                      <Text style={styles.bedText}>{hospital.icuAvailable || 0} ICU</Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
          <View style={{ height: 24 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', padding: Spacing.lg,
    backgroundColor: Colors.surface, gap: Spacing.sm,
  },
  backButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  searchContainer: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surfaceAlt, borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md, height: 48,
    borderWidth: 1, borderColor: Colors.border,
  },
  searchInput: { flex: 1, marginLeft: Spacing.sm, fontSize: FontSize.md, color: Colors.text },
  tabs: {
    flexDirection: 'row', backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.xxl, paddingBottom: Spacing.md, gap: Spacing.md,
  },
  tab: {
    flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    paddingVertical: Spacing.sm, borderBottomWidth: 2, borderBottomColor: 'transparent', gap: Spacing.xs,
  },
  tabActive: { borderBottomColor: Colors.primary },
  tabText: { fontSize: FontSize.md, fontWeight: FontWeight.medium, color: Colors.textTertiary },
  tabTextActive: { color: Colors.primary, fontWeight: FontWeight.semibold },
  filterScroll: { backgroundColor: Colors.surface, paddingVertical: Spacing.sm, maxHeight: 48 },
  filterContent: { paddingHorizontal: Spacing.xxl, gap: Spacing.sm },
  filterChip: {
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full, backgroundColor: Colors.surfaceAlt,
    borderWidth: 1, borderColor: Colors.border,
  },
  filterChipActive: { backgroundColor: Colors.primaryLight, borderColor: Colors.primary },
  filterText: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: FontWeight.medium },
  filterTextActive: { color: Colors.primary, fontWeight: FontWeight.semibold },
  scrollView: { flex: 1, padding: Spacing.xxl },
  doctorCard: {
    flexDirection: 'row', backgroundColor: Colors.surface, borderRadius: BorderRadius.md,
    padding: Spacing.lg, marginBottom: Spacing.md, ...Shadow.sm,
    borderWidth: 1, borderColor: Colors.borderLight,
  },
  doctorAvatar: {
    width: 56, height: 56, borderRadius: BorderRadius.md, backgroundColor: Colors.primaryLight,
    justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.primary },
  doctorInfo: { flex: 1, marginLeft: Spacing.lg, justifyContent: 'center' },
  doctorName: { fontSize: FontSize.md, fontWeight: FontWeight.semibold, color: Colors.text },
  doctorSpecialty: { fontSize: FontSize.sm, color: Colors.textSecondary, marginTop: 2 },
  doctorMeta: { flexDirection: 'row', alignItems: 'center', marginTop: Spacing.xs },
  metaText: { fontSize: FontSize.xs, color: Colors.textSecondary, marginLeft: 3 },
  metaDot: { color: Colors.textTertiary, marginHorizontal: 5 },
  feeContainer: { justifyContent: 'center', alignItems: 'flex-end', gap: Spacing.sm },
  feeAmount: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.primary },
  bookMini: { backgroundColor: Colors.primaryLight, paddingHorizontal: Spacing.md, paddingVertical: 4, borderRadius: BorderRadius.sm },
  bookMiniText: { fontSize: FontSize.xs, fontWeight: FontWeight.semibold, color: Colors.primary },
  hospitalCard: {
    flexDirection: 'row', backgroundColor: Colors.surface, borderRadius: BorderRadius.md,
    padding: Spacing.lg, marginBottom: Spacing.md, ...Shadow.sm,
    borderWidth: 1, borderColor: Colors.borderLight,
  },
  hospitalIcon: {
    width: 56, height: 56, borderRadius: BorderRadius.md,
    justifyContent: 'center', alignItems: 'center',
  },
  hospitalInfo: { flex: 1, marginLeft: Spacing.lg, justifyContent: 'center' },
  hospitalName: { fontSize: FontSize.md, fontWeight: FontWeight.semibold, color: Colors.text },
  hospitalAddress: { fontSize: FontSize.sm, color: Colors.textSecondary, marginTop: 2 },
  hospitalBeds: { flexDirection: 'row', gap: Spacing.lg, marginTop: Spacing.sm },
  bedItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bedText: { fontSize: FontSize.xs, color: Colors.textSecondary },
  emptyContainer: { alignItems: 'center', marginTop: 80 },
  emptyTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.semibold, color: Colors.text, marginTop: Spacing.lg },
  emptySubtitle: { fontSize: FontSize.sm, color: Colors.textTertiary, marginTop: Spacing.xs },
  loader: { marginTop: 100 },
});
