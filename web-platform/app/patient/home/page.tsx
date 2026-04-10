'use client';

import { useEffect, useState } from 'react';
import { collection, query, where, getDocs, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuthStore } from '@/lib/store';
import Navbar from '@/components/Navbar';
import PatientBottomNav from '@/components/PatientBottomNav';
import BookingModal from '@/components/BookingModal';
import DoctorProfileModal from '@/components/DoctorProfileModal';
import SearchModal from '@/components/SearchModal';
import { 
  Calendar, Clock, Search, Stethoscope, Pill, FileText, 
  AlertCircle, Zap, Users, MapPin, Phone, Video, Activity
} from 'lucide-react';
import Link from 'next/link';

export default function PatientHome() {
  const { user } = useAuthStore();
  const [todayBookings, setTodayBookings] = useState<any[]>([]);
  const [upcomingBookings, setUpcomingBookings] = useState<any[]>([]);
  const [instantBookings, setInstantBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modal states
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState<any>(null);

  useEffect(() => {
    if (user?.uid) {
      fetchBookings();
    }
  }, [user?.uid]);

  const fetchBookings = async () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayStr = today.toISOString().split('T')[0];
      
      // Real-time listener for today's bookings
      const todayQuery = query(
        collection(db, 'bookings'),
        where('userId', '==', user?.uid),
        where('appointmentDateStr', '==', todayStr)
      );

      const unsubscribe = onSnapshot(todayQuery, (snapshot) => {
        const bookings = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any[];
        // Sort by queue number
        bookings.sort((a, b) => (a.queueNumber || 0) - (b.queueNumber || 0));
        setTodayBookings(bookings);
        
        // Separate instant bookings
        const instant = bookings.filter(b => b.isInstantBooking && (b.status === 'confirmed' || b.status === 'pending'));
        setInstantBookings(instant);
      });

      // Fetch upcoming bookings (not today)
      const upcomingQuery = query(
        collection(db, 'bookings'),
        where('userId', '==', user?.uid),
        where('status', 'in', ['confirmed', 'pending'])
      );
      const upcomingSnap = await getDocs(upcomingQuery);
      const allBookings = upcomingSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any[];
      
      // Filter out today's bookings and sort by date
      const upcoming = allBookings
        .filter(b => b.appointmentDateStr && b.appointmentDateStr !== todayStr)
        .sort((a, b) => {
          const dateA = a.appointmentDate?.toDate?.() || new Date(a.appointmentDateStr);
          const dateB = b.appointmentDate?.toDate?.() || new Date(b.appointmentDateStr);
          return dateA - dateB;
        });
      
      setUpcomingBookings(upcoming);
      setLoading(false);
      return unsubscribe;
    } catch (error) {
      console.error('Error fetching bookings:', error);
      setLoading(false);
    }
  };

  const getQueuePosition = (booking: any) => {
    if (!booking) return 0;
    const sameDoctor = todayBookings.filter(
      b => b.doctorId === booking.doctorId && 
      (b.status === 'confirmed' || b.status === 'pending') &&
      b.queueNumber <= booking.queueNumber
    );
    return sameDoctor.length;
  };

  const handleDoctorSelect = (doctor: any) => {
    setSelectedDoctor(doctor);
    setIsProfileModalOpen(true);
  };

  const handleBookAppointment = (doctor: any) => {
    setSelectedDoctor(doctor);
    setIsBookingModalOpen(true);
  };

  const handleBookingSuccess = () => {
    fetchBookings();
  };

  return (
    <>
      <div className="min-h-screen pb-20 lg:pb-0 bg-gradient-to-br from-[#0a0e0a] via-[#0F110B] to-[#1a1410]">
        <Navbar />
        
        {/* Hero Section */}
        <div className="relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent"></div>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative">
            <div className="mb-8">
              <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
                Welcome back!
              </h1>
              <p className="text-gray-400 text-lg">Your health journey starts here</p>
            </div>

            {/* Instant Booking Alert */}
            {instantBookings.length > 0 && (
              <div className="mb-8 animate-fade-in">
                {instantBookings.map((booking) => (
                  <div key={booking.id} className="relative overflow-hidden rounded-3xl border-2 border-primary/50 bg-gradient-to-br from-primary/20 via-primary/10 to-transparent backdrop-blur-xl p-6 shadow-2xl">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
                    <div className="relative flex items-start gap-4">
                      <div className="w-14 h-14 bg-primary/30 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg">
                        <Zap className="text-primary" size={28} />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="text-2xl font-bold text-primary">Instant Booking Active</h3>
                          <span className="px-3 py-1 bg-primary/30 text-primary rounded-full text-xs font-bold uppercase tracking-wider animate-pulse">
                            LIVE
                          </span>
                        </div>
                        <p className="text-white text-lg mb-4">
                          Dr. {booking.doctorName} · {booking.doctorSpecialty}
                        </p>
                        <div className="flex flex-wrap items-center gap-6 mb-6">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-primary/20 rounded-full flex items-center justify-center">
                              <Users className="text-primary" size={20} />
                            </div>
                            <div>
                              <p className="text-xs text-gray-400">Your Position</p>
                              <p className="text-2xl font-bold text-primary">#{getQueuePosition(booking)}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center">
                              <Clock className="text-gray-300" size={20} />
                            </div>
                            <div>
                              <p className="text-xs text-gray-400">Queue Number</p>
                              <p className="text-lg font-semibold text-white">#{booking.queueNumber}</p>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-3">
                          <Link href="/patient/appointments" className="flex-1">
                            <button className="w-full bg-primary text-black px-6 py-3 rounded-xl font-bold hover:opacity-90 transition shadow-lg">
                              View Details
                            </button>
                          </Link>
                          <button className="px-6 py-3 bg-white/10 rounded-xl hover:bg-white/20 transition backdrop-blur-sm">
                            <Phone size={22} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Quick Actions Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <button onClick={() => setIsSearchModalOpen(true)} className="group">
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 border border-blue-500/30 p-6 hover:scale-105 transition-all duration-300 backdrop-blur-sm">
                  <div className="absolute inset-0 bg-gradient-to-br from-blue-500/0 to-cyan-500/0 group-hover:from-blue-500/10 group-hover:to-cyan-500/10 transition-all"></div>
                  <div className="relative">
                    <div className="w-12 h-12 bg-blue-500/30 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <Search className="text-blue-400" size={24} />
                    </div>
                    <h3 className="font-bold text-white mb-1">Find Doctors</h3>
                    <p className="text-sm text-gray-400">Search specialists</p>
                  </div>
                </div>
              </button>

              <Link href="/patient/appointments" className="group">
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 border border-purple-500/30 p-6 hover:scale-105 transition-all duration-300 backdrop-blur-sm">
                  <div className="absolute inset-0 bg-gradient-to-br from-purple-500/0 to-pink-500/0 group-hover:from-purple-500/10 group-hover:to-pink-500/10 transition-all"></div>
                  <div className="relative">
                    <div className="w-12 h-12 bg-purple-500/30 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <Calendar className="text-purple-400" size={24} />
                    </div>
                    <h3 className="font-bold text-white mb-1">Appointments</h3>
                    <p className="text-sm text-gray-400">
                      {todayBookings.length + upcomingBookings.length} bookings
                    </p>
                  </div>
                </div>
              </Link>

              <Link href="/patient/prescriptions" className="group">
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-500/20 to-emerald-500/20 border border-green-500/30 p-6 hover:scale-105 transition-all duration-300 backdrop-blur-sm">
                  <div className="absolute inset-0 bg-gradient-to-br from-green-500/0 to-emerald-500/0 group-hover:from-green-500/10 group-hover:to-emerald-500/10 transition-all"></div>
                  <div className="relative">
                    <div className="w-12 h-12 bg-green-500/30 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <FileText className="text-green-400" size={24} />
                    </div>
                    <h3 className="font-bold text-white mb-1">Prescriptions</h3>
                    <p className="text-sm text-gray-400">View history</p>
                  </div>
                </div>
              </Link>

              <Link href="/patient/profile" className="group">
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500/20 to-red-500/20 border border-orange-500/30 p-6 hover:scale-105 transition-all duration-300 backdrop-blur-sm">
                  <div className="absolute inset-0 bg-gradient-to-br from-orange-500/0 to-red-500/0 group-hover:from-orange-500/10 group-hover:to-red-500/10 transition-all"></div>
                  <div className="relative">
                    <div className="w-12 h-12 bg-orange-500/30 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <Activity className="text-orange-400" size={24} />
                    </div>
                    <h3 className="font-bold text-white mb-1">Health Records</h3>
                    <p className="text-sm text-gray-400">Medical history</p>
                  </div>
                </div>
              </Link>
            </div>

            {/* Find Specialists */}
            <div className="mb-8">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-white">Find Specialists</h2>
                <button onClick={() => setIsSearchModalOpen(true)} className="text-primary text-sm hover:underline font-medium">
                  View all →
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {[
                  { 
                    name: 'Cardiologist', 
                    color: 'from-red-500 to-pink-500',
                    icon: (
                      <svg className="w-10 h-10" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" fill="currentColor" className="animate-pulse"/>
                      </svg>
                    )
                  },
                  { 
                    name: 'Dermatologist', 
                    color: 'from-purple-500 to-pink-500',
                    icon: (
                      <svg className="w-10 h-10" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" fill="none" className="animate-spin" style={{animationDuration: '3s'}}/>
                        <circle cx="12" cy="12" r="6" fill="currentColor" opacity="0.5"/>
                      </svg>
                    )
                  },
                  { 
                    name: 'Pediatrician', 
                    color: 'from-blue-500 to-cyan-500',
                    icon: (
                      <svg className="w-10 h-10" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="12" cy="8" r="4" fill="currentColor"/>
                        <path d="M12 14c-4 0-8 2-8 6v2h16v-2c0-4-4-6-8-6z" fill="currentColor" opacity="0.7"/>
                      </svg>
                    )
                  },
                  { 
                    name: 'Orthopedic', 
                    color: 'from-green-500 to-emerald-500',
                    icon: (
                      <svg className="w-10 h-10" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="8" y="4" width="8" height="16" rx="2" fill="currentColor"/>
                        <circle cx="12" cy="8" r="2" fill="white"/>
                        <circle cx="12" cy="16" r="2" fill="white"/>
                      </svg>
                    )
                  },
                  { 
                    name: 'Dentist', 
                    color: 'from-yellow-500 to-orange-500',
                    icon: (
                      <svg className="w-10 h-10" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M12 2C8 2 6 4 6 8v8c0 2 1 4 2 4s2-2 2-4V8c0-1 .5-2 2-2s2 1 2 2v8c0 2 1 4 2 4s2-2 2-4V8c0-4-2-6-6-6z" fill="currentColor"/>
                      </svg>
                    )
                  },
                  { 
                    name: 'Neurologist', 
                    color: 'from-indigo-500 to-purple-500',
                    icon: (
                      <svg className="w-10 h-10" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="12" cy="12" r="8" fill="currentColor" opacity="0.3"/>
                        <path d="M12 4v8M12 12l5.66 5.66M12 12l-5.66 5.66M12 12l5.66-5.66M12 12l-5.66-5.66" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                      </svg>
                    )
                  },
                ].map((specialty) => (
                  <button 
                    key={specialty.name} 
                    onClick={() => setIsSearchModalOpen(true)}
                    className="group relative overflow-hidden rounded-2xl bg-white/5 border border-white/10 p-5 hover:scale-105 transition-all duration-300 backdrop-blur-sm"
                  >
                    <div className="absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-100 transition-opacity" style={{background: `linear-gradient(135deg, ${specialty.color.split(' ')[1]}, ${specialty.color.split(' ')[3]})`}}></div>
                    <div className="relative">
                      <div className={`w-16 h-16 mx-auto mb-3 rounded-2xl bg-gradient-to-br ${specialty.color} flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform`}>
                        <div className="text-white">
                          {specialty.icon}
                        </div>
                      </div>
                      <h3 className="font-semibold text-sm text-white group-hover:text-primary transition">{specialty.name}</h3>
                    </div>
                  </button>
                ))}
              </div>
            </div>

          {/* Today's Appointments */}
          {todayBookings.length > 0 && (
            <div className="glass rounded-2xl p-6 mb-8">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Calendar className="text-primary" size={24} />
                  Today's Appointments
                </h2>
                <span className="px-3 py-1 bg-primary/20 text-primary rounded-lg text-sm font-medium">
                  {todayBookings.length} {todayBookings.length === 1 ? 'appointment' : 'appointments'}
                </span>
              </div>

              <div className="space-y-4">
                {todayBookings.map((booking) => (
                  <div key={booking.id} className="bg-white/5 rounded-xl p-4 hover:bg-white/10 transition">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-4 flex-1">
                        <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center flex-shrink-0">
                          <Stethoscope className="text-primary" size={24} />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold">Dr. {booking.doctorName}</h3>
                            {booking.isInstantBooking && (
                              <span className="px-2 py-1 bg-primary/20 text-primary rounded text-xs flex items-center gap-1">
                                <Zap size={10} />
                                Instant
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-400 mb-2">{booking.doctorSpecialty}</p>
                          <div className="flex flex-wrap items-center gap-3 text-sm">
                            <div className="flex items-center gap-1">
                              <Users className="text-primary" size={14} />
                              <span>Position: <span className="font-bold text-primary">#{getQueuePosition(booking)}</span></span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Clock className="text-gray-400" size={14} />
                              <span className="text-gray-400">Queue #{booking.queueNumber}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                      <span className={`px-3 py-1 rounded-lg text-xs font-medium ${
                        booking.status === 'confirmed' ? 'bg-green-500/20 text-green-400' :
                        booking.status === 'pending' ? 'bg-yellow-500/20 text-yellow-400' :
                        'bg-gray-500/20 text-gray-400'
                      }`}>
                        {booking.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Upcoming Appointments */}
          <div className="glass rounded-2xl p-6 mb-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">Upcoming Appointments</h2>
              <Link href="/patient/appointments" className="text-primary text-sm hover:underline">
                View all
              </Link>
            </div>

            {loading ? (
              <div className="text-center py-8 text-gray-400">Loading...</div>
            ) : upcomingBookings.length === 0 && todayBookings.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="mx-auto mb-3 text-gray-600" size={48} />
                <p className="text-gray-400 mb-4">No upcoming appointments</p>
                <Link href="/patient/search">
                  <button className="bg-primary text-black px-6 py-2 rounded-lg font-medium hover:opacity-90 transition">
                    Book Appointment
                  </button>
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {upcomingBookings.slice(0, 3).map((booking) => (
                  <div key={booking.id} className="bg-white/5 rounded-xl p-4 flex items-center justify-between hover:bg-white/10 transition">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center">
                        <Stethoscope className="text-primary" size={24} />
                      </div>
                      <div>
                        <h3 className="font-semibold">Dr. {booking.doctorName}</h3>
                        <p className="text-sm text-gray-400">{booking.doctorSpecialty}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-2 text-sm">
                        <Calendar size={16} />
                        <span>{booking.appointmentDateStr}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-400 mt-1">
                        <Clock size={16} />
                        <span>Queue #{booking.queueNumber}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

            {/* Health Tips */}
            <div className="glass rounded-2xl p-6 mb-8">
              <h2 className="text-xl font-bold mb-4">Health Tips</h2>
              <div className="space-y-3">
                <div className="flex items-start gap-3 p-3 bg-blue-500/10 rounded-lg border border-blue-500/20">
                  <AlertCircle className="text-blue-400 flex-shrink-0 mt-1" size={20} />
                  <div>
                    <p className="font-medium text-blue-200">Stay Hydrated</p>
                    <p className="text-sm text-gray-400">Drink at least 8 glasses of water daily</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 bg-green-500/10 rounded-lg border border-green-500/20">
                  <AlertCircle className="text-green-400 flex-shrink-0 mt-1" size={20} />
                  <div>
                    <p className="font-medium text-green-200">Regular Exercise</p>
                    <p className="text-sm text-gray-400">30 minutes of activity keeps you healthy</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <PatientBottomNav />
      
      {/* Modals */}
      <SearchModal
        isOpen={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        onSelectDoctor={handleDoctorSelect}
      />
      
      <DoctorProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        doctor={selectedDoctor}
        onBook={handleBookAppointment}
      />
      
      <BookingModal
        isOpen={isBookingModalOpen}
        onClose={() => setIsBookingModalOpen(false)}
        doctor={selectedDoctor}
        onSuccess={handleBookingSuccess}
      />
    </>
  );
}
