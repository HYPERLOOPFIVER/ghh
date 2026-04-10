'use client';

import { useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { useAuthStore } from '@/lib/store';
import { useRouter, usePathname } from 'next/navigation';

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setUser, setUserRole, setLoading } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setUser(user);
        
        // Fetch user role from Firestore
        try {
          // Check in users collection first
          let userDoc = await getDoc(doc(db, 'users', user.uid));
          
          if (userDoc.exists()) {
            const role = userDoc.data()?.role || 'patient';
            setUserRole(role);
            
            // Redirect based on role if on auth pages
            if (pathname?.includes('/auth/')) {
              if (role === 'doctor') {
                router.push('/doctor/dashboard');
              } else {
                router.push('/patient/home');
              }
            }
          } else {
            // Check in doctors collection
            userDoc = await getDoc(doc(db, 'doctors', user.uid));
            
            if (userDoc.exists()) {
              setUserRole('doctor');
              
              if (pathname?.includes('/auth/')) {
                router.push('/doctor/dashboard');
              }
            } else {
              // Default to patient
              setUserRole('patient');
              
              if (pathname?.includes('/auth/')) {
                router.push('/patient/home');
              }
            }
          }
        } catch (error) {
          console.error('Error fetching user role:', error);
          setUserRole('patient');
        }
      } else {
        setUser(null);
        setUserRole(null);
      }
      
      setLoading(false);
    });

    return () => unsubscribe();
  }, [setUser, setUserRole, setLoading, router, pathname]);

  return <>{children}</>;
}
