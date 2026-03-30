import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, Spacing, BorderRadius, FontSize, FontWeight } from '../../constants/theme';

export default function Emergency() {
  const router = useRouter();

  const handleCall = (number: string) => {
    Linking.openURL(`tel:${number}`).catch(() => {
      Alert.alert('Error', 'Unable to make call');
    });
  };

  const emergencyNumbers = [
    { name: 'Ambulance', number: '108', icon: 'medkit', color: Colors.error },
    { name: 'Police', number: '100', icon: 'shield', color: Colors.primary },
    { name: 'Fire', number: '101', icon: 'flame', color: Colors.warning },
    { name: 'Women Helpline', number: '1091', icon: 'people', color: Colors.secondary },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Emergency</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.content}>
        <View style={styles.alertIcon}>
          <Ionicons name="warning" size={48} color={Colors.error} />
        </View>
        <Text style={styles.title}>Emergency Numbers</Text>
        <Text style={styles.subtitle}>Tap to call immediately</Text>

        {emergencyNumbers.map((item) => (
          <TouchableOpacity key={item.number} style={styles.card} onPress={() => handleCall(item.number)} activeOpacity={0.7}>
            <View style={[styles.cardIcon, { backgroundColor: item.color + '18' }]}>
              <Ionicons name={item.icon as any} size={28} color={item.color} />
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardName}>{item.name}</Text>
              <Text style={styles.cardNumber}>{item.number}</Text>
            </View>
            <Ionicons name="call" size={24} color={item.color} />
          </TouchableOpacity>
        ))}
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
  content: { padding: Spacing.xxl, alignItems: 'center' },
  alertIcon: { marginBottom: Spacing.lg },
  title: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, color: Colors.text },
  subtitle: { fontSize: FontSize.md, color: Colors.textSecondary, marginBottom: Spacing.xxl },
  card: {
    flexDirection: 'row', alignItems: 'center', width: '100%',
    backgroundColor: Colors.surface, borderRadius: BorderRadius.md,
    padding: Spacing.lg, marginBottom: Spacing.md,
    borderWidth: 1, borderColor: Colors.borderLight,
  },
  cardIcon: { width: 52, height: 52, borderRadius: BorderRadius.md, justifyContent: 'center', alignItems: 'center' },
  cardInfo: { flex: 1, marginLeft: Spacing.lg },
  cardName: { fontSize: FontSize.lg, fontWeight: FontWeight.semibold, color: Colors.text },
  cardNumber: { fontSize: FontSize.md, color: Colors.textSecondary, marginTop: 2 },
});
