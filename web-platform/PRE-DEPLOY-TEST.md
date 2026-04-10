# Pre-Deployment Testing Guide

## Before You Deploy, Run These Commands

### 1. Type Check (Find TypeScript Errors)
```bash
npx tsc --noEmit
```
This checks for TypeScript errors without building.

### 2. Build Test (Full Production Build)
```bash
npm run build
```
This is what Netlify will run. If this fails, deployment will fail.

### 3. Start Production Server (Test Locally)
```bash
npm start
```
Visit http://localhost:3000 and test all features.

### 4. Lint Check (Code Quality)
```bash
npm run lint
```
Checks for code quality issues.

---

## ✅ All Tests Passed?

If all commands above succeed, you're ready to deploy!

```bash
git add .
git commit -m "Ready for production"
git push
```

---

## ❌ Build Failed?

### Common TypeScript Errors

**Error: Property 'X' does not exist on type**

**Fix:** Add type casting:
```typescript
// Before (causes error)
const items = data.map(doc => ({ id: doc.id, ...doc.data() }));
items.filter(item => item.status === 'active')

// After (fixed)
const items = data.map(doc => ({ id: doc.id, ...doc.data() })) as any[];
items.filter((item: any) => item.status === 'active')
```

**Error: Cannot find module**

**Fix:** Install missing dependency:
```bash
npm install missing-package-name
```

**Error: Module not found: Can't resolve**

**Fix:** Check import paths are correct:
```typescript
// Wrong
import Component from './Component'

// Correct
import Component from '@/components/Component'
```

---

## 🔧 Quick Fixes Applied

I've already fixed the TypeScript error in:
- ✅ `app/instabooking/[doctorId]/page.tsx`

The build should now succeed!

---

## 🚀 Deploy Now

```bash
npm run build
```

If this succeeds, you're good to deploy to Netlify!
