# Zeyphra Health - Lab Tests Feature PRD

## Original Problem Statement
Add Lab Tests feature to existing healthcare app. Create Lab and Compounder roles on signup. Users browse labs, filter by test type, book home lab tests with schedule, pay cash to compounder. Tests appear on lab dashboard for compounder assignment. Compounders have their own dashboard. Customers see real-time status tracking flowchart.

## Architecture
- **Platform**: React Native (Expo SDK 53) with file-based routing (expo-router v6)
- **Backend**: Firebase/Firestore (serverless)
- **Auth**: Firebase Auth with role-based routing
- **Collections**: users, doctors, hospitals, labs, compounders, tests, bookings
- **Design**: Dark theme (#0D0604), premium minimalist UI with glass morphism

## User Personas
1. **Patient** - Books appointments, orders lab tests, tracks status
2. **Doctor** - Manages patients, clinic, prescriptions
3. **Hospital** - Facility management, beds, bookings
4. **Lab** (NEW) - Manages test orders, assigns compounders, marks reports ready
5. **Compounder** (NEW) - Field agent, collects samples at patient's home

## What's Been Implemented (Jan 2026)

### Session 1: Core Feature Implementation
- Added lab + compounder roles to auth, signup, login, routing
- Created 7 new screens for lab, compounder, and user lab tests

### Session 2: Premium UI Upgrade
- Rewrote ALL new screens with premium minimalist design matching existing app
- Consistent design tokens (T.bg, T.surface, T.accent, etc.)
- Matching typography: 800-900 weights, uppercase labels, -0.3 letter spacing
- Card design: 18-20px border radius, 1px borders, surface backgrounds
- Stats with icons, status badges, color-coded actions
- Progress bars on test cards, dot indicators on tab bars
- Proper visual hierarchy: section headers → content → actions
- Fixed role selection to allow re-opening modals on tap

### Files Modified
- `context/AuthContext.tsx` - 'lab' + 'compounder' roles, Firestore doc creation
- `app/(auth)/signup.tsx` - 5 role cards, Lab onboarding modal (services/pricing), Compounder modal
- `app/(auth)/login.tsx` - Auto-routing for lab/compounder
- `app/_layout.tsx` + `app/index.tsx` - Route entries
- `app/(user)/_layout.tsx` - Added lab-tests, medicines_new, products/[id]
- `app/(user)/home.tsx` - Lab Tests hero card

### Files Created
- `app/(lab)/_layout.tsx` - Tab bar (green accent, blur pill)
- `app/(lab)/dashboard.tsx` - Order management, stats, assign compounder modal, detail modal
- `app/(lab)/profile.tsx` - Edit lab info, services/pricing, Lab ID copy
- `app/(compounder)/_layout.tsx` - Tab bar (purple accent)
- `app/(compounder)/dashboard.tsx` - Active/done tabs, status update buttons
- `app/(compounder)/profile.tsx` - Linked lab, personal info
- `app/(user)/lab-tests.tsx` - Full booking flow with filters, scheduling, status tracker
- `firestore.indexes.json` - Composite indexes for tests collection queries

### Firestore Collections
- `labs`: {name, ownerName, email, phone, city, address, services[], verified, createdAt}
- `compounders`: {name, email, phone, linkedLabId, available, createdAt}
- `tests`: {userId, labId, testName, category, price, patientName, patientPhone, patientAddress, scheduledDate, scheduledTime, status, compounderId, compounderName, compounderPhone, paymentMethod, paymentStatus, notes, createdAt}

### Test Status Flow
Booked → Confirmed by Lab → Compounder Assigned → Compounder On The Way → Sample Collected → Report Ready

## Prioritized Backlog
### P1
- Push notifications for test status changes
- Report upload/download by lab
- City-based lab filtering for users

### P2
- Compounder live location tracking
- Rating system for labs & compounders
- Multiple tests in single booking
- Test packages/bundles with discounts

### P3
- Lab analytics dashboard
- Digital health records linking
- Insurance integration
