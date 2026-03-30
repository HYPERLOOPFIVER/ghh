const fs = require('fs');
const target = 'c:\\\\Users\\\\itss P\\\\Desktop\\\\Confidentials\\\\LifeNet\\\\ZIVANTE\\\\frontend\\\\app\\\\(user)\\\\medicines.tsx';
let content = fs.readFileSync(target, 'utf8');

// Replace the literal \n strings with real newlines.
const brokenImport = "import { useSafeAreaInsets } from 'react-native-safe-area-context';\\nimport { BlurView } from 'expo-blur';";
const fixedImport = "import { useSafeAreaInsets } from 'react-native-safe-area-context';\\nimport { BlurView } from 'expo-blur';";

if (content.includes(brokenImport)) {
  content = content.replace(brokenImport, fixedImport);
}

const brokenRender = "{renderOrdersModal()}\\n        {renderSearchModal()}";
const fixedRender = "{renderOrdersModal()}\\n        {renderSearchModal()}";

if (content.includes(brokenRender)) {
  content = content.replace(brokenRender, fixedRender);
}

fs.writeFileSync(target, content, 'utf8');
console.log('Fixed syntax escapes');
