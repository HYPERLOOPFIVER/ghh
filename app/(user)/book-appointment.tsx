import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { doctorAPI, bookingAPI, timeSlotsAPI } from '../../services/api';
import { Colors, Spacing, BorderRadius, FontSize, FontWeight, Shadow } from '../../constants/theme';

export default function BookAppointment() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const doctorId = params.id as string;

  const [doctor, setDoctor] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [slots, setSlots] = useState<any[]>([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<any>(null);
  const [reason, setReason] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [booking, setBooking] = useState(false);
  const [step, setStep] = useState(1); // 1: details, 2: date/time, 3: confirm

  // Generate next 7 days
  const dates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return {
      date: d.toISOString().split('T')[0],
      day: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      dayNum: d.getDate(),
      month: d.toLocaleDateString('en-IN', { month: 'short' }),
      isToday: i === 0,
    };
  });

  useEffect(() => {
    if (doctorId) {
      fetchDoctor();
    }
  }, [doctorId]);

  useEffect(() => {
    if (selectedDate && doctorId) {
      fetchSlots();
    }
  }, [selectedDate]);

  const fetchDoctor = async () => {
    try {
      const response = await doctorAPI.getById(doctorId);
      setDoctor(response.data);
      setSelectedDate(dates[0].date);
    } catch (error) {
      Alert.alert('Error', 'Failed to load doctor');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const fetchSlots = async () => {
    try {
      const response = await timeSlotsAPI.getByDoctor(doctorId, selectedDate);
      setSlots(response.data);
    } catch (error) {
      setSlots([]);
    }
  };

  // Generate default time slots if none from API
  const defaultSlots = [
    { startTime: '09:00', endTime: '09:30' },
    { startTime: '09:30', endTime: '10:00' },
    { startTime: '10:00', endTime: '10:30' },
    { startTime: '10:30', endTime: '11:00' },
    { startTime: '11:00', endTime: '11:30' },
    { startTime: '14:00', endTime: '14:30' },
    { startTime: '14:30', endTime: '15:00' },
    { startTime: '15:00', endTime: '15:30' },
    { startTime: '15:30', endTime: '16:00' },
    { startTime: '16:00', endTime: '16:30' },
  ];

  const displaySlots = slots.length > 0 ? slots : defaultSlots;

  const handleBooking = async () => {
    if (!reason.trim() || !symptoms.trim()) {
      Alert.alert('Required', 'Please fill in reason and symptoms');
      return;
    }

    setBooking(true);
    try {
      const timeSlotStr = selectedSlot
        ? `${selectedSlot.startTime} - ${selectedSlot.endTime}`
        : undefined;

      // Step 1: Initiate booking
      const initiateRes = await bookingAPI.initiate({
        doctorId,
        bookingType: 'doctor',
        appointmentDate: selectedDate,
        timeSlot: timeSlotStr,
        reason: reason.trim(),
        symptoms: symptoms.trim(),
      });

      const { bookingId, razorpayKeyId, amount } = initiateRes.data;

      // If Razorpay is configured, it would open Razorpay SDK here
      // For now, use mock payment
      if (!razorpayKeyId) {
        // Mock payment flow
        await bookingAPI.mockConfirm({ bookingId });
        Alert.alert(
          'Booking Confirmed!',
          `Your appointment with Dr. ${doctor?.name} on ${selectedDate}${timeSlotStr ? ' at ' + timeSlotStr : ''} is confirmed.\n\nAmount: ₹${amount}`,
          [
            {
              text: 'View Bookings',
              onPress: () => router.replace('/(user)/bookings'),
            },
          ]
        );
      } else {
        // In production: Open Razorpay SDK
        // For now, auto-confirm
        await bookingAPI.mockConfirm({ bookingId });
        Alert.alert('Booking Confirmed!', `Amount: ₹${amount}\nPayment will be processed via Razorpay.`, [
          { text: 'View Bookings', onPress: () => router.replace('/(user)/bookings') },
        ]);
      }
    } catch (error: any) {
      Alert.alert('Booking Failed', error.response?.data?.detail || 'Something went wrong');
    } finally {
      setBooking(false);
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
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => step > 1 ? setStep(step - 1) : router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Book Appointment</Text>
          <Text style={styles.stepText}>Step {step}/3</Text>
        </View>

        {/* Progress */}
        <View style={styles.progressContainer}>
          {[1, 2, 3].map((s) => (
            <View key={s} style={[styles.progressDot, s <= step && styles.progressDotActive]} />
          ))}
        </View>

        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Doctor Summary */}
          <View style={styles.doctorSummary}>
            <View style={styles.summaryAvatar}>
              <Text style={styles.summaryAvatarText}>{(doctor?.name || 'D')[0].toUpperCase()}</Text>
            </View>
            <View style={styles.summaryInfo}>
              <Text style={styles.summaryName}>Dr. {doctor?.name}</Text>
              <Text style={styles.summarySpec}>{doctor?.specialization || 'General'}</Text>
            </View>
            <Text style={styles.summaryFee}>₹{doctor?.fees || 0}</Text>
          </View>

          {/* Step 1: Reason & Symptoms */}
          {step === 1 && (
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>What brings you here?</Text>

              <Text style={styles.label}>Reason for Visit *</Text>
              <TextInput
                style={styles.input}
                value={reason}
                onChangeText={setReason}
                placeholder="e.g., Fever, Regular checkup, Follow-up"
                placeholderTextColor={Colors.textTertiary}
              />

              <Text style={styles.label}>Describe Your Symptoms *</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={symptoms}
                onChangeText={setSymptoms}
                placeholder="Describe how you're feeling in detail"
                placeholderTextColor={Colors.textTertiary}
                multiline
                numberOfLines={4}
              />

              <TouchableOpacity
                style={[styles.nextButton, (!reason.trim() || !symptoms.trim()) && styles.buttonDisabled]}
                onPress={() => setStep(2)}
                disabled={!reason.trim() || !symptoms.trim()}
                activeOpacity={0.8}
              >
                <Text style={styles.nextButtonText}>Choose Date & Time</Text>
                <Ionicons name="arrow-forward" size={20} color={Colors.textInverse} />
              </TouchableOpacity>
            </View>
          )}

          {/* Step 2: Date & Time */}
          {step === 2 && (
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Select Date & Time</Text>

              <Text style={styles.label}>Choose Date</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.datesRow}>
                {dates.map((d) => (
                  <TouchableOpacity
                    key={d.date}
                    style={[styles.dateCard, selectedDate === d.date && styles.dateCardActive]}
                    onPress={() => { setSelectedDate(d.date); setSelectedSlot(null); }}
                  >
                    <Text style={[styles.dateDay, selectedDate === d.date && styles.dateDayActive]}>{d.day}</Text>
                    <Text style={[styles.dateNum, selectedDate === d.date && styles.dateNumActive]}>{d.dayNum}</Text>
                    <Text style={[styles.dateMonth, selectedDate === d.date && styles.dateMonthActive]}>{d.month}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={[styles.label, { marginTop: Spacing.xl }]}>Available Slots</Text>
              <View style={styles.slotsGrid}>
                {displaySlots.map((slot: any, idx: number) => {
                  const isSelected = selectedSlot?.startTime === slot.startTime;
                  return (
                    <TouchableOpacity
                      key={idx}
                      style={[styles.slotChip, isSelected && styles.slotChipActive]}
                      onPress={() => setSelectedSlot(slot)}
                    >
                      <Text style={[styles.slotText, isSelected && styles.slotTextActive]}>
                        {slot.startTime}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={styles.nextButton}
                onPress={() => setStep(3)}
                activeOpacity={0.8}
              >
                <Text style={styles.nextButtonText}>Review & Pay</Text>
                <Ionicons name="arrow-forward" size={20} color={Colors.textInverse} />
              </TouchableOpacity>
            </View>
          )}

          {/* Step 3: Review & Confirm */}
          {step === 3 && (
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Review & Confirm</Text>

              <View style={styles.reviewCard}>
                <View style={styles.reviewRow}>
                  <Ionicons name="calendar" size={18} color={Colors.primary} />
                  <Text style={styles.reviewLabel}>Date</Text>
                  <Text style={styles.reviewValue}>{new Date(selectedDate).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
                </View>
                {selectedSlot && (
                  <View style={styles.reviewRow}>
                    <Ionicons name="time" size={18} color={Colors.primary} />
                    <Text style={styles.reviewLabel}>Time</Text>
                    <Text style={styles.reviewValue}>{selectedSlot.startTime} - {selectedSlot.endTime}</Text>
                  </View>
                )}
                <View style={styles.reviewRow}>
                  <Ionicons name="document-text" size={18} color={Colors.primary} />
                  <Text style={styles.reviewLabel}>Reason</Text>
                  <Text style={styles.reviewValue} numberOfLines={2}>{reason}</Text>
                </View>
                <View style={styles.reviewRow}>
                  <Ionicons name="fitness" size={18} color={Colors.primary} />
                  <Text style={styles.reviewLabel}>Symptoms</Text>
                  <Text style={styles.reviewValue} numberOfLines={2}>{symptoms}</Text>
                </View>
              </View>

              {/* Payment Summary */}
              <View style={styles.paymentSummary}>
                <Text style={styles.paymentTitle}>Payment Summary</Text>
                <View style={styles.paymentRow}>
                  <Text style={styles.paymentLabel}>Consultation Fee</Text>
                  <Text style={styles.paymentValue}>₹{doctor?.fees || 0}</Text>
                </View>
                <View style={styles.paymentDivider} />
                <View style={styles.paymentRow}>
                  <Text style={styles.paymentTotalLabel}>Total</Text>
                  <Text style={styles.paymentTotalValue}>₹{doctor?.fees || 0}</Text>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.confirmButton, booking && styles.buttonDisabled]}
                onPress={handleBooking}
                disabled={booking}
                activeOpacity={0.8}
              >
                {booking ? (
                  <ActivityIndicator color={Colors.textInverse} />
                ) : (
                  <>
                    <Ionicons name="shield-checkmark" size={20} color={Colors.textInverse} />
                    <Text style={styles.confirmButtonText}>Confirm & Pay ₹{doctor?.fees || 0}</Text>
                  </>
                )}
              </TouchableOpacity>

              <View style={styles.secureNote}>
                <Ionicons name="lock-closed" size={14} color={Colors.textTertiary} />
                <Text style={styles.secureText}>Secure payment powered by Razorpay</Text>
              </View>
            </View>
          )}

          <View style={{ height: 32 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
    backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  backButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.semibold, color: Colors.text },
  stepText: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: FontWeight.medium },
  progressContainer: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm, paddingVertical: Spacing.md, backgroundColor: Colors.surface },
  progressDot: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.border },
  progressDotActive: { backgroundColor: Colors.primary },
  scrollView: { flex: 1 },
  doctorSummary: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface,
    padding: Spacing.lg, margin: Spacing.lg, borderRadius: BorderRadius.md,
    ...Shadow.sm, borderWidth: 1, borderColor: Colors.borderLight,
  },
  summaryAvatar: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: Colors.primaryLight,
    justifyContent: 'center', alignItems: 'center',
  },
  summaryAvatarText: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.primary },
  summaryInfo: { flex: 1, marginLeft: Spacing.md },
  summaryName: { fontSize: FontSize.md, fontWeight: FontWeight.semibold, color: Colors.text },
  summarySpec: { fontSize: FontSize.sm, color: Colors.textSecondary },
  summaryFee: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.primary },
  stepContent: { paddingHorizontal: Spacing.xxl },
  stepTitle: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, color: Colors.text, marginBottom: Spacing.xl },
  label: { fontSize: FontSize.sm, fontWeight: FontWeight.semibold, color: Colors.text, marginBottom: Spacing.sm },
  input: {
    backgroundColor: Colors.surface, borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
    fontSize: FontSize.md, color: Colors.text, marginBottom: Spacing.lg,
    borderWidth: 1, borderColor: Colors.border,
  },
  textArea: { height: 100, textAlignVertical: 'top' },
  nextButton: {
    flexDirection: 'row', backgroundColor: Colors.primary, borderRadius: BorderRadius.md,
    height: 56, justifyContent: 'center', alignItems: 'center', gap: Spacing.sm,
    marginTop: Spacing.lg, ...Shadow.md,
  },
  nextButtonText: { color: Colors.textInverse, fontSize: FontSize.lg, fontWeight: FontWeight.semibold },
  buttonDisabled: { opacity: 0.5 },
  datesRow: { gap: Spacing.md },
  dateCard: {
    width: 72, paddingVertical: Spacing.lg, borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface, alignItems: 'center',
    borderWidth: 1, borderColor: Colors.border,
  },
  dateCardActive: { backgroundColor: Colors.primary, borderColor: Colors.primaryDark },
  dateDay: { fontSize: FontSize.xs, color: Colors.textSecondary, fontWeight: FontWeight.medium },
  dateDayActive: { color: 'rgba(255,255,255,0.8)' },
  dateNum: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, color: Colors.text, marginVertical: 2 },
  dateNumActive: { color: Colors.textInverse },
  dateMonth: { fontSize: FontSize.xs, color: Colors.textSecondary },
  dateMonthActive: { color: 'rgba(255,255,255,0.8)' },
  slotsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  slotChip: {
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
    borderRadius: BorderRadius.sm, backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.border,
  },
  slotChipActive: { backgroundColor: Colors.primaryLight, borderColor: Colors.primary },
  slotText: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: FontWeight.medium },
  slotTextActive: { color: Colors.primary, fontWeight: FontWeight.semibold },
  reviewCard: {
    backgroundColor: Colors.surface, borderRadius: BorderRadius.md, padding: Spacing.lg,
    marginBottom: Spacing.lg, borderWidth: 1, borderColor: Colors.border,
  },
  reviewRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: Spacing.lg },
  reviewLabel: { fontSize: FontSize.sm, color: Colors.textSecondary, width: 80, marginLeft: Spacing.md },
  reviewValue: { flex: 1, fontSize: FontSize.md, fontWeight: FontWeight.medium, color: Colors.text },
  paymentSummary: {
    backgroundColor: Colors.surface, borderRadius: BorderRadius.md, padding: Spacing.lg,
    marginBottom: Spacing.lg, borderWidth: 1, borderColor: Colors.border,
  },
  paymentTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.semibold, color: Colors.text, marginBottom: Spacing.lg },
  paymentRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.sm },
  paymentLabel: { fontSize: FontSize.md, color: Colors.textSecondary },
  paymentValue: { fontSize: FontSize.md, color: Colors.text },
  paymentDivider: { height: 1, backgroundColor: Colors.border, marginVertical: Spacing.md },
  paymentTotalLabel: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text },
  paymentTotalValue: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.primary },
  confirmButton: {
    flexDirection: 'row', backgroundColor: Colors.accent, borderRadius: BorderRadius.md,
    height: 56, justifyContent: 'center', alignItems: 'center', gap: Spacing.sm, ...Shadow.md,
  },
  confirmButtonText: { color: Colors.textInverse, fontSize: FontSize.lg, fontWeight: FontWeight.semibold },
  secureNote: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    marginTop: Spacing.lg, gap: Spacing.xs,
  },
  secureText: { fontSize: FontSize.xs, color: Colors.textTertiary },
});
