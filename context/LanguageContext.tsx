import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../app/firebase';
import { en } from '../locales/en';
import { hi } from '../locales/hi';

type LanguageType = 'en' | 'hi';
type DictionaryType = typeof en;

interface LanguageContextType {
  language: LanguageType;
  t: (key: keyof DictionaryType) => string;
  setLanguage: (lang: LanguageType) => void;
}

const LanguageContext = createContext<LanguageContextType>({
  language: 'en',
  t: (key) => en[key] || key,
  setLanguage: () => {},
});

export const LanguageProvider = ({ children }: { children: React.ReactNode }) => {
  const { user } = useAuth();
  const [language, setLanguage] = useState<LanguageType>('en');

  // Listen to language changes from Firestore (real-time so settings toggle reflects instantly)
  useEffect(() => {
    if (!user?.uid) return;
    const unsub = onSnapshot(doc(db, 'users', user.uid), (doc) => {
      if (doc.exists() && doc.data().language) {
        setLanguage(doc.data().language as LanguageType);
      }
    });
    return () => unsub();
  }, [user?.uid]);

  const t = (key: keyof DictionaryType) => {
    const dict = language === 'hi' ? hi : en;
    return dict[key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, t, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
