# 🚀 QUICK FIX for 404 Errors

## The Problem
- `xop.com` ✅ Works
- `xop.com/patient/home` ❌ 404 Error
- `xop.com/anything` ❌ 404 Error

## The Solution (3 Steps)

### Step 1: Install Plugin
Open terminal in `web-platform` folder and run:
```bash
npm install --save-dev @netlify/plugin-nextjs
```

### Step 2: Commit Changes
```bash
git add .
git commit -m "Add Netlify Next.js plugin"
git push
```

### Step 3: Wait for Deploy
Netlify will automatically redeploy. Wait 2-3 minutes.

---

## ✅ Done!

Now test:
- `xop.com/patient/home` should work
- `xop.com/doctor/dashboard` should work
- All routes should work

---

## If Still Not Working

Replace your `netlify.toml` content with this:

```toml
[build]
  command = "npm run build"
  publish = ".next"

[build.environment]
  NODE_VERSION = "18"

[[redirects]]
  from = "/_next/*"
  to = "/_next/:splat"
  status = 200

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
  force = false
```

Then commit and push again.

---

## Why This Happens

Next.js uses client-side routing. When you visit `/patient/home`:
1. Netlify server looks for a file called `patient/home`
2. File doesn't exist → 404 error
3. Plugin tells Netlify to serve `index.html` for all routes
4. Next.js takes over and handles routing ✅

---

That's it! The plugin fixes everything automatically.
