# How API Keys Work in Your App

## 🏠 Local Development (Your Computer)

```
You run: npm run dev
         ↓
Next.js reads: .env.local
         ↓
Keys available: process.env.NEXT_PUBLIC_FIREBASE_API_KEY
         ↓
App connects to Firebase ✅
```

## ☁️ Production (Netlify)

```
You push to Git
         ↓
Netlify starts build
         ↓
Netlify reads: Environment Variables (from dashboard)
         ↓
Netlify runs: npm run build
         ↓
Keys are bundled into JavaScript files
         ↓
Site deployed ✅
         ↓
User visits site
         ↓
JavaScript runs with bundled keys
         ↓
App connects to Firebase ✅
```

## 🔐 Security Note

Your Firebase keys are **PUBLIC** (they're in the browser JavaScript). This is normal and safe because:

1. ✅ Firebase security is handled by **Firestore Rules**, not by hiding keys
2. ✅ Keys are restricted to your domain in Firebase Console
3. ✅ Authentication is required for sensitive operations
4. ✅ Firestore rules check user authentication before allowing access

### Example Firestore Rule:
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Only authenticated users can read/write
    match /bookings/{booking} {
      allow read, write: if request.auth != null;
    }
    
    // Only doctors can update their own data
    match /doctors/{doctorId} {
      allow read: if true;
      allow write: if request.auth.uid == doctorId;
    }
  }
}
```

## 📝 Checklist Before Deploying

### ✅ Local Setup (Already Done)
- [x] `.env.local` file exists
- [x] All Firebase keys are in `.env.local`
- [x] App works with `npm run dev`

### ⚠️ Netlify Setup (You Need to Do)
- [ ] Add all environment variables to Netlify Dashboard
- [ ] Deploy site (push to Git or use Netlify CLI)
- [ ] Test deployed site

### ✅ Firebase Setup (Should Already Be Done)
- [ ] Add Netlify domain to Firebase Authorized Domains
  - Go to Firebase Console → Authentication → Settings
  - Add: `your-site.netlify.app`
  - Add: `xop.com` (if using custom domain)

## 🚀 Quick Deploy Commands

### Option 1: Deploy via Git (Recommended)
```bash
# Make sure environment variables are added to Netlify Dashboard first!

git add .
git commit -m "Ready for production"
git push
```

### Option 2: Deploy via Netlify CLI
```bash
# Install CLI
npm install -g netlify-cli

# Login
netlify login

# Deploy
netlify deploy --prod
```

## 🧪 Test Production Build Locally

Before deploying, test if the build works:

```bash
# Build the app
npm run build

# If build succeeds, start production server
npm start

# Visit http://localhost:3000
# Test all features:
# - Login/Signup
# - Patient booking
# - Doctor dashboard
# - Instant booking
```

If everything works locally, it will work on Netlify (assuming you added the environment variables).

## ❌ Common Mistakes

### Mistake 1: Forgetting to Add Variables to Netlify
**Symptom:** Site deploys but Firebase doesn't connect
**Fix:** Add all `NEXT_PUBLIC_*` variables to Netlify Dashboard

### Mistake 2: Wrong Variable Names
**Symptom:** Build fails or Firebase doesn't connect
**Fix:** Make sure variable names match exactly (including `NEXT_PUBLIC_` prefix)

### Mistake 3: Not Adding Domain to Firebase
**Symptom:** Authentication fails on deployed site
**Fix:** Add your Netlify domain to Firebase Authorized Domains

## 🎯 Summary

1. **Local:** Keys come from `.env.local` ✅ (Already working)
2. **Netlify:** Keys come from Dashboard → Environment Variables ⚠️ (You need to add)
3. **Build:** Netlify runs `npm run build` automatically ✅ (No action needed)
4. **Deploy:** Push to Git or use CLI ✅ (Simple)

**You don't need to run `npm run build` manually for deployment - Netlify does it automatically!**

Just make sure to add the environment variables to Netlify Dashboard before deploying.
