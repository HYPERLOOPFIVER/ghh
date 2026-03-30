const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, 'app/(user)/home.tsx');
let content = fs.readFileSync(file, 'utf8');

// 1. Add reanimated import
content = content.replace(
  "import {\n  View, Text, StyleSheet, ScrollView, TouchableOpacity,\n  ActivityIndicator, Modal, Pressable, Dimensions,\n  TextInput, Alert, KeyboardAvoidingView, Platform,\n  Image, Animated,\n} from 'react-native';",
  "import {\n  View, Text, StyleSheet, ScrollView, TouchableOpacity,\n  ActivityIndicator, Modal, Pressable, Dimensions,\n  TextInput, Alert, KeyboardAvoidingView, Platform,\n  Image,\n} from 'react-native';\nimport Reanimated, { FadeInDown } from 'react-native-reanimated';"
);

// 2. Update Theme Tokens
const oldTokens = `const T = {
  bg:           '#000000',
  surface:      'rgba(255,255,255,0.08)',
  surfaceAlt:   'rgba(255,255,255,0.04)',
  accent:       '#FFFFFF',
  accentFaint:  'rgba(255,255,255,0.1)',
  accentMid:    'rgba(255,255,255,0.4)',
  ink:          '#FFFFFF',
  inkMid:       '#A1A1AA',
  inkFaint:     '#71717A',
  border:       'rgba(255,255,255,0.15)',
  borderStrong: 'rgba(255,255,255,0.3)',
  gold:         '#FCD34D',
  goldFaint:    'rgba(252, 211, 77, 0.15)',
  green:        '#34D399',
  greenFaint:   'rgba(52, 211, 153, 0.15)',
  error:        '#F87171',
  errorFaint:   'rgba(248, 113, 113, 0.15)',
  purple:       '#A78BFA',
  purpleFaint:  'rgba(167, 139, 250, 0.15)',
};`;

const newTokens = `const T = {
  bg:           '#0D0604',
  surface:      'rgba(255,255,255,0.05)',
  surfaceAlt:   'rgba(255,255,255,0.02)',
  accent:       '#D95315',
  accentFaint:  'rgba(217,83,21,0.15)',
  accentMid:    '#F07D43',
  ink:          '#FFFFFF',
  inkMid:       '#A1A1AA',
  inkFaint:     '#8A7A70',
  border:       'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.15)',
  gold:         '#FCD34D',
  goldFaint:    'rgba(252, 211, 77, 0.15)',
  green:        '#0E8A5E',
  greenFaint:   'rgba(14, 138, 94, 0.15)',
  error:        '#F87171',
  errorFaint:   'rgba(248, 113, 113, 0.15)',
  purple:       '#A78BFA',
  purpleFaint:  'rgba(167, 139, 250, 0.15)',
};`;
content = content.replace(oldTokens, newTokens);

// 3. Replace Home component UI 
const mainComponentStartIdx = content.indexOf('  const getGreeting = useCallback(() => {');
const mainComponentEndIdx = content.indexOf('const s = StyleSheet.create({');

if (mainComponentStartIdx !== -1 && mainComponentEndIdx !== -1) {
  const newUI = `  const [activeTab, setActiveTab] = useState('Dentist');
  const dentaCategories = ['Dentist', 'Surgery', 'Orthodontist', 'Pediatric'];

  return (
    <SafeAreaView style={s.root}>
      <View style={{ flex: 1 }}>
        <View style={s.dHeader}>
          <TouchableOpacity style={s.dBtnBack} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={24} color={T.inkFaint} />
          </TouchableOpacity>
          <View style={s.dLocationPill}>
            <Ionicons name="location-outline" size={14} color={T.inkFaint} />
            <Text style={s.dLocationTxt}>Barcelona</Text>
          </View>
        </View>

        <ScrollView style={s.scroll} showsVerticalScrollIndicator={false}>
          <View style={s.dTitleRow}>
            <Text style={s.dTitle}>Choose{'\\n'}a Specialist</Text>
            <TouchableOpacity onPress={() => router.push('/(user)/bookings')} style={{ alignSelf: 'flex-start', marginTop: 10 }}>
              <Text style={s.dSeeAll}>See All</Text>
            </TouchableOpacity>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.dCatScroll} contentContainerStyle={s.dCatContent}>
            {dentaCategories.map((cat) => (
              <TouchableOpacity key={cat} style={[s.dCatChip, activeTab === cat && s.dCatChipActive]} onPress={() => setActiveTab(cat)}>
                <Text style={[s.dCatTxt, activeTab === cat && s.dCatTxtActive]}>{cat}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={s.dDocList}>
            {loading ? (
              <ActivityIndicator color={T.accent} style={{ marginVertical: 40 }} />
            ) : doctors.length === 0 ? (
              <View style={s.emptyCard}>
                <Text style={s.emptyTxt}>No specialists available in this category.</Text>
              </View>
            ) : (
              doctors.map((doctor, idx) => (
                <Reanimated.View key={doctor.id} entering={FadeInDown.delay(idx * 150).springify()}>
                  <TouchableOpacity
                    style={s.dCard}
                    onPress={() => { setSelectedDoctor(doctor); setSheetVisible(true); }}
                    onLongPress={() => openProfile(doctor)}
                    activeOpacity={0.9}
                  >
                    <Image source={doctor.photoURL ? { uri: doctor.photoURL } : require('../../assets/images/google.png')} style={s.dCardImg} />
                    <View style={s.dCardGrad} />
                    
                    <View style={s.dCardContent}>
                      <Text style={s.dCardName}>Dr. {doctor.name}</Text>
                    </View>

                    {idx === 0 ? (
                      <View style={s.dCardBadgeGreen}>
                        <Text style={s.dCardBadgeTxtGreen}>Available</Text>
                      </View>
                    ) : (
                      <View style={s.dCardBadgeGrey}>
                        <Text style={s.dCardBadgeTxtGrey}>Thu, May 22</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                </Reanimated.View>
              ))
            )}
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>

        <SearchModal visible={searchVisible} onClose={() => setSearchVisible(false)}
          onSelect={(d) => { setSearchVisible(false); setTimeout(() => { setSelectedDoctor(d); setSheetVisible(true); }, 150); }} />

        <DoctorSheet
          doctor={selectedDoctor}
          visible={sheetVisible}
          onClose={() => setSheetVisible(false)}
          onBook={(d) => { setSheetVisible(false); setSelectedDoctor(d); setTimeout(() => setBookVisible(true), 300); }}
          onViewProfile={(d) => { setSelectedDoctor(d); setTimeout(() => setProfileVisible(true), 300); }}
        />

        <DoctorProfileModal
          doctor={selectedDoctor}
          visible={profileVisible}
          onClose={() => setProfileVisible(false)}
          onBook={(d) => {
            setProfileVisible(false);
            setSelectedDoctor(d);
            setTimeout(() => setBookVisible(true), 300);
          }}
        />

        <BookingFlow doctor={selectedDoctor} visible={bookVisible}
          onClose={() => setBookVisible(false)}
          userData={userData} userId={user?.uid || ''}
          onSuccess={() => setBookVisible(false)} />

        <Toast toast={toast} onHide={() => setToast(null)} />
      </View>
    </SafeAreaView>
  );
}

`;

  content = content.substring(0, mainComponentStartIdx) + newUI + content.substring(mainComponentEndIdx);
}

// 4. Update Styles
const newStylesStr = `const s = StyleSheet.create({
  root:   { flex: 1, backgroundColor: T.bg },
  scroll: { flex: 1 },

  dHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: 20, paddingBottom: 10 },
  dBtnBack: { width: 40, height: 40, justifyContent: 'center' },
  dLocationPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1C110C', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, gap: 6, borderWidth: 1, borderColor: '#2A1D15' },
  dLocationTxt: { fontSize: 13, color: T.inkFaint, fontWeight: '500' },

  dTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 24, marginTop: 10, marginBottom: 24 },
  dTitle: { fontSize: 34, fontWeight: '500', color: T.ink, fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif', lineHeight: 40, letterSpacing: -0.5 },
  dSeeAll: { fontSize: 13, color: T.inkFaint, fontWeight: '600' },

  dCatScroll: { flexGrow: 0, marginBottom: 24 },
  dCatContent: { paddingHorizontal: 20, gap: 12 },
  dCatChip: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8, backgroundColor: 'transparent', borderWidth: 1, borderColor: '#33241C' },
  dCatChipActive: { backgroundColor: '#2C1D15', borderColor: '#4A3326' },
  dCatTxt: { fontSize: 14, color: T.inkFaint, fontWeight: '500' },
  dCatTxtActive: { color: T.ink },

  dDocList: { paddingHorizontal: 24, paddingBottom: 40, gap: 16 },
  dCard: { width: '100%', height: 320, backgroundColor: '#000', borderRadius: 20, overflow: 'hidden', position: 'relative' },
  dCardImg: { width: '100%', height: '100%', resizeMode: 'cover' },
  dCardGrad: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 120, backgroundColor: 'rgba(0,0,0,0.6)' },
  dCardContent: { position: 'absolute', bottom: 16, left: 16, right: 16 },
  dCardName: { fontSize: 16, fontWeight: '600', color: T.ink },
  
  dCardBadgeGreen: { position: 'absolute', top: 16, right: 16, backgroundColor: '#0A3324', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  dCardBadgeTxtGreen: { color: '#27AE60', fontSize: 12, fontWeight: '600' },
  
  dCardBadgeGrey: { position: 'absolute', top: 16, right: 16, backgroundColor: '#2A2A2A', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, opacity: 0.9 },
  dCardBadgeTxtGrey: { color: '#A1A1AA', fontSize: 12, fontWeight: '600' },

  emptyCard: { alignItems: 'center', paddingVertical: 40 },
  emptyTxt:  { fontSize: 14, color: T.inkFaint, marginTop: 10 },
});

const ss = StyleSheet.create({`;
content = content.replace(/const s = StyleSheet\.create\(\{[\s\S]*?\}\);\s*const ss = StyleSheet\.create\(\{/, newStylesStr);

fs.writeFileSync(file, content);
console.log('Successfully updated home.tsx!');
