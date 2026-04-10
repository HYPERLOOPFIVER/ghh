# How to Host and Access on Your Phone

## Option 1: Local Network Access (Fastest - No Internet Required)

### Step 1: Start Development Server
```bash
cd web-platform
npm run dev -- --host
```

Or if using yarn:
```bash
yarn dev --host
```

### Step 2: Find Your Computer's IP Address

**On Windows:**
1. Open Command Prompt
2. Type: `ipconfig`
3. Look for "IPv4 Address" under your active network adapter
4. Example: `192.168.1.100`

**On Mac/Linux:**
1. Open Terminal
2. Type: `ifconfig` or `ip addr`
3. Look for your local IP address
4. Example: `192.168.1.100`

### Step 3: Access from Phone
1. Make sure your phone is on the SAME WiFi network as your computer
2. Open browser on your phone
3. Go to: `http://YOUR_IP_ADDRESS:3000`
4. Example: `http://192.168.1.100:3000`

---

## Option 2: Ngrok (Access from Anywhere)

### Step 1: Install Ngrok
Download from: https://ngrok.com/download

Or using npm:
```bash
npm install -g ngrok
```

### Step 2: Start Your Dev Server
```bash
cd web-platform
npm run dev
```

### Step 3: Start Ngrok (in a new terminal)
```bash
ngrok http 3000
```

### Step 4: Access from Phone
1. Ngrok will show you a URL like: `https://abc123.ngrok.io`
2. Open this URL on your phone
3. Works from anywhere with internet!

---

## Option 3: Deploy to Vercel (Production - Permanent URL)

### Step 1: Install Vercel CLI
```bash
npm install -g vercel
```

### Step 2: Login to Vercel
```bash
vercel login
```

### Step 3: Deploy
```bash
cd web-platform
vercel
```

Follow the prompts:
- Set up and deploy? **Y**
- Which scope? Select your account
- Link to existing project? **N**
- Project name? **zeyphra-health** (or any name)
- Directory? **./web-platform** or just press Enter
- Override settings? **N**

### Step 4: Access Your Site
Vercel will give you a URL like: `https://zeyphra-health.vercel.app`

Access this URL from anywhere!

---

## Quick Start (Recommended for Testing)

### For Same WiFi Network:
```bash
# In web-platform directory
npm run dev -- --host

# Then on your phone, go to:
# http://YOUR_COMPUTER_IP:3000
```

### For Internet Access:
```bash
# Terminal 1: Start dev server
npm run dev

# Terminal 2: Start ngrok
ngrok http 3000

# Use the ngrok URL on your phone
```

---

## Troubleshooting

### Can't Access from Phone?
1. Check if both devices are on same WiFi
2. Check Windows Firewall - allow port 3000
3. Try disabling antivirus temporarily
4. Make sure dev server is running with `--host` flag

### Ngrok Not Working?
1. Make sure dev server is running first
2. Check if port 3000 is correct
3. Try restarting ngrok

### Vercel Deploy Failed?
1. Make sure you're in the correct directory
2. Check if package.json exists
3. Try `vercel --prod` for production deployment

---

## Firebase Configuration

Make sure your `.env.local` file has all Firebase credentials:
```
NEXT_PUBLIC_FIREBASE_API_KEY=your_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_domain
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_bucket
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
```

---

## Testing Checklist

Once hosted, test these features:
- ✅ Login/Signup
- ✅ Search doctors
- ✅ Book appointment
- ✅ View appointments with live queue
- ✅ View prescriptions
- ✅ Update profile
- ✅ Instant booking via QR
- ✅ Doctor dashboard
- ✅ Write prescriptions
- ✅ Manage callbacks

---

## Production Deployment

For permanent hosting:
1. Use Vercel (recommended) - Free tier available
2. Or use Netlify
3. Or use Firebase Hosting

All support Next.js and are easy to set up!
