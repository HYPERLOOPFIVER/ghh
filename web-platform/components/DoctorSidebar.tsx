'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useAuthStore } from '@/lib/store';
import { 
  LayoutDashboard, Users, Calendar, DollarSign, 
  User, LogOut, Phone, Pill, QrCode
} from 'lucide-react';

const menuItems = [
  { icon: LayoutDashboard, label: 'Dashboard', href: '/doctor/dashboard' },
  { icon: Calendar, label: 'Appointments', href: '/doctor/appointments' },
  { icon: Phone, label: 'Callbacks', href: '/doctor/callbacks' },
  { icon: Users, label: 'Patients', href: '/doctor/patients' },
  { icon: Pill, label: 'Medicines', href: '/doctor/medicines' },
  { icon: QrCode, label: 'QR Booking', href: '/doctor/qr-booking' },
  { icon: DollarSign, label: 'Earnings', href: '/doctor/earnings' },
  { icon: User, label: 'Profile', href: '/doctor/profile' },
];

export default function DoctorSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { signOut: storeSignOut } = useAuthStore();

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
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block fixed top-0 left-0 h-full w-64 bg-[#131315] border-r border-white/10 z-40">
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="p-6 border-b border-white/10">
            <h1 className="text-2xl font-bold text-primary">Zeyphra</h1>
            <p className="text-sm text-gray-400 mt-1">Doctor Portal</p>
          </div>

          {/* Menu Items */}
          <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                    isActive
                      ? 'bg-primary/20 text-primary'
                      : 'text-gray-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon size={20} />
                  <span className="font-medium">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Logout */}
          <div className="p-4 border-t border-white/10">
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-red-400 hover:bg-red-500/10 transition-all w-full"
            >
              <LogOut size={20} />
              <span className="font-medium">Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-[#131315] border-t border-white/10 z-50 safe-area-bottom">
        <div className="grid grid-cols-5 gap-1 px-2 py-3">
          {menuItems.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-1 px-2 py-2 rounded-xl transition-all ${
                  isActive
                    ? 'text-primary'
                    : 'text-gray-400'
                }`}
              >
                <Icon size={18} />
                <span className="text-[10px] font-medium truncate w-full text-center">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
