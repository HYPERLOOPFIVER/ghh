const fs = require('fs');
const path = require('path');

function walk(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(function(file) {
        file = path.join(dir, file);
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory() && !file.includes('node_modules')) { 
            results = results.concat(walk(file));
        } else if (file.endsWith('.tsx') && !file.includes('login.tsx') && !file.includes('signup.tsx')) { 
            results.push(file);
        }
    });
    return results;
}

const files = walk(path.join(__dirname, 'app'));

const regexes = [
    { match: /backgroundColor:\s*['"]#(fff|ffffff|FFF|FFFFFF)['"]/g, replace: "backgroundColor: 'rgba(255,255,255,0.05)'" },
    { match: /backgroundColor:\s*['"]#(f7f6f3|f8fafc|f1f5f9|F7F6F3|F8FAFC|F1F5F9)['"]/g, replace: "backgroundColor: 'rgba(255,255,255,0.05)'" },
    { match: /backgroundColor:\s*['"]white['"]/g, replace: "backgroundColor: 'rgba(255,255,255,0.05)'" },
    { match: /borderColor:\s*['"]#(e2e8f0|e5e7eb|d1d5db|E2E8F0|E5E7EB|D1D5DB)['"]/g, replace: "borderColor: 'rgba(255,255,255,0.1)'" },
    // Also update any #1A1A2E (which was a dark text color) to white for dark mode
    { match: /color:\s*['"]#(1a1a2e|1A1A2E|0f172a|0F172A)['"]/g, replace: "color: '#FFFFFF'" }
];

files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    let original = content;
    
    regexes.forEach(r => {
        content = content.replace(r.match, r.replace);
    });

    if (content !== original) {
        fs.writeFileSync(file, content);
        console.log('Updated ' + path.basename(file));
    }
});
