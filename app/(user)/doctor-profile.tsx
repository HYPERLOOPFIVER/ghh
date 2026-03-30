import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { doctorAPI } from '../../services/api';
import { Colors, Spacing, BorderRadius, FontSize, FontWeight, Shadow } from '../../constants/theme';

export default function DoctorProfile() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const doctorId = params.id as string;
  const [doctor, setDoctor] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (doctorId) fetchDoctor();
  }, [doctorId]);

  const fetchDoctor = async () => {
    try {
      const response = await doctorAPI.getById(doctorId);
      setDoctor(response.data);
    } catch (error) {
      Alert.alert('Error', 'Failed to load doctor profile');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 100 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Doctor Profile</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarLarge}>
            <Text style={styles.avatarLargeText}>{(doctor?.name || 'D')[0].toUpperCase()}</Text>
          </View>
          <Text style={styles.doctorName}>Dr. {doctor?.name}</Text>
          <Text style={styles.specialty}>{doctor?.specialization || 'General Physician'}</Text>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{doctor?.rating || '0'}</Text>
              <View style={styles.starsRow}>
                <Ionicons name="star" size={12} color={Colors.warning} />
              </View>
              <Text style={styles.statLabel}>Rating</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{doctor?.experience || 0}</Text>
              <Text style={styles.statLabel}>Years Exp.</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{doctor?.totalRatings || 0}</Text>
              <Text style={styles.statLabel}>Reviews</Text>
            </View>
          </View>
        </View>

        {/* Info Sections */}
        <View style={styles.infoSection}>
          <View style={styles.infoRow}>
            <View style={[styles.infoIcon, { backgroundColor: Colors.primaryLight }]}>
              <Ionicons name="cash" size={20} color={Colors.primary} />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Consultation Fee</Text>
              <Text style={styles.infoValue}>₹{doctor?.fees || 0}</Text>
            </View>
          </View>

          {doctor?.qualifications && (
            <View style={styles.infoRow}>
              <View style={[styles.infoIcon, { backgroundColor: Colors.accentLight }]}>
                <Ionicons name="school" size={20} color={Colors.accent} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Qualifications</Text>
                <Text style={styles.infoValue}>{doctor.qualifications}</Text>
              </View>
            </View>
          )}

          {doctor?.address && (
            <View style={styles.infoRow}>
              <View style={[styles.infoIcon, { backgroundColor: Colors.secondaryLight }]}>
                <Ionicons name="location" size={20} color={Colors.secondary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Clinic Address</Text>
                <Text style={styles.infoValue}>{doctor.address}</Text>
              </View>
            </View>
          )}

          {doctor?.phone && (
            <View style={styles.infoRow}>
              <View style={[styles.infoIcon, { backgroundColor: Colors.warningLight }]}>
                <Ionicons name="call" size={20} color={Colors.warning} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Phone</Text>
                <Text style={styles.infoValue}>{doctor.phone}</Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Book Button */}
      <View style={styles.footer}>
        <View style={styles.footerFee}>
          <Text style={styles.footerFeeLabel}>Fee</Text>
          <Text style={styles.footerFeeAmount}>₹{doctor?.fees || 0}</Text>
        </View>
        <TouchableOpacity
          style={[styles.bookButton, (doctor?.online === false || doctor?.isOnline === false) && styles.bookButtonDisabled]}
          onPress={() => router.push(`/(user)/book-appointment?id=${doctorId}`)}
          activeOpacity={0.8}
          disabled={doctor?.online === false || doctor?.isOnline === false}
        >
          {doctor?.online !== false && doctor?.isOnline !== false && <Ionicons name="calendar" size={20} color={Colors.textInverse} />}
          <Text style={[styles.bookButtonText, (doctor?.online === false || doctor?.isOnline === false) && styles.bookButtonTextDisabled]}>
            {doctor?.online === false || doctor?.isOnline === false ? 'Currently Offline' : 'Book Appointment'}
          </Text>
        </TouchableOpacity>
      </View>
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
    backgroundColor: Colors.surface, paddingVertical: Spacing.xxxl, paddingHorizontal: Spacing.xxl,
    alignItems: 'center', marginBottom: Spacing.md,
  },
  avatarLarge: {
    width: 88, height: 88, borderRadius: 44, backgroundColor: Colors.primaryLight,
    justifyContent: 'center', alignItems: 'center', marginBottom: Spacing.lg,
  },
  avatarLargeText: { fontSize: FontSize.display, fontWeight: FontWeight.bold, color: Colors.primary },
  doctorName: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, color: Colors.text },
  specialty: { fontSize: FontSize.md, color: Colors.primary, marginTop: Spacing.xs, fontWeight: FontWeight.medium },
  statsRow: {
    flexDirection: 'row', alignItems: 'center', marginTop: Spacing.xxl,
    backgroundColor: Colors.surfaceAlt, paddingVertical: Spacing.lg, paddingHorizontal: Spacing.xxxl,
    borderRadius: BorderRadius.lg, width: '100%',
  },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text },
  starsRow: { flexDirection: 'row', marginTop: 2 },
  statLabel: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 2 },
  statDivider: { width: 1, height: 32, backgroundColor: Colors.border },
  infoSection: {
    backgroundColor: Colors.surface, padding: Spacing.xxl, marginBottom: Spacing.md,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.xl },
  infoIcon: {
    width: 44, height: 44, borderRadius: BorderRadius.md,
    justifyContent: 'center', alignItems: 'center',
  },
  infoContent: { marginLeft: Spacing.lg, flex: 1 },
  infoLabel: { fontSize: FontSize.xs, color: Colors.textTertiary, marginBottom: 2 },
  infoValue: { fontSize: FontSize.md, fontWeight: FontWeight.semibold, color: Colors.text },
  footer: {
    flexDirection: 'row', alignItems: 'center',
    padding: Spacing.lg, backgroundColor: Colors.surface,
    borderTopWidth: 1, borderTopColor: Colors.border, gap: Spacing.lg,
  },
  footerFee: { alignItems: 'center' },
  footerFeeLabel: { fontSize: FontSize.xs, color: Colors.textTertiary },
  footerFeeAmount: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.primary },
  bookButton: {
    flex: 1, flexDirection: 'row', backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md, height: 52,
    justifyContent: 'center', alignItems: 'center', gap: Spacing.sm,
    ...Shadow.md,
  },
  bookButtonDisabled: { backgroundColor: Colors.surfaceAlt },
  bookButtonText: { color: Colors.textInverse, fontSize: FontSize.lg, fontWeight: FontWeight.semibold },
  bookButtonTextDisabled: { color: Colors.textTertiary },
});
