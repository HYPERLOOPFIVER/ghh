'use client';

import { signOut } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useRouter, usePathname } from 'next/navigation';
import { LogOut, User, Settings } from 'lucide-react';
import { useAuthStore } from '@/lib/store';
import Link from 'next/link';

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, userRole, signOut: storeSignOut } = useAuthStore();
  
  const isDoctor = userRole === 'doctor' || pathname?.startsWith('/doctor');

  const handleLogout = async () => {
    try {
      await signOut(auth);
      storeSignOut(); // Clear local storage
      router.push('/');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <nav className="glass border-b border-white/10 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <h1 className="text-2xl font-bold text-primary">Zeyphra Health</h1>
          
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-2 bg-white/5 rounded-lg">
              <User size={18} />
              <span className="text-sm hidden sm:inline">{user?.email}</span>
            </div>
            
            {isDoctor && (
              <Link href="/doctor/settings">
                <button
                  className="flex items-center gap-2 px-4 py-2 hover:bg-primary/20 rounded-lg transition text-primary"
                  title="Settings"
                >
                  <Settings size={20} />
                  <span className="hidden sm:inline text-sm">Settings</span>
                </button>
              </Link>
            )}
            
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 hover:bg-red-500/20 rounded-lg transition text-red-400"
              title="Sign Out"
            >
              <LogOut size={20} />
              <span className="hidden sm:inline text-sm">Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
