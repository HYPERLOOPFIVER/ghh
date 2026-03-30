import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl, Modal, Pressable,
  Dimensions, Switch, TextInput, Alert, Platform, Animated
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  collection, query, where, getDocs, orderBy, doc,
  setDoc, updateDoc, deleteDoc, getDoc, Timestamp,
} from 'firebase/firestore';
import { db } from '../../app/firebase';
import { BlurView } from 'expo-blur';
import { Colors, Spacing, BorderRadius, FontSize, FontWeight, Shadow } from '../../constants/theme';
import DateTimePicker from '@react-native-community/datetimepicker';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

// ─── Types ────────────────────────────────────────────────────────────────────

interface Medicine {
  name: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  instructions?: string;
}

interface Summary {
  id: string;
  doctorId?: string;
  doctorName?: string;
  doctorSpecialty?: string;
  patientName?: string;
  medicines?: Medicine[];
  appointmentDate?: any;
  createdAt?: any;
}

interface Reminder {
  id: string;
  userId: string;
  medicineName: string;
  dosage?: string;
  instructions?: string;
  times: string[]; // Array of times in "HH:MM" format
  days: number[]; // 0-6, Sunday to Saturday, empty array means daily
  startDate: Date;
  endDate?: Date;
  isActive: boolean;
  summaryId?: string; // Reference to original prescription
  createdAt: Date;
  updatedAt: Date;
  lastTaken?: Date;
  takenDates?: Record<string, boolean>; // Date string -> taken status
}

// ─── Helper Functions ─────────────────────────────────────────────────────────

const toDate = (val: any): Date | null => {
  if (!val) return null;
  if (val?.toDate) return val.toDate();
  if (val?.seconds) return new Date(val.seconds * 1000);
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
};

const formatTime = (time: string) => {
  const [hours, minutes] = time.split(':');
  const date = new Date();
  date.setHours(parseInt(hours), parseInt(minutes));
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
};

const formatDate = (date: Date) => {
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const getDayName = (day: number) => {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return days[day];
};

// ─── Reminder Card Component ──────────────────────────────────────────────────

function ReminderCard({ reminder, onToggle, onEdit, onDelete }: {
  reminder: Reminder;
  onToggle: (id: string, active: boolean) => void;
  onEdit: (reminder: Reminder) => void;
  onDelete: (id: string) => void;
}) {
  const { t } = useLanguage();
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];
  const isTaken = reminder.takenDates?.[todayStr] || false;
  
  const shouldShowToday = () => {
    if (!reminder.isActive) return false;
    if (reminder.days.length === 0) return true;
    return reminder.days.includes(today.getDay());
  };
  
  const needsToday = shouldShowToday();
  
  return (
    <BlurView intensity={40} tint="dark" style={[styles.reminderCard, !reminder.isActive && styles.reminderCardInactive]}>
      <View style={styles.reminderHeader}>
        <View style={styles.reminderTitleRow}>
          <View style={styles.medicineIcon}>
            <Ionicons name="medkit-outline" size={20} color="#dab76eff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.medicineName}>{reminder.medicineName}</Text>
            {reminder.dosage && (
              <Text style={styles.dosageText}>{reminder.dosage}</Text>
            )}
          </View>
          <Switch
            value={reminder.isActive}
            onValueChange={(value) => onToggle(reminder.id, value)}
            trackColor={{ false: 'rgba(255,255,255,0.1)', true: '#dab76eff' }}
            thumbColor={Platform.OS === 'ios' ? '#fff' : undefined}
          />
        </View>
        
        <View style={styles.timeContainer}>
          {reminder.times.map((time, idx) => (
            <View key={idx} style={styles.timeBadge}>
              <Ionicons name="time-outline" size={14} color="#dab76eff" />
              <Text style={styles.timeText}>{formatTime(time)}</Text>
            </View>
          ))}
        </View>
        
        {reminder.days.length > 0 && reminder.days.length < 7 && (
          <View style={styles.daysContainer}>
            {[0, 1, 2, 3, 4, 5, 6].map(day => (
              <View
                key={day}
                style={[
                  styles.dayBadge,
                  reminder.days.includes(day) && styles.dayBadgeActive,
                ]}
              >
                <Text style={[
                  styles.dayText,
                  reminder.days.includes(day) && styles.dayTextActive,
                ]}>
                  {getDayName(day)}
                </Text>
              </View>
            ))}
          </View>
        )}
        
        {reminder.instructions && (
          <View style={styles.instructionsContainer}>
            <Ionicons name="information-circle-outline" size={14} color={Colors.textSecondary} />
            <Text style={styles.instructionsText}>{reminder.instructions}</Text>
          </View>
        )}
        
        {reminder.endDate && (
          <View style={styles.endDateContainer}>
            <Ionicons name="calendar-outline" size={12} color={Colors.textSecondary} />
            <Text style={styles.endDateText}>{t('until')} {formatDate(reminder.endDate)}</Text>
          </View>
        )}
        
        <View style={styles.cardActions}>
          {needsToday && reminder.isActive && (
            <TouchableOpacity
              style={[styles.takeButton, isTaken && styles.takenButton]}
              onPress={() => onEdit(reminder)}
              disabled={isTaken}
            >
              <Ionicons
                name={isTaken ? "checkmark-circle" : "checkbox-outline"}
                size={18}
                color={isTaken ? "#10B981" : "#dab76eff"}
              />
              <Text style={[styles.takeButtonText, isTaken && styles.takenButtonText]}>
                {isTaken ? t('already_taken') : t('mark_as_taken')}
              </Text>
            </TouchableOpacity>
          )}
          
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => onEdit(reminder)}
            >
              <Ionicons name="pencil-outline" size={18} color={Colors.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => onDelete(reminder.id)}
            >
              <Ionicons name="trash-outline" size={18} color="#EF4444" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </BlurView>
  );
}

// ─── Add/Edit Reminder Modal ──────────────────────────────────────────────────

function ReminderModal({
  visible,
  onClose,
  onSave,
  reminder,
  medicineOptions,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (reminder: Partial<Reminder>) => void;
  reminder?: Reminder;
  medicineOptions: Array<{ name: string; dosage?: string; instructions?: string; summaryId?: string }>;
}) {
  const { t } = useLanguage();
  const [medicineName, setMedicineName] = useState('');
  const [dosage, setDosage] = useState('');
  const [instructions, setInstructions] = useState('');
  const [times, setTimes] = useState<string[]>(['09:00']);
  const [days, setDays] = useState<number[]>([]); // Empty = daily
  const [hasEndDate, setHasEndDate] = useState(false);
  const [endDate, setEndDate] = useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d;
  });
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [selectedTimeIndex, setSelectedTimeIndex] = useState(0);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [customMedicine, setCustomMedicine] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);

  useEffect(() => {
    if (reminder) {
      setMedicineName(reminder.medicineName);
      setDosage(reminder.dosage || '');
      setInstructions(reminder.instructions || '');
      setTimes(reminder.times);
      setDays(reminder.days);
      setHasEndDate(!!reminder.endDate);
      if (reminder.endDate) setEndDate(reminder.endDate);
    } else {
      resetForm();
    }
  }, [reminder]);

  const resetForm = () => {
    setMedicineName('');
    setDosage('');
    setInstructions('');
    setTimes(['09:00']);
    setDays([]);
    setHasEndDate(false);
    setEndDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));
    setCustomMedicine('');
    setShowCustomInput(false);
  };

  const addTime = () => {
    if (times.length < 4) {
      setTimes([...times, '12:00']);
    }
  };

  const removeTime = (index: number) => {
    if (times.length > 1) {
      setTimes(times.filter((_, i) => i !== index));
    }
  };

  const updateTime = (index: number, newTime: string) => {
    const newTimes = [...times];
    newTimes[index] = newTime;
    setTimes(newTimes);
  };

  const toggleDay = (day: number) => {
    if (days.includes(day)) {
      setDays(days.filter(d => d !== day));
    } else {
      setDays([...days, day]);
    }
  };

  const handleSave = () => {
    const finalMedicine = medicineName || customMedicine;
    if (!finalMedicine) {
      Alert.alert('Error', 'Please select or enter a medicine name');
      return;
    }
    if (times.length === 0) {
      Alert.alert('Error', 'Please add at least one time');
      return;
    }

    onSave({
      medicineName: finalMedicine,
      dosage,
      instructions,
      times,
      days,
      endDate: hasEndDate ? endDate : undefined,
      isActive: true,
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      {Platform.OS === 'ios' ? (
        <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
      ) : (
        <View style={styles.overlay} />
      )}
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <BlurView intensity={60} tint="dark" style={styles.modalSheet}>
        <View style={styles.modalHandle} />
        
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={styles.modalTitle}>
            {reminder ? t('edit_reminder') : t('add_reminder')}
          </Text>
          
          {/* Medicine Selection */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('medicine')}</Text>
            {!showCustomInput ? (
              <View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.medicineScroll}>
                  {medicineOptions.map((med, idx) => (
                    <TouchableOpacity
                      key={idx}
                      style={[
                        styles.medicineOption,
                        medicineName === med.name && styles.medicineOptionSelected,
                      ]}
                      onPress={() => setMedicineName(med.name)}
                    >
                      <Text style={[
                        styles.medicineOptionText,
                        medicineName === med.name && styles.medicineOptionTextSelected,
                      ]}>
                        {med.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    style={[styles.medicineOption, styles.customOption]}
                    onPress={() => setShowCustomInput(true)}
                  >
                    <Ionicons name="add-circle-outline" size={18} color="#dab76eff" />
                    <Text style={styles.customOptionText}>{t('custom')}</Text>
                  </TouchableOpacity>
                </ScrollView>
              </View>
            ) : (
              <View>
                <TextInput
                  style={styles.input}
                  placeholder={t('enter_med_name')}
                  value={customMedicine}
                  onChangeText={setCustomMedicine}
                />
                <TouchableOpacity
                  style={styles.backButton}
                  onPress={() => {
                    setShowCustomInput(false);
                    setCustomMedicine('');
                  }}
                >
                  <Text style={styles.backButtonText}>{t('back_to_list')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
          
          {/* Dosage */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('dosage_optional')}</Text>
            <TextInput
              style={styles.input}
              placeholder={t('eg_dosage')}
              value={dosage}
              onChangeText={setDosage}
            />
          </View>
          
          {/* Times */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('reminder_times')}</Text>
            {times.map((time, idx) => (
              <View key={idx} style={styles.timeInputRow}>
                <TouchableOpacity
                  style={styles.timeButton}
                  onPress={() => {
                    setSelectedTimeIndex(idx);
                    setShowTimePicker(true);
                  }}
                >
                  <Ionicons name="time-outline" size={20} color="#dab76eff" />
                  <Text style={styles.timeButtonText}>{formatTime(time)}</Text>
                </TouchableOpacity>
                {times.length > 1 && (
                  <TouchableOpacity onPress={() => removeTime(idx)}>
                    <Ionicons name="close-circle" size={24} color="#EF4444" />
                  </TouchableOpacity>
                )}
              </View>
            ))}
            {times.length < 4 && (
              <TouchableOpacity style={styles.addTimeButton} onPress={addTime}>
                <Ionicons name="add-circle-outline" size={20} color="#dab76eff" />
                <Text style={styles.addTimeText}>{t('add_time')}</Text>
              </TouchableOpacity>
            )}
          </View>
          
          {/* Days Selection */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('repeat')}</Text>
            <View style={styles.daysSelector}>
              <TouchableOpacity
                style={[styles.daysToggle, days.length === 0 && styles.daysToggleActive]}
                onPress={() => setDays([])}
              >
                <Text style={[styles.daysToggleText, days.length === 0 && styles.daysToggleTextActive]}>
                  {t('daily')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.daysToggle, days.length > 0 && styles.daysToggleActive]}
                onPress={() => setDays(days.length === 0 ? [new Date().getDay()] : days)}
              >
                <Text style={[styles.daysToggleText, days.length > 0 && styles.daysToggleTextActive]}>
                  {t('custom')}
                </Text>
              </TouchableOpacity>
            </View>
            
            {days.length > 0 && (
              <View style={styles.daysGrid}>
                {[0, 1, 2, 3, 4, 5, 6].map(day => (
                  <TouchableOpacity
                    key={day}
                    style={[
                      styles.daySelector,
                      days.includes(day) && styles.daySelectorActive,
                    ]}
                    onPress={() => toggleDay(day)}
                  >
                    <Text style={[
                      styles.daySelectorText,
                      days.includes(day) && styles.daySelectorTextActive,
                    ]}>
                      {getDayName(day)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
          
          {/* End Date */}
          <View style={styles.inputGroup}>
            <View style={styles.switchRow}>
              <Text style={styles.label}>{t('end_date')}</Text>
              <Switch
                value={hasEndDate}
                onValueChange={setHasEndDate}
                trackColor={{ false: 'rgba(255,255,255,0.1)', true: '#dab76eff' }}
              />
            </View>
            {hasEndDate && (
              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => setShowDatePicker(true)}
              >
                <Ionicons name="calendar-outline" size={20} color="#dab76eff" />
                <Text style={styles.dateButtonText}>{formatDate(endDate)}</Text>
              </TouchableOpacity>
            )}
          </View>
          
          {/* Instructions */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('instructions_optional')}</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder={t('eg_instructions')}
              value={instructions}
              onChangeText={setInstructions}
              multiline
              numberOfLines={3}
            />
          </View>
          
          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelButtonText}>{t('cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
              <Text style={styles.saveButtonText}>{t('save_reminder')}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
        
        {showTimePicker && (
          <DateTimePicker
            value={(() => {
              const [h, m] = times[selectedTimeIndex].split(':');
              const d = new Date();
              d.setHours(parseInt(h), parseInt(m));
              return d;
            })()}
            mode="time"
            is24Hour={false}
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={(event, selectedDate) => {
              setShowTimePicker(false);
              if (selectedDate) {
                const hours = selectedDate.getHours().toString().padStart(2, '0');
                const minutes = selectedDate.getMinutes().toString().padStart(2, '0');
                updateTime(selectedTimeIndex, `${hours}:${minutes}`);
              }
            }}
          />
        )}
        
        {showDatePicker && (
          <DateTimePicker
            value={endDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={(event, selectedDate) => {
              setShowDatePicker(false);
              if (selectedDate) setEndDate(selectedDate);
            }}
          />
        )}
      </BlurView>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function Reminders() {
  const { user } = useAuth();
  const router = useRouter();
  const { t } = useLanguage();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [summaries, setSummaries] = useState<Summary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingReminder, setEditingReminder] = useState<Reminder | undefined>();
  const [activeTab, setActiveTab] = useState<'active' | 'completed'>('active');

  const floatAnim1 = React.useRef(new Animated.Value(0)).current;
  const floatAnim2 = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim1, { toValue: 1, duration: 8000, useNativeDriver: true }),
        Animated.timing(floatAnim1, { toValue: 0, duration: 8000, useNativeDriver: true }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim2, { toValue: 1, duration: 7000, useNativeDriver: true }),
        Animated.timing(floatAnim2, { toValue: 0, duration: 7000, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const t1 = floatAnim1.interpolate({ inputRange: [0, 1], outputRange: [0, 60] });
  const t2 = floatAnim2.interpolate({ inputRange: [0, 1], outputRange: [0, -50] });

  // Fetch reminders and summaries
  const fetchData = async () => {
    if (!user?.uid) return;
    
    try {
      // Fetch reminders
      const remindersSnap = await getDocs(
        query(
          collection(db, 'reminders'),
          where('userId', '==', user.uid),
          orderBy('createdAt', 'desc')
        )
      );
      
      const fetchedReminders: Reminder[] = [];
      for (const doc of remindersSnap.docs) {
        const data = doc.data();
        fetchedReminders.push({
          id: doc.id,
          ...data,
          startDate: toDate(data.startDate) || new Date(),
          endDate: data.endDate ? toDate(data.endDate) : undefined,
          createdAt: toDate(data.createdAt) || new Date(),
          updatedAt: toDate(data.updatedAt) || new Date(),
          lastTaken: data.lastTaken ? toDate(data.lastTaken) : undefined,
        } as Reminder);
      }
      setReminders(fetchedReminders);
      
      // Fetch summaries with medicines
      const summariesSnap = await getDocs(
        query(
          collection(db, 'summaries'),
          where('userId', '==', user.uid),
          orderBy('createdAt', 'desc')
        )
      );
      
      const fetchedSummaries: Summary[] = [];
      summariesSnap.forEach(doc => {
        const data = doc.data();
        if (data.medicines && data.medicines.length > 0) {
          fetchedSummaries.push({
            id: doc.id,
            ...data,
            medicines: data.medicines,
          } as Summary);
        }
      });
      setSummaries(fetchedSummaries);
      
    } catch (error) {
      console.error('Error fetching data:', error);
      Alert.alert('Error', 'Failed to load reminders');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };
  
  useFocusEffect(useCallback(() => { fetchData(); }, [user]));
  
  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };
  
  // Extract medicine options from summaries
  const medicineOptions = React.useMemo(() => {
    const options: Array<{ name: string; dosage?: string; instructions?: string; summaryId?: string }> = [];
    summaries.forEach(summary => {
      summary.medicines?.forEach(med => {
        // Avoid duplicates by name
        if (!options.some(opt => opt.name === med.name)) {
          options.push({
            name: med.name,
            dosage: med.dosage,
            instructions: med.instructions,
            summaryId: summary.id,
          });
        }
      });
    });
    return options;
  }, [summaries]);
  
  // Save reminder to Firestore
  const saveReminder = async (reminderData: Partial<Reminder>) => {
    if (!user?.uid) return;
    
    try {
      const now = new Date();
      const reminderId = editingReminder?.id || doc(collection(db, 'reminders')).id;
      
      const reminder: any = {
        userId: user.uid,
        medicineName: reminderData.medicineName,
        dosage: reminderData.dosage || '',
        instructions: reminderData.instructions || '',
        times: reminderData.times,
        days: reminderData.days || [],
        startDate: Timestamp.fromDate(now),
        endDate: reminderData.endDate ? Timestamp.fromDate(reminderData.endDate) : null,
        isActive: reminderData.isActive ?? true,
        createdAt: editingReminder ? Timestamp.fromDate(editingReminder.createdAt) : Timestamp.fromDate(now),
        updatedAt: Timestamp.fromDate(now),
        takenDates: editingReminder?.takenDates || {},
      };
      
      await setDoc(doc(db, 'reminders', reminderId), reminder);
      
      Alert.alert('Success', editingReminder ? 'Reminder updated' : 'Reminder added');
      fetchData();
      setModalVisible(false);
      setEditingReminder(undefined);
    } catch (error) {
      console.error('Error saving reminder:', error);
      Alert.alert('Error', 'Failed to save reminder');
    }
  };
  
  // Toggle reminder active status
  const toggleReminder = async (id: string, active: boolean) => {
    try {
      await updateDoc(doc(db, 'reminders', id), {
        isActive: active,
        updatedAt: Timestamp.fromDate(new Date()),
      });
      fetchData();
    } catch (error) {
      console.error('Error toggling reminder:', error);
      Alert.alert('Error', 'Failed to update reminder');
    }
  };
  
  // Delete reminder
  const deleteReminder = (id: string) => {
    Alert.alert(
      'Delete Reminder',
      'Are you sure you want to delete this reminder?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'reminders', id));
              fetchData();
            } catch (error) {
              console.error('Error deleting reminder:', error);
              Alert.alert('Error', 'Failed to delete reminder');
            }
          },
        },
      ]
    );
  };
  
  // Mark medicine as taken
  const markAsTaken = async (reminder: Reminder) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const takenDates = reminder.takenDates || {};
    
    if (takenDates[todayStr]) {
      Alert.alert(t('already_taken'), t('already_marked_taken'));
      return;
    }
    
    try {
      await updateDoc(doc(db, 'reminders', reminder.id), {
        takenDates: { ...takenDates, [todayStr]: true },
        lastTaken: Timestamp.fromDate(new Date()),
        updatedAt: Timestamp.fromDate(new Date()),
      });
      fetchData();
      Alert.alert(t('great'), t('marked_as_taken').replace('{medicine}', reminder.medicineName));
    } catch (error) {
      console.error('Error marking as taken:', error);
      Alert.alert('Error', 'Failed to update');
    }
  };
  
  // Filter reminders
  const activeReminders = reminders.filter(r => r.isActive);
  const inactiveReminders = reminders.filter(r => !r.isActive);
  const displayedReminders = activeTab === 'active' ? activeReminders : inactiveReminders;
  
  // Calculate stats
  const todayStr = new Date().toISOString().split('T')[0];
  const takenCount = reminders.filter(r => r.takenDates?.[todayStr]).length;
  const dueCount = reminders.filter(r => {
    if (!r.isActive) return false;
    const today = new Date();
    const shouldShow = r.days.length === 0 || r.days.includes(today.getDay());
    return shouldShow && !r.takenDates?.[todayStr];
  }).length;
  
  return (
    <View style={styles.container}>
      <Animated.View style={[styles.blob, styles.blob1, { transform: [{ translateY: t1 }] }]} />
      <Animated.View style={[styles.blob, styles.blob2, { transform: [{ translateY: t2 }] }]} />

      <SafeAreaView style={{ flex: 1 }}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="arrow-back" size={26} color="#dab76eff" />
            </TouchableOpacity>
            <View>
              <Text style={styles.title}>{t('medicine_reminders')}</Text>
              <Text style={styles.subtitle}>{t('never_miss_dose')}</Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => {
              setEditingReminder(undefined);
              setModalVisible(true);
            }}
          >
            <Ionicons name="add" size={24} color="#000" />
          </TouchableOpacity>
        </View>
        
        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <BlurView intensity={40} tint="dark" style={styles.statCard}>
            <Text style={styles.statNumber}>{activeReminders.length}</Text>
            <Text style={styles.statLabel}>{t('active_reminders')}</Text>
          </BlurView>
          <BlurView intensity={40} tint="dark" style={[styles.statCard, styles.statCardPrimary]}>
            <Text style={[styles.statNumber, { color: '#fff' }]}>{dueCount}</Text>
            <Text style={[styles.statLabel, { color: '#fff' }]}>{t('due_today')}</Text>
          </BlurView>
          <BlurView intensity={40} tint="dark" style={styles.statCard}>
            <Text style={styles.statNumber}>{takenCount}</Text>
            <Text style={styles.statLabel}>{t('taken_today')}</Text>
          </BlurView>
        </View>

        {/* Tabs */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'active' && styles.tabActive]}
            onPress={() => setActiveTab('active')}
          >
            <Text style={[styles.tabText, activeTab === 'active' && styles.tabTextActive]}>
              {t('active_count')} ({activeReminders.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'completed' && styles.tabActive]}
            onPress={() => setActiveTab('completed')}
          >
            <Text style={[styles.tabText, activeTab === 'completed' && styles.tabTextActive]}>
              {t('inactive_count')} ({inactiveReminders.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Content */}
        {loading ? (
          <ActivityIndicator size="large" color="#dab76eff" style={styles.loader} />
        ) : displayedReminders.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="alarm-outline" size={48} color={Colors.textTertiary} />
            </View>
            <Text style={styles.emptyTitle}>{t('no_reminders_yet')}</Text>
            <Text style={styles.emptySub}>
              {activeTab === 'active'
                ? t('add_med_reminders_hint')
                : t('inactive_reminders_hint')}
            </Text>
            {activeTab === 'active' && medicineOptions.length > 0 && (
              <TouchableOpacity
                style={styles.emptyButton}
                onPress={() => setModalVisible(true)}
              >
                <Text style={styles.emptyButtonText}>{t('add_reminder')}</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
          >
            {displayedReminders.map((reminder) => (
              <ReminderCard
                key={reminder.id}
                reminder={reminder}
                onToggle={toggleReminder}
                onEdit={(r) => {
                  setEditingReminder(r);
                  setModalVisible(true);
                }}
                onDelete={deleteReminder}
              />
            ))}
          </ScrollView>
        )}

        <ReminderModal
          visible={modalVisible}
          onClose={() => {
            setModalVisible(false);
            setEditingReminder(undefined);
          }}
          onSave={saveReminder}
          reminder={editingReminder}
          medicineOptions={medicineOptions}
        />
      </SafeAreaView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0B0C' },
  blob: {
    position: 'absolute',
    borderRadius: 9999,
    opacity: 0.15,
  },
  blob1: {
    width: 350,
    height: 350,
    backgroundColor: '#dab76eff',
    top: -80,
    right: -120,
    transform: [{ scale: 1.2 }]
  },
  blob2: {
    width: 300,
    height: 300,
    backgroundColor: 'rgba(167, 139, 250, 0.8)',
    bottom: -50,
    left: -100,
  },
  
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.xxl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  title: { fontSize: FontSize.xxxl, fontWeight: FontWeight.bold, color: '#fff' },
  subtitle: { fontSize: FontSize.sm, color: Colors.textSecondary, marginTop: 2 },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadow.sm,
  },
  
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.xxl,
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'transparent',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    alignItems: 'center',
    ...Shadow.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  statCardPrimary: {
    backgroundColor: 'rgba(218, 183, 110, 0.15)',
    borderColor: 'rgba(218, 183, 110, 0.4)',
  },
  statNumber: {
    fontSize: FontSize.xxl,
    fontWeight: FontWeight.bold,
    color: '#fff',
  },
  statLabel: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.xxl,
    marginBottom: Spacing.lg,
    gap: Spacing.md,
  },
  tab: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  tabActive: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderColor: '#fff',
  },
  tabText: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.medium,
    color: Colors.textSecondary,
  },
  tabTextActive: {
    color: '#fff',
  },
  
  loader: { marginTop: 80 },
  list: { flex: 1, paddingHorizontal: Spacing.xxl },
  listContent: { paddingBottom: 120 },
  
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xxxl,
  },
  emptyIcon: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  emptyTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: '#fff' },
  emptySub: {
    fontSize: FontSize.sm,
    color: Colors.textTertiary,
    textAlign: 'center',
    marginTop: Spacing.sm,
    lineHeight: 20,
  },
  emptyButton: {
    marginTop: Spacing.xl,
    backgroundColor: '#fff',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
  },
  emptyButtonText: { color: '#000', fontWeight: FontWeight.semibold },
  
  reminderCard: {
    backgroundColor: 'transparent',
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    ...Shadow.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  reminderCardInactive: {
    opacity: 0.6,
  },
  reminderHeader: {
    gap: Spacing.sm,
  },
  reminderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  medicineIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  medicineName: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
    color: '#fff',
  },
  dosageText: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  timeContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  timeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  timeText: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.medium,
    color: '#fff',
  },
  daysContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  dayBadge: {
    flex: 1,
    minWidth: 34,
    paddingVertical: 4,
    alignItems: 'center',
    borderRadius: BorderRadius.sm,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  dayBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  dayText: {
    fontSize: 10,
    color: Colors.textSecondary,
  },
  dayTextActive: {
    color: '#fff',
  },
  instructionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: Spacing.xs,
  },
  instructionsText: {
    flex: 1,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  endDateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  endDateText: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  takeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.sm,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  takenButton: {
    backgroundColor: 'rgba(52, 211, 153, 0.2)',
  },
  takeButtonText: {
    fontSize: FontSize.sm,
    color: '#fff',
    fontWeight: FontWeight.medium,
  },
  takenButtonText: {
    color: '#34D399',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  iconButton: {
    padding: 6,
  },
  
  // Modal Styles
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  modalSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'transparent',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: Spacing.xxl,
    paddingTop: Spacing.md,
    paddingBottom: Platform.OS === 'ios' ? 34 : 16,
    maxHeight: SCREEN_HEIGHT * 0.92,
    ...Shadow.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'center',
    marginBottom: Spacing.lg,
  },
  modalTitle: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    color: '#fff',
    marginBottom: Spacing.lg,
  },
  inputGroup: {
    marginBottom: Spacing.lg,
  },
  label: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.medium,
    color: '#fff',
    marginBottom: Spacing.xs,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    fontSize: FontSize.md,
    color: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  medicineScroll: {
    flexDirection: 'row',
  },
  medicineOption: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginRight: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  medicineOptionSelected: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderColor: '#fff',
  },
  medicineOptionText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  medicineOptionTextSelected: {
    color: '#fff',
  },
  customOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  customOptionText: {
    fontSize: FontSize.sm,
    color: '#fff',
  },
  backButton: {
    marginTop: Spacing.sm,
  },
  backButtonText: {
    fontSize: FontSize.sm,
    color: '#fff',
  },
  timeInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.sm,
  },
  timeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  timeButtonText: {
    fontSize: FontSize.md,
    color: '#fff',
  },
  addTimeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  addTimeText: {
    fontSize: FontSize.sm,
    color: '#fff',
  },
  daysSelector: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  daysToggle: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    borderRadius: BorderRadius.sm,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  daysToggleActive: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  daysToggleText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  daysToggleTextActive: {
    color: '#fff',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  daySelector: {
    width: 48,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    borderRadius: BorderRadius.sm,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  daySelectorActive: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  daySelectorText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  daySelectorTextActive: {
    color: '#fff',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  dateButtonText: {
    fontSize: FontSize.md,
    color: '#fff',
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.xl,
    marginBottom: Spacing.xxl,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  cancelButtonText: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
  },
  saveButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    backgroundColor: '#fff',
  },
  saveButtonText: {
    fontSize: FontSize.md,
    color: '#000',
    fontWeight: FontWeight.bold,
  },
});