import React, { useEffect, useRef } from 'react';
import {
  Modal, View, Text, TouchableOpacity,
  StyleSheet, Vibration, Platform,
} from 'react-native';
import { Audio } from 'expo-av';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

interface ReminderData {
  reminderId: string;
  medicineName: string;
  dosage?: string;
  instructions?: string;
}

interface Props {
  visible:   boolean;
  reminder:  ReminderData | null;
  onDismiss: () => void;
  onTaken:   () => void;
}

const VIBRATION_PATTERN = [0, 500, 300, 500, 300, 500];

export default function MedicineAlarmModal({ visible, reminder, onDismiss, onTaken }: Props) {
  const soundRef             = useRef<Audio.Sound | null>(null);
  const vibrationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (visible) startAlarm();
    else stopAlarm();
    return () => { stopAlarm(); };
  }, [visible]);

  async function startAlarm() {
    try {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS:    true,
        staysActiveInBackground: true,
        shouldDuckAndroid:       false,
      });
      const { sound } = await Audio.loadAsync(
        require('../assets/alarm.mp3'),
        { isLooping: true, volume: 1.0 }
      );
      soundRef.current = sound;
      await sound.playAsync();
    } catch (e) {
      console.error('Alarm sound error:', e);
    }

    if (Platform.OS === 'android') {
      Vibration.vibrate(VIBRATION_PATTERN, true);
    } else {
      vibrationIntervalRef.current = setInterval(() => Vibration.vibrate(), 1500);
    }
  }

  async function stopAlarm() {
    if (soundRef.current) {
      await soundRef.current.stopAsync().catch(() => {});
      await soundRef.current.unloadAsync().catch(() => {});
      soundRef.current = null;
    }
    Vibration.cancel();
    if (vibrationIntervalRef.current) {
      clearInterval(vibrationIntervalRef.current);
      vibrationIntervalRef.current = null;
    }
  }

  async function handleTaken() {
    await stopAlarm();
    if (reminder?.reminderId) {
      try {
        const todayStr = new Date().toISOString().split('T')[0];
        await updateDoc(doc(db, 'reminders', reminder.reminderId), {
          [`takenDates.${todayStr}`]: true,
          lastTakenAt: serverTimestamp(),
        });
      } catch (e) {
        console.error('Failed to mark taken:', e);
      }
    }
    onTaken();
  }

  async function handleDismiss() {
    await stopAlarm();
    onDismiss();
  }

  if (!visible || !reminder) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      hardwareAccelerated
      onRequestClose={handleDismiss}
    >
      <View style={styles.container}>

        <View style={styles.iconWrapper}>
          <Text style={styles.icon}>💊</Text>
        </View>

        <Text style={styles.timeLabel}>TIME TO TAKE YOUR MEDICINE</Text>
        <Text style={styles.medicineName}>{reminder.medicineName}</Text>

        {reminder.dosage ? (
          <Text style={styles.dosage}>{reminder.dosage}</Text>
        ) : null}

        {reminder.instructions ? (
          <View style={styles.instructionBox}>
            <Text style={styles.instructionText}>📋 {reminder.instructions}</Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <TouchableOpacity style={styles.takenBtn} onPress={handleTaken} activeOpacity={0.85}>
            <Text style={styles.takenBtnText}>✅  I've Taken It</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.dismissBtn} onPress={handleDismiss} activeOpacity={0.7}>
            <Text style={styles.dismissBtnText}>Dismiss</Text>
          </TouchableOpacity>
        </View>

      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex:            1,
    backgroundColor: '#0f172a',
    alignItems:      'center',
    justifyContent:  'center',
    padding:         32,
  },
  iconWrapper: {
    width:           120,
    height:          120,
    borderRadius:    60,
    backgroundColor: '#1e3a5f',
    alignItems:      'center',
    justifyContent:  'center',
    marginBottom:    32,
    shadowColor:     '#3b82f6',
    shadowOffset:    { width: 0, height: 0 },
    shadowOpacity:   0.8,
    shadowRadius:    20,
    elevation:       20,
  },
  icon:            { fontSize: 56 },
  timeLabel:       { fontSize: 12, color: '#64748b', letterSpacing: 2, marginBottom: 8 },
  medicineName:    { fontSize: 32, fontWeight: '800', color: '#f1f5f9', textAlign: 'center', marginBottom: 8 },
  dosage:          { fontSize: 18, color: '#60a5fa', marginBottom: 24 },
  instructionBox:  { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 40, width: '100%' },
  instructionText: { color: '#cbd5e1', fontSize: 15, textAlign: 'center' },
  actions:         { width: '100%', gap: 12 },
  takenBtn: {
    backgroundColor: '#22c55e',
    borderRadius:    16,
    paddingVertical: 18,
    alignItems:      'center',
    shadowColor:     '#22c55e',
    shadowOpacity:   0.4,
    shadowRadius:    12,
    elevation:       8,
  },
  takenBtnText:    { color: '#fff', fontSize: 18, fontWeight: '700' },
  dismissBtn:      { paddingVertical: 14, alignItems: 'center' },
  dismissBtnText:  { color: '#64748b', fontSize: 16 },
});