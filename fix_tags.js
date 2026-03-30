const fs = require('fs');
const target = 'c:\\\\Users\\\\itss P\\\\Desktop\\\\Confidentials\\\\LifeNet\\\\ZIVANTE\\\\frontend\\\\app\\\\(user)\\\\medicines.tsx';
let content = fs.readFileSync(target, 'utf8');

// Replace top bounding tags
const oldTop1 = "<SafeAreaProvider>\\n      <SafeAreaView style={styles.container}>";
const oldTop2 = "<SafeAreaProvider>\\r\\n      <SafeAreaView style={styles.container}>";
const newTop = "<View style={[styles.container, { paddingTop: insets.top }]}>";

content = content.replace(oldTop1, newTop).replace(oldTop2, newTop);

// Replace bottom bounding tags
const oldBottom1 = "</SafeAreaView>\\n    </SafeAreaProvider>";
const oldBottom2 = "</SafeAreaView>\\r\\n    </SafeAreaProvider>";
const newBottom = "</View>";

content = content.replace(oldBottom1, newBottom).replace(oldBottom2, newBottom);

fs.writeFileSync(target, content, 'utf8');
console.log('Fixed tags');
