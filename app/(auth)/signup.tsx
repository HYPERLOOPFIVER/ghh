import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
  Animated,
  Dimensions,
  Modal,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, FontSize, Shadow } from '../../constants/theme';
import { BlurView } from 'expo-blur';

const { width, height } = Dimensions.get('window');
const GOLD = '#dab76eff';
const BG_DARK = '#0B0B0C';

// Cloudinary Credentials from User
const CLOUDINARY_CLOUD_NAME = 'dwnsgport';
const CLOUDINARY_UPLOAD_PRESET = 'PRESCRIPTIONS';

export default function Signup() {
  // Base State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'patient' | 'doctor' | 'hospital' | 'lab' | 'compounder'>('patient');
  
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Doctor Specific State
  const [showDoctorModal, setShowDoctorModal] = useState(false);
  const [doctorStep, setDoctorStep] = useState(1);
  const [degree, setDegree] = useState('');
  const [university, setUniversity] = useState('');
  const [experience, setExperience] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [fee, setFee] = useState('');
  const [about, setAbout] = useState('');
  const [clinicAddress, setClinicAddress] = useState('');
  const [documentImage, setDocumentImage] = useState<string | null>(null);

  // Lab Specific State
  const [showLabModal, setShowLabModal] = useState(false);
  const [labName, setLabName] = useState('');
  const [labCity, setLabCity] = useState('');
  const [labAddress, setLabAddress] = useState('');
  const [labServices, setLabServices] = useState<{ name: string; price: string; category: string }[]>([
    { name: '', price: '', category: 'Blood Test' },
  ]);

  // Compounder Specific State
  const [showCompounderModal, setShowCompounderModal] = useState(false);
  const [linkedLabId, setLinkedLabId] = useState('');

  const { signup } = useAuth();
  const router = useRouter();

  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 4000, useNativeDriver: true }),
        Animated.timing(glowAnim, { toValue: 0, duration: 4000, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const handleRoleSelect = (selectedRole: any) => {
    setRole(selectedRole);
    if (selectedRole === 'doctor') {
      setShowDoctorModal(true);
      setDoctorStep(1);
    }
    if (selectedRole === 'lab') {
      setShowLabModal(true);
    }
    if (selectedRole === 'compounder') {
      setShowCompounderModal(true);
    }
  };

  // Allow re-opening modal by tapping selected role again
  const handleRoleTap = (selectedRole: any) => {
    if (role === selectedRole) {
      if (selectedRole === 'doctor') { setShowDoctorModal(true); setDoctorStep(1); }
      if (selectedRole === 'lab') setShowLabModal(true);
      if (selectedRole === 'compounder') setShowCompounderModal(true);
      return;
    }
    handleRoleSelect(selectedRole);
  };

  const pickDocumentImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
    });

    if (!result.canceled) {
      setDocumentImage(result.assets[0].uri);
    }
  };

  const uploadToCloudinary = async (imageUri: string) => {
    const data = new FormData();
    data.append('file', {
      uri: imageUri,
      type: 'image/jpeg',
      name: 'doctor_verification.jpg',
    } as any);
    data.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    
    try {
      const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
        method: 'POST',
        body: data,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      const result = await response.json();
      if (result.secure_url) {
        return result.secure_url;
      } else {
        throw new Error('Cloudinary upload failed');
      }
    } catch (e) {
      console.error('Upload Error:', e);
      throw e;
    }
  };

  const handleSignup = async () => {
    if (!name || !email || !password || !phone) {
      Alert.alert('Error', 'Please fill in all basic fields');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    if (role === 'doctor') {
      if (!degree || !university || !experience || !specialization || !fee || !about || !clinicAddress) {
        Alert.alert('Error', 'Incomplete Doctor Profile. Please tap the Doctor role again to finish setup.');
        return;
      }
      if (!documentImage) {
        Alert.alert('Error', 'Verification Document is required for Doctors.');
        return;
      }
    }

    setLoading(true);

    try {
      let cloudinaryUrl = '';
      if (role === 'doctor' && documentImage) {
        cloudinaryUrl = await uploadToCloudinary(documentImage);
      }

      await signup({
        name,
        email: email.trim().toLowerCase(),
        password,
        phone,
        role,
        degree,
        experience,
        specialization,
        about,
        clinicAddress,
        consultationFee: Number(fee),
        documentUrl: cloudinaryUrl,
        university,
        labName,
        city: labCity,
        labAddress,
        labPhone: phone,
        services: role === 'lab' ? labServices.filter(s => s.name && s.price).map(s => ({ name: s.name, price: Number(s.price), category: s.category })) : undefined,
        linkedLabId,
      });

      if (role === 'doctor') {
        router.replace('/(doctor)/dashboard' as any);
      } else if (role === 'hospital') {
        router.replace('/(hospital)/dashboard' as any);
      } else if (role === 'lab') {
        router.replace('/(lab)/dashboard' as any);
      } else if (role === 'compounder') {
        router.replace('/(compounder)/dashboard' as any);
      } else {
        router.replace('/(user)/home' as any);
      }

    } catch (error: any) {
      Alert.alert('Signup Failed', error.message);
    } finally {
      setLoading(false);
    }
  };

  const roles = [
    { key: 'patient' as const, label: 'Patient', icon: 'person', desc: 'Book appointments' },
    { key: 'doctor' as const, label: 'Doctor', icon: 'medical', desc: 'Manage patients' },
    { key: 'hospital' as const, label: 'Hospital', icon: 'business', desc: 'Facility logic' },
    { key: 'lab' as const, label: 'Lab', icon: 'flask', desc: 'Diagnostic lab' },
    { key: 'compounder' as const, label: 'Compounder', icon: 'fitness', desc: 'Field agent' },
  ];

  const renderDoctorModal = () => (
    <Modal visible={showDoctorModal} animationType="slide" transparent>
      <BlurView intensity={70} tint="dark" style={StyleSheet.absoluteFill} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalContainer}>
        
        <View style={styles.modalContent}>
          <TouchableOpacity style={styles.modalClose} onPress={() => setShowDoctorModal(false)}>
            <Ionicons name="close" size={24} color="#fff" />
          </TouchableOpacity>
          
          <Text style={styles.modalTitle}>Doctor Onboarding</Text>
          <Text style={styles.modalSubtitle}>
            {doctorStep === 1 ? 'Step 1: Clinical Profile' : 'Step 2: Verification'}
          </Text>

          <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
            {doctorStep === 1 ? (
              <View>
                <TextInput style={styles.modalInput} placeholder="Medical Degrees (e.g. MBBS, MD)" placeholderTextColor="rgba(255,255,255,0.4)" value={degree} onChangeText={setDegree} />
                <TextInput style={styles.modalInput} placeholder="College / University" placeholderTextColor="rgba(255,255,255,0.4)" value={university} onChangeText={setUniversity} />
                <TextInput style={styles.modalInput} placeholder="Specialization (e.g. Cardiology)" placeholderTextColor="rgba(255,255,255,0.4)" value={specialization} onChangeText={setSpecialization} />
                <TextInput style={styles.modalInput} placeholder="Years of Experience" placeholderTextColor="rgba(255,255,255,0.4)" value={experience} onChangeText={setExperience} keyboardType="numeric" />
                <TextInput style={styles.modalInput} placeholder="Consultation Fee (₹)" placeholderTextColor="rgba(255,255,255,0.4)" value={fee} onChangeText={setFee} keyboardType="numeric" />
                <TextInput style={styles.modalInput} placeholder="Clinic Address" placeholderTextColor="rgba(255,255,255,0.4)" value={clinicAddress} onChangeText={setClinicAddress} />
                <TextInput style={[styles.modalInput, { height: 100, paddingTop: 15 }]} placeholder="About yourself & credentials..." placeholderTextColor="rgba(255,255,255,0.4)" value={about} onChangeText={setAbout} multiline />
                
                <TouchableOpacity style={styles.modalPrimaryBtn} onPress={() => setDoctorStep(2)}>
                  <LinearGradient colors={[GOLD, '#c29d51']} style={styles.modalPrimaryGradient}>
                    <Text style={styles.modalPrimaryBtnText}>Next: Document Upload ↗</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                <Ionicons name="cloud-upload-outline" size={60} color={GOLD} style={{ marginBottom: 20 }} />
                <Text style={{ color: '#fff', fontSize: 16, textAlign: 'center', marginBottom: 20, opacity: 0.8 }}>
                  Upload a clear image of your Medical License or Registration Certificate.
                </Text>
                
                <TouchableOpacity style={styles.uploadBtn} onPress={pickDocumentImage}>
                  {documentImage ? (
                    <Image source={{ uri: documentImage }} style={styles.uploadedImg} />
                  ) : (
                    <Text style={styles.uploadBtnText}>Select Image From Gallery</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.modalPrimaryBtn, { marginTop: 30 }]} 
                  onPress={() => setShowDoctorModal(false)}
                >
                  <LinearGradient colors={[GOLD, '#c29d51']} style={styles.modalPrimaryGradient}>
                    <Text style={styles.modalPrimaryBtnText}>Save Profile & Close</Text>
                  </LinearGradient>
                </TouchableOpacity>
                <TouchableOpacity style={{ marginTop: 20 }} onPress={() => setDoctorStep(1)}>
                  <Text style={{ color: GOLD, fontWeight: 'bold' }}>← Back to details</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  const TEST_CATEGORIES = ['Blood Test', 'Cardio Test', 'Liver Function', 'Kidney Function', 'Urine Test', 'Sugar Test', 'Thyroid Test'];

  const addServiceRow = () => {
    setLabServices([...labServices, { name: '', price: '', category: 'Blood Test' }]);
  };

  const updateService = (index: number, field: string, value: string) => {
    const updated = [...labServices];
    (updated[index] as any)[field] = value;
    setLabServices(updated);
  };

  const removeService = (index: number) => {
    if (labServices.length > 1) {
      setLabServices(labServices.filter((_, i) => i !== index));
    }
  };

  const renderLabModal = () => (
    <Modal visible={showLabModal} animationType="slide" transparent>
      <BlurView intensity={70} tint="dark" style={StyleSheet.absoluteFill} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalContainer}>
        <View style={styles.modalContent}>
          <TouchableOpacity style={styles.modalClose} onPress={() => setShowLabModal(false)}>
            <Ionicons name="close" size={24} color="#fff" />
          </TouchableOpacity>
          
          <Text style={styles.modalTitle}>Lab Onboarding</Text>
          <Text style={styles.modalSubtitle}>Setup your diagnostic lab</Text>

          <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
            <TextInput style={styles.modalInput} placeholder="Lab Name (e.g. Pathkind Labs)" placeholderTextColor="rgba(255,255,255,0.4)" value={labName} onChangeText={setLabName} />
            <TextInput style={styles.modalInput} placeholder="City (e.g. Delhi, Mumbai)" placeholderTextColor="rgba(255,255,255,0.4)" value={labCity} onChangeText={setLabCity} />
            <TextInput style={[styles.modalInput, { height: 80 }]} placeholder="Lab Address" placeholderTextColor="rgba(255,255,255,0.4)" value={labAddress} onChangeText={setLabAddress} multiline />
            
            <Text style={{ color: GOLD, fontWeight: '800', fontSize: 16, marginTop: 10, marginBottom: 12 }}>Services & Pricing</Text>
            
            {labServices.map((service, index) => (
              <View key={index} style={{ marginBottom: 12, backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 12, padding: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <Text style={{ color: '#fff', fontWeight: '600', fontSize: 13 }}>Test #{index + 1}</Text>
                  {labServices.length > 1 && (
                    <TouchableOpacity onPress={() => removeService(index)}>
                      <Ionicons name="trash-outline" size={18} color="#F87171" />
                    </TouchableOpacity>
                  )}
                </View>
                <TextInput style={[styles.modalInput, { marginBottom: 8 }]} placeholder="Test Name (e.g. CBC, Blood Sugar)" placeholderTextColor="rgba(255,255,255,0.4)" value={service.name} onChangeText={(v) => updateService(index, 'name', v)} />
                <TextInput style={[styles.modalInput, { marginBottom: 8 }]} placeholder="Price (INR)" placeholderTextColor="rgba(255,255,255,0.4)" value={service.price} onChangeText={(v) => updateService(index, 'price', v)} keyboardType="numeric" />
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {TEST_CATEGORIES.map((cat) => (
                      <TouchableOpacity key={cat} 
                        style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: service.category === cat ? GOLD : 'rgba(255,255,255,0.08)' }}
                        onPress={() => updateService(index, 'category', cat)}>
                        <Text style={{ fontSize: 11, fontWeight: '600', color: service.category === cat ? BG_DARK : '#fff' }}>{cat}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </View>
            ))}
            
            <TouchableOpacity onPress={addServiceRow} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 }}>
              <Ionicons name="add-circle-outline" size={22} color={GOLD} />
              <Text style={{ color: GOLD, fontWeight: '700' }}>Add Another Test</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={[styles.modalPrimaryBtn, { marginTop: 20 }]} onPress={() => setShowLabModal(false)}>
              <LinearGradient colors={[GOLD, '#c29d51']} style={styles.modalPrimaryGradient}>
                <Text style={styles.modalPrimaryBtnText}>Save Lab Profile</Text>
              </LinearGradient>
            </TouchableOpacity>
            <View style={{ height: 40 }} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  const renderCompounderModal = () => (
    <Modal visible={showCompounderModal} animationType="slide" transparent>
      <BlurView intensity={70} tint="dark" style={StyleSheet.absoluteFill} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalContainer}>
        <View style={styles.modalContent}>
          <TouchableOpacity style={styles.modalClose} onPress={() => setShowCompounderModal(false)}>
            <Ionicons name="close" size={24} color="#fff" />
          </TouchableOpacity>
          
          <Text style={styles.modalTitle}>Compounder Onboarding</Text>
          <Text style={styles.modalSubtitle}>Field agent for home lab tests</Text>

          <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
            <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 14, marginBottom: 16, lineHeight: 20 }}>
              As a compounder, you'll be assigned to a lab after signup. The lab admin will link you from their dashboard. You can also enter a Lab ID if provided.
            </Text>
            <TextInput style={styles.modalInput} placeholder="Lab ID (optional - lab will assign you)" placeholderTextColor="rgba(255,255,255,0.4)" value={linkedLabId} onChangeText={setLinkedLabId} />
            
            <TouchableOpacity style={[styles.modalPrimaryBtn, { marginTop: 20 }]} onPress={() => setShowCompounderModal(false)}>
              <LinearGradient colors={[GOLD, '#c29d51']} style={styles.modalPrimaryGradient}>
                <Text style={styles.modalPrimaryBtnText}>Save & Continue</Text>
              </LinearGradient>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  return (
    <View style={styles.mainContainer}>
      {/* Animated Gradient Background Aura */}
      <Animated.View style={[styles.glowContainer, { opacity: glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0.8] }) }]}>
        <LinearGradient
          colors={['transparent', 'rgba(162, 70, 165, 0.15)', 'rgba(218, 183, 110, 0.35)']}
          style={StyleSheet.absoluteFillObject}
          start={{ x: 0.1, y: 0.1 }}
          end={{ x: 0.9, y: 0.9 }}
        />
      </Animated.View>

      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

            <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>

            <View style={{ marginBottom: Spacing.xl }}>
              <Text style={styles.title}>Create Account</Text>
              <Text style={styles.subtitle}>Join Zeyphra Healthcare</Text>
            </View>

            <BlurView intensity={40} tint="dark" style={styles.glassCard}>
              <View style={styles.form}>
                
                {/* NAME */}
                <View style={styles.inputContainer}>
                  <Ionicons name="person-outline" size={20} color={GOLD} style={styles.inputIcon} />
                  <TextInput style={styles.input} placeholder="Full Name" value={name} onChangeText={setName} placeholderTextColor="rgba(255,255,255,0.4)" />
                </View>

                {/* EMAIL */}
                <View style={styles.inputContainer}>
                  <Ionicons name="mail-outline" size={20} color={GOLD} style={styles.inputIcon} />
                  <TextInput style={styles.input} placeholder="Email address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholderTextColor="rgba(255,255,255,0.4)" />
                </View>

                {/* PHONE */}
                <View style={styles.inputContainer}>
                  <Ionicons name="call-outline" size={20} color={GOLD} style={styles.inputIcon} />
                  <TextInput style={styles.input} placeholder="Phone Number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholderTextColor="rgba(255,255,255,0.4)" />
                </View>

                {/* PASSWORD */}
                <View style={styles.inputContainer}>
                  <Ionicons name="lock-closed-outline" size={20} color={GOLD} style={styles.inputIcon} />
                  <TextInput style={styles.input} placeholder="Password (min 6 chars)" value={password} onChangeText={setPassword} secureTextEntry={!showPassword} placeholderTextColor="rgba(255,255,255,0.4)" />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                    <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={GOLD} />
                  </TouchableOpacity>
                </View>

                {/* ROLE */}
                <Text style={styles.roleLabel}>I am a:</Text>
                <View style={styles.roleContainer}>
                  {roles.map((r) => (
                    <TouchableOpacity
                      key={r.key}
                      style={[styles.roleButton, role === r.key && styles.roleButtonActive]}
                      onPress={() => handleRoleTap(r.key)}
                    >
                      <Ionicons name={r.icon as any} size={24} color={role === r.key ? BG_DARK : GOLD} />
                      <Text style={[styles.roleText, role === r.key && styles.roleTextActive]}>{r.label}</Text>
                      {role === r.key && ['doctor', 'lab', 'compounder'].includes(r.key) && (
                        <Text style={{fontSize:10, color: BG_DARK, marginTop:2, fontWeight: '700'}}>Tap to edit</Text>
                      )}
                    </TouchableOpacity>
                  ))}
                </View>

                {/* SUBMIT BUTTON */}
                <TouchableOpacity
                  style={styles.actionBtnContainer}
                  onPress={handleSignup}
                  disabled={loading}
                >
                  <LinearGradient
                    colors={[GOLD, '#c29d51']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.actionBtn, loading && { opacity: 0.7 }]}
                  >
                    {loading ? (
                      <ActivityIndicator color={BG_DARK} />
                    ) : (
                      <Text style={styles.actionBtnText}>Create Account ↗</Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

              </View>
            </BlurView>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* Attach Modal */}
      {renderDoctorModal()}
      {renderLabModal()}
      {renderCompounderModal()}

    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: BG_DARK },
  glowContainer: { ...StyleSheet.absoluteFillObject },
  container: { flex: 1 },
  keyboardView: { flex: 1 },
  scrollContent: { flexGrow: 1, padding: Spacing.xl },
  glassCard: { 
    borderRadius: BorderRadius.xxl, 
    padding: Spacing.xl, 
    borderWidth: 1, 
    borderColor: 'rgba(218, 183, 110, 0.25)', 
    overflow: 'hidden',
    backgroundColor: 'rgba(15, 17, 11, 0.4)' 
  },
  backButton: { width: 44, height: 44, justifyContent: 'center', marginBottom: Spacing.sm },
  title: { fontSize: 36, fontWeight: '900', color: '#fff', letterSpacing: -1 },
  subtitle: { fontSize: FontSize.md, color: 'rgba(255,255,255,0.6)', marginTop: Spacing.xs },
  form: { width: '100%' },

  inputContainer: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.lg, marginBottom: Spacing.lg,
    height: 60, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
  },
  inputIcon: { marginRight: Spacing.md },
  input: { flex: 1, fontSize: FontSize.md, color: Colors.text },

  roleLabel: { fontSize: FontSize.md, fontWeight: '700', marginBottom: Spacing.md, color: '#fff' },
  roleContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.xxl },

  roleButton: {
    width: '30%',
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(218, 183, 110, 0.2)',
  },
  roleButtonActive: { backgroundColor: GOLD, borderColor: GOLD },
  roleText: { marginTop: Spacing.sm, color: '#fff', fontWeight:'600', fontSize: 12 },
  roleTextActive: { color: BG_DARK, fontWeight: '900' },

  actionBtnContainer: {
    ...Shadow.md,
    shadowColor: GOLD,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  actionBtn: {
    borderRadius: BorderRadius.lg, height: 60,
    justifyContent: 'center', alignItems: 'center',
  },
  actionBtnText: { color: BG_DARK, fontSize: FontSize.lg, fontWeight: '900', letterSpacing: 0.5 },

  // Doctor Modal Styles
  modalContainer: { flex: 1, justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: '#1A1C14',
    borderTopLeftRadius: BorderRadius.xxl,
    borderTopRightRadius: BorderRadius.xxl,
    padding: Spacing.xxl,
    minHeight: height * 0.75,
    borderTopWidth: 1,
    borderTopColor: 'rgba(218, 183, 110, 0.3)'
  },
  modalClose: { alignSelf: 'flex-end', padding: 5, marginBottom: 10 },
  modalTitle: { fontSize: 28, fontWeight: '900', color: '#fff' },
  modalSubtitle: { fontSize: FontSize.md, color: GOLD, marginBottom: Spacing.xl, fontWeight: 'bold' },
  modalScroll: { flex: 1 },
  modalInput: {
    backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.lg, marginBottom: Spacing.lg,
    height: 60, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
    color: '#fff', fontSize: FontSize.md,
  },
  modalPrimaryBtn: {
    ...Shadow.md, shadowColor: GOLD, shadowOpacity: 0.3, shadowRadius: 10, marginTop: Spacing.lg
  },
  modalPrimaryGradient: {
    borderRadius: BorderRadius.lg, height: 60,
    justifyContent: 'center', alignItems: 'center',
  },
  modalPrimaryBtnText: { color: BG_DARK, fontSize: FontSize.lg, fontWeight: '900' },
  
  uploadBtn: {
    width: '100%', height: 200, 
    borderWidth: 2, borderColor: GOLD, borderStyle: 'dashed',
    borderRadius: BorderRadius.xl,
    justifyContent: 'center', alignItems: 'center',
    backgroundColor: 'rgba(218, 183, 110, 0.05)',
    overflow: 'hidden'
  },
  uploadBtnText: { color: GOLD, fontWeight: 'bold', fontSize: 16 },
  uploadedImg: { width: '100%', height: '100%', resizeMode: 'cover' }
});
