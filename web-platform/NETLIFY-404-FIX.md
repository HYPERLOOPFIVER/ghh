# Fix 404 Errors on Netlify

## Problem
- `xop.com` works ✅
- `xop.com/patient/home` shows 404 ❌
- `xop.com/doctor/dashboard` shows 404 ❌

## Solution

### Step 1: Install Netlify Next.js Plugin

In your `web-platform` folder, run:

```bash
npm install -D @netlify/plugin-nextjs
```

### Step 2: Update package.json

Add the plugin to devDependencies (should be added automatically):

```json
{
  "devDependencies": {
    "@netlify/plugin-nextjs": "^5.0.0",
    // ... other dependencies
  }
}
```

### Step 3: Verify netlify.toml

Your `netlify.toml` should look like this:

```toml
[build]
  command = "npm run build"
  publish = ".next"

[[plugins]]
  package = "@netlify/plugin-nextjs"

[build.environment]
  NODE_VERSION = "18"
```

### Step 4: Redeploy

**Option A: Via Git (Recommended)**
```bash
git add .
git commit -m "Fix routing with Netlify plugin"
git push
```

**Option B: Via Netlify CLI**
```bash
netlify deploy --prod
```

**Option C: Via Netlify Dashboard**
1. Go to Netlify Dashboard
2. Click "Trigger deploy" > "Deploy site"

---

## Alternative Solution (If Plugin Doesn't Work)

If the plugin approach doesn't work, use manual redirects:

### Replace netlify.toml with:

```toml
[build]
  command = "npm run build"
  publish = ".next"

[build.environment]
  NODE_VERSION = "18"

# Handle Next.js static files
[[redirects]]
  from = "/_next/static/*"
  to = "/_next/static/:splat"
  status = 200

[[redirects]]
  from = "/_next/image*"
  to = "/_next/image*"
  status = 200

# Catch-all redirect for Next.js routing
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
  force = false
```

---

## Verify It Works

After deployment, test these URLs:
- ✅ `https://xop.com/`
- ✅ `https://xop.com/patient/home`
- ✅ `https://xop.com/doctor/dashboard`
- ✅ `https://xop.com/terms`
- ✅ `https://xop.com/doctor/settings`

---

## Still Not Working?

### Check Build Logs

1. Go to Netlify Dashboard
2. Click on your site
3. Go to "Deploys"
4. Click on the latest deploy
5. Check the build logs for errors

### Common Issues:

**Issue 1: Plugin not installed**
```
Error: Cannot find module '@netlify/plugin-nextjs'
```
**Fix:** Run `npm install -D @netlify/plugin-nextjs` and redeploy

**Issue 2: Wrong publish directory**
```
Error: Publish directory not found
```
**Fix:** Make sure `publish = ".next"` in netlify.toml

**Issue 3: Build fails**
```
Error: Build failed
```
**Fix:** Check if `npm run build` works locally first

---

## Quick Test Locally

Before deploying, test the build locally:

```bash
# Build the app
npm run build

# Start production server
npm start

# Test routes
# Visit http://localhost:3000/patient/home
# Visit http://localhost:3000/doctor/dashboard
```

If it works locally but not on Netlify, it's definitely a routing configuration issue.

---

## Need More Help?

1. Check Netlify build logs
2. Verify all environment variables are set
3. Make sure Node version is 18+
4. Try clearing Netlify cache: Deploy settings > Clear cache and retry deploy
