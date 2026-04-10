# Quick Setup Guide

## Step 1: Install Dependencies

```bash
cd web-platform
npm install
```

## Step 2: Firebase Configuration

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project or use existing one
3. Enable these services:
   - Authentication (Email/Password)
   - Firestore Database
   - Cloud Storage
   - Cloud Messaging

## Step 3: Get Firebase Credentials

1. Go to Project Settings > General
2. Scroll to "Your apps" section
3. Click on Web app (</>) icon
4. Copy the config values to `.env.local`

## Step 4: Get VAPID Key for Notifications

1. Go to Project Settings > Cloud Messaging
2. Scroll to "Web Push certificates"
3. Click "Generate key pair"
4. Copy the key to `.env.local` as `NEXT_PUBLIC_VAPID_KEY`

## Step 5: Create Firestore Collections

Run this in Firestore Console or create manually:

### Collection: `users`
- Auto ID
- Fields: name, email, role, specialty (optional), experience (optional)

### Collection: `appointments`
- Auto ID
- Fields: patientId, doctorId, date, time, status, patientName, doctorName

## Step 6: Set Firestore Rules

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read: if request.auth != null;
      allow write: if request.auth.uid == userId;
    }
    
    match /appointments/{appointmentId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null;
      allow update: if request.auth != null && 
        (resource.data.patientId == request.auth.uid || 
         resource.data.doctorId == request.auth.uid);
    }
  }
}
```

## Step 7: Run the App

```bash
npm run dev
```

Open http://localhost:3000

## Step 8: Test

1. Register as a patient
2. Register as a doctor (in another browser/incognito)
3. Search for doctors as patient
4. Book appointment
5. Check notifications

## Troubleshooting

### Notifications not working?
- Check VAPID key is correct
- Ensure HTTPS (localhost works too)
- Check browser permissions

### Firebase errors?
- Verify all env variables are set
- Check Firebase project is active
- Ensure billing is enabled (for Cloud Messaging)

### Build errors?
- Delete `.next` folder
- Run `npm install` again
- Check Node.js version (18+)
