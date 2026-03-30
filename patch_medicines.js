const fs = require('fs');

const target = 'c:\\\\Users\\\\itss P\\\\Desktop\\\\Confidentials\\\\LifeNet\\\\ZIVANTE\\\\frontend\\\\app\\\\(user)\\\\medicines.tsx';
let content = fs.readFileSync(target, 'utf8');

const tTokens = `
const T = {
  bg: '#0D0604',
  surface: 'rgba(255,255,255,0.05)',
  surfaceAlt: 'rgba(255,255,255,0.02)',
  accent: '#D95315',
  accentFaint: 'rgba(217,83,21,0.15)',
  accentMid: '#F07D43',
  ink: '#FFFFFF',
  inkMid: '#A1A1AA',
  inkFaint: '#8A7A70',
  border: 'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.15)',
  gold: '#FCD34D',
  goldFaint: 'rgba(252, 211, 77, 0.15)',
  green: '#0E8A5E',
  greenFaint: 'rgba(14, 138, 94, 0.15)',
  error: '#F87171',
  errorFaint: 'rgba(248, 113, 113, 0.15)',
  purple: '#A78BFA',
  purpleFaint: 'rgba(167, 139, 250, 0.15)',
};

// Delivery charges`;

content = content.replace('// Delivery charges', tTokens);

// Delete bottom nav
const bottomNavRegex = /\{\/\* Bottom Navigation \*\/\}[\s\S]*?<\/View>\s*<\/SafeAreaView>/;
content = content.replace(bottomNavRegex, '</SafeAreaView>');

// Update paddingBottom for main ScrollView
content = content.replace(
  /<ScrollView\s*showsVerticalScrollIndicator=\{false\}\s*refreshControl=/g,
  '<ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 140 }} refreshControl='
);

// Fallback if formatting was slightly different
if (!content.includes('paddingBottom: 140')) {
  content = content.replace(
    /showsVerticalScrollIndicator=\{false\}/,
    'showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 140 }}'
  );
}

// Update status bar
content = content.replace(
  /<StatusBar barStyle="dark-content" backgroundColor="#fff" \/>/,
  '<StatusBar barStyle="light-content" backgroundColor={T.bg} />'
);

const styleMap = {
  "'#F9FAFB'": 'T.bg',
  "'#F3F4F6'": 'T.surfaceAlt',
  "'rgba(255,255,255,0.05)'": 'T.surface',
  
  "'#1F2937'": 'T.ink',
  "'#6B7280'": 'T.inkMid',
  "'#9CA3AF'": 'T.inkFaint',
  "'#64748B'": 'T.inkMid',
  "'#777'": 'T.inkMid',
  "'#333'": 'T.ink',
  "'#000'": 'T.ink',

  "'#6366F1'": 'T.accent',
  
  "'#E5E7EB'": 'T.borderStrong',
  "'rgba(255,255,255,0.1)'": 'T.borderStrong',
  
  "'#EF4444'": 'T.error',
  "'#DC2626'": 'T.error',
  "'#FEE2E2'": 'T.errorFaint',
  
  "'#10B981'": 'T.green',
  "'#059669'": 'T.green',
  
  "'#F59E0B'": 'T.gold',
  "'#FEF3C7'": 'T.goldFaint',
  
  "'#EEF2FF'": 'T.accentFaint'
};

const stylesStartIndex = content.indexOf('const styles = StyleSheet.create({');
if (stylesStartIndex !== -1) {
  let stylesCore = content.substring(stylesStartIndex);
  let beforeStyles = content.substring(0, stylesStartIndex);
  
  for (const [key, value] of Object.entries(styleMap)) {
    const escapedKey = key.replace(/([.*+?^=!:${}()|\[\]\/\\])/g, "\\$1");
    const re = new RegExp(escapedKey, 'g');
    stylesCore = stylesCore.replace(re, value);
    beforeStyles = beforeStyles.replace(re, value);
  }
  
  beforeStyles = beforeStyles.replace(/color="#6366F1"/g, 'color={T.accent}');
  beforeStyles = beforeStyles.replace(/color="#333"/g, 'color={T.ink}');
  beforeStyles = beforeStyles.replace(/color="#777"/g, 'color={T.inkMid}');
  beforeStyles = beforeStyles.replace(/color="#9CA3AF"/g, 'color={T.inkFaint}');
  beforeStyles = beforeStyles.replace(/color="#6B7280"/g, 'color={T.inkMid}');
  beforeStyles = beforeStyles.replace(/color="#059669"/g, 'color={T.green}');
  beforeStyles = beforeStyles.replace(/color="#EF4444"/g, 'color={T.error}');
  beforeStyles = beforeStyles.replace(/color="#000"/g, 'color={T.ink}');

  content = beforeStyles + stylesCore;
}

content = content.replace(/color: '#FFFFFF'/g, 'color: T.ink');
content = content.replace(/backgroundColor: '#FFFFFF'/g, 'backgroundColor: T.surfaceAlt');

fs.writeFileSync(target, content, 'utf8');
console.log('Medicines File Repatched successfully');
