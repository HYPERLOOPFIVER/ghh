import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import { doc, setDoc, getDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../app/firebase';
import { registerForPushNotifications, clearPushToken } from '../services/notification';

// ─── Types ────────────────────────────────────────────────────────────────────

interface SignupData {
  name: string;
  email: string;
  password: string;
  phone: string;
  role: 'patient' | 'doctor' | 'hospital' | 'admin' | 'lab' | 'compounder';
  degree?: string;
  experience?: string;
  specialization?: string;
  about?: string;
  clinicAddress?: string;
  consultationFee?: number;
  documentUrl?: string;
  university?: string;
  // Lab-specific fields
  labName?: string;
  city?: string;
  labAddress?: string;
  labPhone?: string;
  services?: { name: string; price: number; category: string }[];
  // Compounder-specific fields
  linkedLabId?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  userRole: string | null;
  effectiveDoctorId: string | null;
  signup: (data: SignupData) => Promise<any>;
  login:  (email: string, password: string) => Promise<any>;
  logout: () => Promise<void>;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser]                   = useState<User | null>(null);
  const [loading, setLoading]             = useState(true);
  const [userRole, setUserRole]           = useState<string | null>(null);
  const [effectiveDoctorId, setEffective] = useState<string | null>(null);

  const fetchRoleInfo = async (uid: string) => {
    const MAX_ATTEMPTS = 3;
    const RETRY_DELAY  = 600;

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      try {
        const snap = await getDoc(doc(db, 'users', uid));
        if (snap.exists()) {
          const data = snap.data();
          const role = (data.role as string) || '';
          setUserRole(role);
          if (role === 'manager' || role === 'staff') {
            setEffective(data.linkedDoctorId || uid);
          } else {
            setEffective(uid);
          }
          return;
        }
        if (attempt < MAX_ATTEMPTS - 1) {
          await new Promise(r => setTimeout(r, RETRY_DELAY));
        }
      } catch {
        setEffective(uid);
        return;
      }
    }
    setEffective(uid);
  };

  const signup = async (data: SignupData) => {
    const { name, email, password, phone, role, degree, experience, specialization, about, clinicAddress, consultationFee, documentUrl, university } = data;
    const res = await createUserWithEmailAndPassword(auth, email, password);
    const uid = res.user.uid;

    // ✅ Removed expoPushToken: null — don't overwrite token fields on signup
    await setDoc(doc(db, 'users', uid), {
      name,
      email,
      phone,
      role,
      createdAt: new Date(),
    });

    if (role === 'doctor') {
      await setDoc(doc(db, 'doctors', uid), {
        name,
        email,
        phone,
        degree:          degree          || '',
        specialization:  specialization  || '',
        experience:      Number(experience) || 0,
        about:           about           || '',
        clinicAddress:   clinicAddress   || '',
        consultationFee: Number(consultationFee) || 0,
        documentUrl:     documentUrl     || '',
        university:      university      || '',
        rating:          0,
        totalPatients:   0,
        verified:        false,
        createdAt:       new Date(),
      });
    }

    if (role === 'hospital') {
      await setDoc(doc(db, 'hospitals', uid), { name, email, phone, createdAt: new Date() });
    }

    if (role === 'lab') {
      await setDoc(doc(db, 'labs', uid), {
        name: data.labName || name,
        ownerName: name,
        email,
        phone: data.labPhone || phone,
        city: (data.city || '').toLowerCase().trim(),
        address: data.labAddress || '',
        services: data.services || [],
        verified: false,
        createdAt: new Date(),
      });
    }

    if (role === 'compounder') {
      await setDoc(doc(db, 'compounders', uid), {
        name,
        email,
        phone,
        linkedLabId: data.linkedLabId || '',
        available: true,
        createdAt: new Date(),
      });
    }

    // ✅ Log errors instead of silently swallowing them
    registerForPushNotifications(uid).catch((e) => {
      console.log('⚠️ Push registration failed on signup:', e.message);
    });

    return res;
  };

  const login = async (email: string, password: string) => {
    const res = await signInWithEmailAndPassword(auth, email, password);

    // ✅ Log errors instead of silently swallowing them
    registerForPushNotifications(res.user.uid).catch((e) => {
      console.log('⚠️ Push registration failed on login:', e.message);
    });

    return res;
  };

  const logout = async () => {
    if (user?.uid) await clearPushToken(user.uid);
    await signOut(auth);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser?.uid) {
        registerForPushNotifications(firebaseUser.uid).catch((e) => {
          console.log('⚠️ Push registration failed on auth change:', e.message);
        });
        await fetchRoleInfo(firebaseUser.uid);
      } else {
        setUserRole(null);
        setEffective(null);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, userRole, effectiveDoctorId, signup, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);