# 🚀 Deployment Checklist

## Before You Deploy

### ✅ Step 1: Add Environment Variables to Netlify

1. Go to: https://app.netlify.com
2. Click your site
3. Go to: **Site settings** → **Environment variables**
4. Click: **"Add a variable"**
5. Add these 7 variables:

| Variable Name | Value |
|--------------|-------|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | `AIzaSyAstdGS3FDlzR_ODf4qCPL7sPo8rCkSSKI` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `zivante-c3601.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `zivante-c3601` |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | `zivante-c3601.firebasestorage.app` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | `1065306857265` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | `1:1065306857265:web:8e4a8be62e66962c7d1a10` |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | `G-LZZLWN1PXX` |

### ✅ Step 2: Install Netlify Plugin (Fix 404 Errors)

Open terminal in `web-platform` folder:

```bash
npm install --save-dev @netlify/plugin-nextjs
```

### ✅ Step 3: Deploy

```bash
git add .
git commit -m "Ready for production"
git push
```

### ✅ Step 4: Add Domain to Firebase

1. Go to: https://console.firebase.google.com
2. Select your project: **zivante-c3601**
3. Go to: **Authentication** → **Settings** → **Authorized domains**
4. Click: **"Add domain"**
5. Add your Netlify domain: `your-site.netlify.app`
6. If using custom domain, also add: `xop.com`

---

## After Deployment

### Test These URLs:

- [ ] `https://xop.com/` (Homepage)
- [ ] `https://xop.com/patient/home` (Patient Dashboard)
- [ ] `https://xop.com/doctor/dashboard` (Doctor Dashboard)
- [ ] `https://xop.com/terms` (Terms Page)
- [ ] `https://xop.com/doctor/settings` (Doctor Settings)

### Test These Features:

- [ ] Sign up new account
- [ ] Login existing account
- [ ] Book appointment (patient)
- [ ] View appointments (doctor)
- [ ] Create prescription (doctor)
- [ ] Rate doctor (patient)
- [ ] Instant booking via QR
- [ ] Cancel appointment (within 10 min)

---

## 🎯 Quick Answer to Your Question

### "Should I just npm run build?"

**For Local Testing:** Yes
```bash
npm run build
npm start
```

**For Netlify Deployment:** No
- Netlify runs `npm run build` automatically
- You just need to push to Git
- Make sure environment variables are added to Netlify Dashboard first

### "How will API keys connect?"

**Automatically!** Here's how:

1. You add keys to Netlify Dashboard (one-time setup)
2. You push code to Git
3. Netlify builds your app with those keys
4. Keys are bundled into the JavaScript
5. Your app connects to Firebase automatically ✅

**You don't need to do anything special - it just works!**

---

## 🆘 If Something Goes Wrong

### Build Fails
- Check Netlify build logs
- Make sure all environment variables are added
- Try building locally: `npm run build`

### Firebase Not Connecting
- Verify all 7 environment variables are in Netlify
- Check variable names match exactly (including `NEXT_PUBLIC_` prefix)
- Add Netlify domain to Firebase Authorized Domains

### 404 Errors on Routes
- Make sure `@netlify/plugin-nextjs` is installed
- Check `netlify.toml` has the plugin configured
- See `NETLIFY-404-FIX.md` for detailed fix

---

## 📞 Need Help?

1. Check build logs in Netlify Dashboard
2. Read `HOW-API-KEYS-WORK.md` for detailed explanation
3. Read `NETLIFY-404-FIX.md` for routing issues
4. Test locally first: `npm run build && npm start`

---

**Ready to deploy? Just follow Steps 1-4 above!** 🚀
