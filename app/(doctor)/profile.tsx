import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Switch,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../app/firebase';
import { useRouter } from 'expo-router';
import { useFocusEffect } from 'expo-router';
import { Colors, Spacing, BorderRadius, FontSize, Shadow } from '../../constants/theme';
import * as ImagePicker from 'expo-image-picker';

const CLOUDINARY_CLOUD_NAME = 'dwnsgport';
const CLOUDINARY_UPLOAD_PRESET = 'PRESCRIPTIONS';
const GOLD = '#dab76eff';
const BG_DARK = '#0B0B0C';

export default function DoctorProfileScreen() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [editing, setEditing] = useState(false);

  const [profile, setProfile] = useState({
    name: '',
    email: '',
    specialization: '',
    experience: '',
    consultationFee: '',
    degree: '',
    university: '',
    clinicName: '',
    clinicAddress: '',
    about: '',
    profilePic: '',
    online: true,
  });

  const fetchProfile = async () => {
    if (!user?.uid) return;
    try {
      const docRef = doc(db, 'doctors', user.uid);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const data = snap.data();
        setProfile({
          name: data.name || user.name || '',
          email: data.email || user.email || '',
          specialization: data.specialization || data.specialty || '',
          experience: String(data.experience || ''),
          consultationFee: String(data.consultationFee || data.fees || ''),
          degree: data.degree || data.qualifications || '',
          university: data.university || data.college || '',
          clinicName: data.clinicName || '',
          clinicAddress: data.clinicAddress || data.address || '',
          about: data.about || data.bio || '',
          profilePic: data.profilePic || data.photoURL || '',
          online: data.online !== false, // Default to true if undefined
        });
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchProfile();
    }, [user?.uid])
  );

  const handleImagePick = async () => {
    if (!editing) return;
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (!result.canceled) {
      setUploadingImage(true);
      try {
        const uri = result.assets[0].uri;
        const data = new FormData();
        data.append('file', { uri, type: 'image/jpeg', name: 'profile.jpg' } as any);
        data.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

        const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
          method: 'POST',
          body: data,
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const resJson = await response.json();
        
        if (resJson.secure_url) {
          setProfile({ ...profile, profilePic: resJson.secure_url });
        } else {
          Alert.alert('Error', 'Failed to upload to Cloudinary');
        }
      } catch (e) {
        Alert.alert('Upload Failed', 'Could not process upload');
      } finally {
        setUploadingImage(false);
      }
    }
  };

  const handleSave = async () => {
    if (!profile.specialization || !profile.consultationFee) {
      Alert.alert('Required', 'Please fill in specialization and consultation fee');
      return;
    }
    setSaving(true);
    try {
      await updateDoc(doc(db, 'doctors', user!.uid), {
        specialization: profile.specialization,
        specialty: profile.specialization, // sync legacy field
        experience: parseInt(profile.experience) || 0,
        consultationFee: parseFloat(profile.consultationFee) || 0,
        fees: parseFloat(profile.consultationFee) || 0, // sync legacy field
        degree: profile.degree,
        qualifications: profile.degree, // sync legacy field
        university: profile.university,
        college: profile.university, // sync legacy field
        clinicName: profile.clinicName,
        clinicAddress: profile.clinicAddress,
        address: profile.clinicAddress, // sync legacy field
        about: profile.about,
        bio: profile.about, // sync legacy field
        online: profile.online,
        isOnline: profile.online,
        profilePic: profile.profilePic,
        photoURL: profile.profilePic, // sync legacy field
        updatedAt: new Date(),
      });
      Alert.alert('Success', 'Profile updated successfully!');
      setEditing(false);
    } catch (error: any) {
      Alert.alert('Error', 'Failed to save changes to Firestore.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/login' as any);
        },
      },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color={GOLD} style={{ marginTop: 100 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={styles.headerTitle}>My Profile</Text>
          </View>

          {/* Profile Card & Avatar */}
          <View style={styles.profileCard}>
            <TouchableOpacity onPress={handleImagePick} disabled={!editing} activeOpacity={0.8} style={styles.avatarWrap}>
              {profile.profilePic ? (
                <Image source={{ uri: profile.profilePic }} style={styles.avatarImg} />
              ) : (
                <View style={styles.avatarFallback}>
                  <Ionicons name="person" size={36} color={GOLD} />
                </View>
              )}
              {editing && (
                <View style={styles.cameraBadge}>
                  <Ionicons name="camera" size={16} color={BG_DARK} />
                </View>
              )}
              {uploadingImage && (
                <View style={styles.avatarLoadingOverlay}>
                  <ActivityIndicator size="small" color={GOLD} />
                </View>
              )}
            </TouchableOpacity>

            <Text style={styles.name}>Dr. {profile.name}</Text>
            <Text style={styles.email}>{profile.email}</Text>
            <View style={styles.roleBadge}>
              <Text style={styles.roleText}>Verified Doctor</Text>
            </View>
          </View>

          {/* Form Actions */}
          <View style={styles.formSection}>
            <View style={styles.formHeader}>
              <Text style={styles.formTitle}>Clinical Details</Text>
              <TouchableOpacity onPress={() => editing ? handleSave() : setEditing(true)} style={styles.editButton}>
                {saving ? (
                  <ActivityIndicator color={BG_DARK} size="small" />
                ) : (
                  <>
                    <Ionicons name={editing ? 'save' : 'pencil'} size={18} color={BG_DARK} />
                    <Text style={styles.editText}>{editing ? 'Save' : 'Edit'}</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Inputs */}
            <Text style={styles.label}>Medical Degrees *</Text>
            <TextInput
              style={[styles.input, !editing && styles.inputDisabled]}
              value={profile.degree}
              onChangeText={(t) => setProfile({ ...profile, degree: t })}
              placeholder="e.g. MBBS, MD"
              placeholderTextColor="rgba(255,255,255,0.4)"
              editable={editing}
            />

            <Text style={styles.label}>College / University</Text>
            <TextInput
              style={[styles.input, !editing && styles.inputDisabled]}
              value={profile.university}
              onChangeText={(t) => setProfile({ ...profile, university: t })}
              placeholder="Where you graduated from"
              placeholderTextColor="rgba(255,255,255,0.4)"
              editable={editing}
            />

            <Text style={styles.label}>Specialization *</Text>
            <TextInput
              style={[styles.input, !editing && styles.inputDisabled]}
              value={profile.specialization}
              onChangeText={(t) => setProfile({ ...profile, specialization: t })}
              placeholder="e.g. Cardiology"
              placeholderTextColor="rgba(255,255,255,0.4)"
              editable={editing}
            />

            <View style={{ flexDirection: 'row', gap: 15 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Experience (Yrs) *</Text>
                <TextInput
                  style={[styles.input, !editing && styles.inputDisabled]}
                  value={profile.experience}
                  onChangeText={(t) => setProfile({ ...profile, experience: t })}
                  placeholder="0"
                  keyboardType="numeric"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  editable={editing}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Consultation Fee *</Text>
                <TextInput
                  style={[styles.input, !editing && styles.inputDisabled]}
                  value={profile.consultationFee}
                  onChangeText={(t) => setProfile({ ...profile, consultationFee: t })}
                  placeholder="₹ Amount"
                  keyboardType="numeric"
                  placeholderTextColor="rgba(255,255,255,0.4)"
                  editable={editing}
                />
              </View>
            </View>

            <Text style={styles.label}>Clinic Name</Text>
            <TextInput
              style={[styles.input, !editing && styles.inputDisabled]}
              value={profile.clinicName}
              onChangeText={(t) => setProfile({ ...profile, clinicName: t })}
              placeholder="e.g. Apollo Hospital / City Clinic"
              placeholderTextColor="rgba(255,255,255,0.4)"
              editable={editing}
            />

            <Text style={styles.label}>Clinic Address</Text>
            <TextInput
              style={[styles.input, styles.textArea, !editing && styles.inputDisabled]}
              value={profile.clinicAddress}
              onChangeText={(t) => setProfile({ ...profile, clinicAddress: t })}
              placeholder="Full location details"
              multiline
              numberOfLines={2}
              placeholderTextColor="rgba(255,255,255,0.4)"
              editable={editing}
            />

            <Text style={styles.label}>About Me</Text>
            <TextInput
              style={[styles.input, styles.textArea, { height: 100 }, !editing && styles.inputDisabled]}
              value={profile.about}
              onChangeText={(t) => setProfile({ ...profile, about: t })}
              placeholder="Write a short biography..."
              multiline
              numberOfLines={4}
              placeholderTextColor="rgba(255,255,255,0.4)"
              editable={editing}
            />

            <View style={styles.switchRow}>
              <View>
                <Text style={styles.switchLabel}>Accepting Appointments</Text>
                <Text style={styles.switchDesc}>Show as active to patients</Text>
              </View>
              <Switch
                value={profile.online}
                onValueChange={(val) => setProfile({ ...profile, online: val })}
                disabled={!editing}
                trackColor={{ false: '#333', true: 'rgba(218, 183, 110, 0.5)' }}
                thumbColor={profile.online ? GOLD : '#666'}
              />
            </View>
          </View>

          {/* Logout */}
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.7}>
            <Ionicons name="log-out-outline" size={22} color="#F87171" />
            <Text style={styles.logoutText}>Sign Out Securely</Text>
          </TouchableOpacity>

          <Text style={styles.version}>Zeyphra Health Doctor v1.0.0</Text>
          <View style={{ height: 32 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG_DARK },
  header: { paddingHorizontal: Spacing.xxl, paddingTop: Spacing.lg, paddingBottom: Spacing.md },
  headerTitle: { fontSize: 32, fontWeight: '900', color: '#fff', letterSpacing: -0.5 },
  
  profileCard: {
    backgroundColor: 'rgba(255,255,255,0.03)', marginHorizontal: Spacing.xxl, borderRadius: BorderRadius.xl,
    padding: Spacing.xxl, alignItems: 'center', marginTop: Spacing.md,
    borderWidth: 1, borderColor: 'rgba(218, 183, 110, 0.15)',
  },
  avatarWrap: {
    width: 88, height: 88, borderRadius: 44,
    marginBottom: Spacing.md,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarImg: {
    width: '100%', height: '100%', borderRadius: 44,
    borderWidth: 2, borderColor: GOLD,
  },
  avatarFallback: {
    width: '100%', height: '100%', borderRadius: 44, 
    backgroundColor: 'rgba(218, 183, 110, 0.1)',
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: GOLD,
  },
  cameraBadge: {
    position: 'absolute', bottom: 0, right: -5,
    backgroundColor: GOLD, width: 28, height: 28, borderRadius: 14,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: BG_DARK
  },
  avatarLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 44,
    justifyContent: 'center', alignItems: 'center',
  },
  name: { fontSize: 22, fontWeight: '800', color: '#fff' },
  email: { fontSize: FontSize.sm, color: 'rgba(255,255,255,0.6)', marginTop: 4 },
  roleBadge: {
    marginTop: Spacing.md, backgroundColor: 'rgba(218, 183, 110, 0.15)',
    paddingHorizontal: Spacing.lg, paddingVertical: 6, borderRadius: BorderRadius.full,
    borderWidth: 1, borderColor: 'rgba(218, 183, 110, 0.3)'
  },
  roleText: { fontSize: FontSize.xs, fontWeight: 'bold', color: GOLD },

  formSection: {
    backgroundColor: 'rgba(255,255,255,0.03)', marginHorizontal: Spacing.xxl, marginTop: Spacing.xl,
    borderRadius: BorderRadius.xl, padding: Spacing.xl,
    borderWidth: 1, borderColor: 'rgba(218, 183, 110, 0.15)',
  },
  formHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
  formTitle: { fontSize: 20, fontWeight: '800', color: '#fff' },
  editButton: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.xs,
    paddingHorizontal: Spacing.md, paddingVertical: 8,
    backgroundColor: GOLD, borderRadius: BorderRadius.sm,
  },
  editText: { fontSize: FontSize.sm, color: BG_DARK, fontWeight: '800' },
  
  label: { fontSize: FontSize.sm, fontWeight: '600', color: '#fff', marginBottom: 6, marginTop: Spacing.lg },
  input: {
    backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md,
    fontSize: FontSize.md, color: '#fff', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  inputDisabled: { opacity: 0.5, backgroundColor: 'transparent', borderColor: 'transparent' },
  textArea: { height: 72, textAlignVertical: 'top' },
  
  switchRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: Spacing.xl, paddingTop: Spacing.xl, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)',
  },
  switchLabel: { fontSize: FontSize.md, fontWeight: 'bold', color: '#fff' },
  switchDesc: { fontSize: FontSize.xs, color: 'rgba(255,255,255,0.5)', marginTop: 2 },
  
  logoutButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(248, 113, 113, 0.1)', marginHorizontal: Spacing.xxl,
    marginTop: Spacing.xl, paddingVertical: Spacing.lg, borderRadius: BorderRadius.lg, gap: Spacing.sm,
    borderWidth: 1, borderColor: 'rgba(248, 113, 113, 0.2)'
  },
  logoutText: { fontSize: FontSize.md, fontWeight: 'bold', color: '#F87171' },
  version: { textAlign: 'center', fontSize: FontSize.xs, color: 'rgba(255,255,255,0.3)', marginTop: Spacing.xl },
});
