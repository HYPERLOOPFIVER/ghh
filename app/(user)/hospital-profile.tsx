import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { hospitalAPI } from '../../services/api';
import { Colors, Spacing, BorderRadius, FontSize, FontWeight, Shadow } from '../../constants/theme';

export default function HospitalProfile() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [hospital, setHospital] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (params.id) fetchHospital();
  }, [params.id]);

  const fetchHospital = async () => {
    try {
      const response = await hospitalAPI.getById(params.id as string);
      setHospital(response.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Hospital</Text>
        <View style={{ width: 44 }} />
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 100 }} />
      ) : (
        <ScrollView style={styles.scrollView}>
          <View style={styles.profileCard}>
            <View style={styles.icon}>
              <Ionicons name="business" size={44} color={Colors.accent} />
            </View>
            <Text style={styles.name}>{hospital?.hospitalName || hospital?.name || 'Hospital'}</Text>
            <Text style={styles.address}>{hospital?.address || 'Address not available'}</Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Ionicons name="bed" size={24} color={Colors.primary} />
              <Text style={styles.statValue}>{hospital?.bedsAvailable || 0}</Text>
              <Text style={styles.statLabel}>Beds</Text>
            </View>
            <View style={styles.statCard}>
              <Ionicons name="pulse" size={24} color={Colors.error} />
              <Text style={styles.statValue}>{hospital?.icuAvailable || 0}</Text>
              <Text style={styles.statLabel}>ICU Beds</Text>
            </View>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
    backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  backButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.semibold, color: Colors.text },
  scrollView: { flex: 1 },
  profileCard: {
    backgroundColor: Colors.surface, padding: Spacing.xxxl, alignItems: 'center',
    marginBottom: Spacing.md,
  },
  icon: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.accentLight,
    justifyContent: 'center', alignItems: 'center', marginBottom: Spacing.lg,
  },
  name: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, color: Colors.text },
  address: { fontSize: FontSize.md, color: Colors.textSecondary, marginTop: Spacing.sm, textAlign: 'center' },
  statsRow: { flexDirection: 'row', paddingHorizontal: Spacing.xxl, gap: Spacing.md },
  statCard: {
    flex: 1, backgroundColor: Colors.surface, borderRadius: BorderRadius.lg,
    padding: Spacing.xl, alignItems: 'center', ...Shadow.sm,
    borderWidth: 1, borderColor: Colors.borderLight,
  },
  statValue: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, color: Colors.text, marginTop: Spacing.sm },
  statLabel: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 2 },
});
