# Deployment Guide - Zeyphra Health

## Prerequisites
- Node.js 18+ installed
- Firebase project configured
- Netlify account

## Environment Variables

Your `.env.local` file contains sensitive Firebase configuration. **DO NOT commit this file to Git.**

### For Netlify Deployment:

1. Go to your Netlify dashboard
2. Select your site
3. Go to **Site settings** > **Environment variables**
4. Add the following variables:

```
NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSyAstdGS3FDlzR_ODf4qCPL7sPo8rCkSSKI
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=zivante-c3601.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=zivante-c3601
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=zivante-c3601.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1065306857265
NEXT_PUBLIC_FIREBASE_APP_ID=1:1065306857265:web:8e4a8be62e66962c7d1a10
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=G-LZZLWN1PXX
NEXT_PUBLIC_VAPID_KEY=YOUR_VAPID_KEY_HERE
```

**Important:** These variables are prefixed with `NEXT_PUBLIC_` which means they will be exposed to the browser. This is normal for Firebase client-side configuration.

## Deployment Steps

### Important: Fix for 404 Errors on Routes

If you're getting 404 errors when visiting routes like `/patient/home` or `/doctor/dashboard`, follow these steps:

**Option A: Using Netlify Plugin (Recommended)**

1. Make sure `@netlify/plugin-nextjs` is installed:
```bash
npm install -D @netlify/plugin-nextjs
```

2. Your `netlify.toml` should look like this:
```toml
[build]
  command = "npm run build"
  publish = ".next"

[[plugins]]
  package = "@netlify/plugin-nextjs"
```

3. Redeploy your site

**Option B: Manual Configuration**

If the plugin doesn't work, update your `netlify.toml`:

```toml
[build]
  command = "npm run build"
  publish = ".next"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
  force = false
  
[[redirects]]
  from = "/_next/*"
  to = "/_next/:splat"
  status = 200
  
[[redirects]]
  from = "/api/*"
  to = "/api/:splat"
  status = 200
```

### Option 1: Deploy via Netlify CLI

1. Install Netlify CLI:
```bash
npm install -g netlify-cli
```

2. Login to Netlify:
```bash
netlify login
```

3. Initialize your site:
```bash
cd web-platform
netlify init
```

4. Deploy:
```bash
netlify deploy --prod
```

### Option 2: Deploy via Git (Recommended)

1. Push your code to GitHub/GitLab/Bitbucket

2. Go to [Netlify](https://app.netlify.com)

3. Click **"Add new site"** > **"Import an existing project"**

4. Connect your Git repository

5. Configure build settings:
   - **Base directory:** `web-platform`
   - **Build command:** `npm run build`
   - **Publish directory:** `.next`

6. Add environment variables (see above)

7. Click **"Deploy site"**

## Build Command

The build process will:
1. Install dependencies (`npm install`)
2. Build Next.js app (`npm run build`)
3. Generate static pages and optimize assets
4. Deploy to Netlify CDN

## Post-Deployment

### 1. Update Firebase Configuration

Add your Netlify domain to Firebase:
- Go to Firebase Console > Authentication > Settings
- Add your Netlify domain to **Authorized domains**
- Example: `your-site.netlify.app`

### 2. Update Firestore Security Rules

Ensure your Firestore rules allow access from your domain:
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Your existing rules
  }
}
```

### 3. Test Your Deployment

Visit your Netlify URL and test:
- [ ] User authentication (signup/login)
- [ ] Patient booking flow
- [ ] Doctor dashboard
- [ ] Instant booking via QR
- [ ] Prescription creation
- [ ] Rating system
- [ ] Settings page

## Troubleshooting

### Build Fails
- Check Node.js version (should be 18+)
- Verify all environment variables are set
- Check build logs in Netlify dashboard

### Firebase Connection Issues
- Verify Firebase API keys are correct
- Check Firebase authorized domains
- Ensure Firestore rules allow access

### 404 Errors
- Netlify should handle Next.js routing automatically
- Check `netlify.toml` configuration
- Verify `@netlify/plugin-nextjs` is installed

## Performance Optimization

Your app is already optimized with:
- ✅ Static page generation for doctor profiles
- ✅ Image optimization
- ✅ Code splitting
- ✅ SEO metadata
- ✅ Caching headers

## Security Notes

1. **Firebase API Keys:** These are safe to expose in client-side code. Firebase security is handled by Firestore rules, not by hiding API keys.

2. **Environment Variables:** All variables starting with `NEXT_PUBLIC_` are bundled into the client-side JavaScript.

3. **Firestore Rules:** Ensure your Firestore security rules properly restrict access based on user authentication.

## Monitoring

After deployment, monitor:
- Netlify Analytics (built-in)
- Firebase Console for database usage
- Firebase Authentication for user activity
- Error logs in Netlify dashboard

## Custom Domain (Optional)

To use a custom domain:
1. Go to Netlify dashboard > Domain settings
2. Add custom domain
3. Update DNS records as instructed
4. Add domain to Firebase authorized domains

## Continuous Deployment

Once connected to Git:
- Every push to main branch triggers automatic deployment
- Preview deployments for pull requests
- Rollback to previous deployments anytime

## Support

If you encounter issues:
1. Check Netlify build logs
2. Review Firebase Console for errors
3. Test locally with `npm run build` and `npm start`
4. Check browser console for client-side errors

---

**Ready to deploy?** Follow Option 2 (Git deployment) for the smoothest experience!
