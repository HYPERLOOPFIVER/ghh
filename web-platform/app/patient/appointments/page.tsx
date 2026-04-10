'use client';

import { useEffect, useState } from 'react';
import { collection, query, where, getDocs, orderBy, doc, updateDoc, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuthStore } from '@/lib/store';
import Navbar from '@/components/Navbar';
import PatientBottomNav from '@/components/PatientBottomNav';
import RatingModal from '@/components/RatingModal';
import { Calendar, Clock, Video, X, CheckCircle, Zap, AlertCircle, FileText, Star, XCircle } from 'lucide-react';

export default function Appointments() {
  const { user } = useAuthStore();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'completed'>('all');
  const [selectedAppointment, setSelectedAppointment] = useState<any>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [isRatingModalOpen, setIsRatingModalOpen] = useState(false);
  const [appointmentToRate, setAppointmentToRate] = useState<any>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (user) {
      fetchAppointments();
    }
  }, [user]);

  const fetchAppointments = async () => {
    try {
      const q = query(
        collection(db, 'bookings'),
        where('userId', '==', user?.uid),
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);
      setAppointments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any[]);
    } catch (error) {
      console.error('Error fetching appointments:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredAppointments = appointments.filter(apt => {
    if (filter === 'upcoming') return apt.status === 'confirmed' || apt.status === 'pending';
    if (filter === 'completed') return apt.status === 'completed';
    return true;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed': return 'bg-green-500/20 text-green-400';
      case 'pending': return 'bg-yellow-500/20 text-yellow-400';
      case 'completed': return 'bg-purple-500/20 text-purple-400';
      case 'cancelled': return 'bg-red-500/20 text-red-400';
      default: return 'bg-gray-500/20 text-gray-400';
    }
  };

  const canCancelAppointment = (appointment: any) => {
    if (!appointment.createdAt) return false;
    const createdTime = appointment.createdAt.toDate ? appointment.createdAt.toDate() : new Date(appointment.createdAt);
    const now = new Date();
    const diffMinutes = (now.getTime() - createdTime.getTime()) / (1000 * 60);
    return diffMinutes <= 10 && (appointment.status === 'pending' || appointment.status === 'confirmed');
  };

  const handleCancelAppointment = async (appointmentId: string) => {
    if (!confirm('Are you sure you want to cancel this appointment?')) return;
    
    setCancelling(true);
    try {
      await updateDoc(doc(db, 'bookings', appointmentId), {
        status: 'cancelled',
        cancelledAt: Timestamp.now(),
      });
      
      // Refresh appointments
      await fetchAppointments();
      alert('Appointment cancelled successfully');
      setShowDetails(false);
    } catch (error) {
      console.error('Error cancelling appointment:', error);
      alert('Failed to cancel appointment');
    } finally {
      setCancelling(false);
    }
  };

  const handleRateAppointment = (appointment: any) => {
    setAppointmentToRate(appointment);
    setIsRatingModalOpen(true);
  };

  const handleRatingSuccess = () => {
    alert('Thank you for your feedback!');
    fetchAppointments();
  };

  return (
    <>
      <div className="min-h-screen pb-20 lg:pb-0">
        <Navbar />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-3xl font-bold mb-8">My Appointments</h1>

        {/* Filter Tabs */}
        <div className="flex gap-4 mb-8">
          {['all', 'upcoming', 'completed'].map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab as any)}
              className={`px-6 py-2 rounded-xl font-medium transition ${
                filter === tab
                  ? 'bg-primary text-black'
                  : 'glass hover:bg-white/10'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {/* Appointments List */}
        {loading ? (
          <div className="text-center py-12 text-gray-400">Loading...</div>
        ) : filteredAppointments.length === 0 ? (
          <div className="glass rounded-2xl p-12 text-center">
            <Calendar className="mx-auto mb-4 text-gray-600" size={64} />
            <p className="text-gray-400 text-lg">No appointments found</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredAppointments.map((apt) => (
              <div 
                key={apt.id} 
                className="glass rounded-2xl p-6 hover:glow transition cursor-pointer"
                onClick={() => {
                  setSelectedAppointment(apt);
                  setShowDetails(true);
                }}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-4 flex-1">
                    <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-xl font-bold text-primary">
                        {apt.doctorName?.charAt(0) || 'D'}
                      </span>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-xl font-bold">Dr. {apt.doctorName}</h3>
                        {apt.isInstantBooking && (
                          <span className="px-2 py-1 bg-primary/20 text-primary rounded text-xs font-medium flex items-center gap-1">
                            <Zap size={12} />
                            Instant
                          </span>
                        )}
                      </div>
                      <p className="text-gray-400 text-sm mb-2">{apt.doctorSpecialty || 'General Physician'}</p>
                      <div className="flex flex-wrap items-center gap-3 text-sm">
                        <div className="flex items-center gap-2">
                          <Calendar size={16} className="text-primary" />
                          <span>{apt.appointmentDateStr || 'Date not set'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock size={16} className="text-primary" />
                          <span>Queue #{apt.queueNumber}</span>
                        </div>
                      </div>
                      <div className="flex items-start gap-2 mt-2">
                        <AlertCircle size={14} className="text-red-400 mt-0.5 flex-shrink-0" />
                        <p className="text-sm text-gray-400 line-clamp-2">{apt.symptoms}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-3">
                    <span className={`px-4 py-2 rounded-lg text-sm font-medium ${getStatusColor(apt.status)}`}>
                      {apt.status}
                    </span>
                    <span className="text-lg font-bold text-primary">₹{apt.totalAmount}</span>
                    {apt.status === 'completed' && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRateAppointment(apt);
                        }}
                        className="px-4 py-2 bg-yellow-500/20 text-yellow-400 rounded-lg text-sm font-medium hover:bg-yellow-500/30 transition flex items-center gap-2"
                      >
                        <Star size={16} />
                        Rate Doctor
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Appointment Details Modal */}
        {showDetails && selectedAppointment && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => setShowDetails(false)}>
            <div className="bg-[#1A1A1E] rounded-2xl p-6 md:p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold">Appointment Details</h2>
                <button onClick={() => setShowDetails(false)} className="p-2 hover:bg-white/10 rounded-lg transition">
                  <X size={24} />
                </button>
              </div>

              {/* Doctor Info */}
              <div className="flex items-center gap-4 mb-6 p-4 bg-white/5 rounded-xl">
                <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center">
                  <span className="text-2xl font-bold text-primary">
                    {selectedAppointment.doctorName?.charAt(0) || 'D'}
                  </span>
                </div>
                <div>
                  <h3 className="text-xl font-bold">Dr. {selectedAppointment.doctorName}</h3>
                  <p className="text-gray-400">{selectedAppointment.doctorSpecialty || 'General Physician'}</p>
                </div>
              </div>

              {/* Details Grid */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="p-4 bg-white/5 rounded-xl">
                  <p className="text-sm text-gray-400 mb-1">Queue Number</p>
                  <p className="text-xl font-bold">#{selectedAppointment.queueNumber}</p>
                </div>
                <div className="p-4 bg-white/5 rounded-xl">
                  <p className="text-sm text-gray-400 mb-1">Status</p>
                  <span className={`inline-block px-3 py-1 rounded-lg text-sm font-medium ${getStatusColor(selectedAppointment.status)}`}>
                    {selectedAppointment.status}
                  </span>
                </div>
                <div className="p-4 bg-white/5 rounded-xl">
                  <p className="text-sm text-gray-400 mb-1">Date</p>
                  <p className="font-bold">{selectedAppointment.appointmentDateStr || 'Not set'}</p>
                </div>
                <div className="p-4 bg-white/5 rounded-xl">
                  <p className="text-sm text-gray-400 mb-1">Total Amount</p>
                  <p className="text-xl font-bold text-primary">₹{selectedAppointment.totalAmount}</p>
                </div>
              </div>

              {/* Symptoms */}
              <div className="mb-6">
                <h4 className="font-semibold mb-2 flex items-center gap-2">
                  <AlertCircle className="text-red-400" size={20} />
                  Symptoms
                </h4>
                <div className="p-4 bg-red-500/10 rounded-xl border border-red-500/20">
                  <p className="text-gray-300">{selectedAppointment.symptoms}</p>
                </div>
              </div>

              {selectedAppointment.existingConditions && (
                <div className="mb-6">
                  <h4 className="font-semibold mb-2">Existing Conditions</h4>
                  <div className="p-4 bg-yellow-500/10 rounded-xl border border-yellow-500/20">
                    <p className="text-gray-300">{selectedAppointment.existingConditions}</p>
                  </div>
                </div>
              )}

              {selectedAppointment.isInstantBooking && (
                <div className="p-4 bg-primary/10 rounded-xl border border-primary/20 flex items-center gap-3 mb-6">
                  <Zap className="text-primary" size={24} />
                  <div>
                    <p className="font-semibold text-primary">Instant Booking</p>
                    <p className="text-sm text-gray-400">Booked via QR code scan</p>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3">
                {selectedAppointment.status === 'completed' && (
                  <button
                    onClick={() => {
                      setShowDetails(false);
                      handleRateAppointment(selectedAppointment);
                    }}
                    className="flex-1 px-6 py-3 bg-yellow-500/20 text-yellow-400 rounded-xl font-semibold hover:bg-yellow-500/30 transition flex items-center justify-center gap-2"
                  >
                    <Star size={20} />
                    Rate Doctor
                  </button>
                )}
                {canCancelAppointment(selectedAppointment) && (
                  <button
                    onClick={() => handleCancelAppointment(selectedAppointment.id)}
                    disabled={cancelling}
                    className="flex-1 px-6 py-3 bg-red-500/20 text-red-400 rounded-xl font-semibold hover:bg-red-500/30 transition flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <XCircle size={20} />
                    {cancelling ? 'Cancelling...' : 'Cancel Appointment'}
                  </button>
                )}
              </div>

              {canCancelAppointment(selectedAppointment) && (
                <div className="mt-4 p-3 bg-yellow-500/10 rounded-xl border border-yellow-500/20">
                  <p className="text-xs text-yellow-400 flex items-center gap-2">
                    <AlertCircle size={14} />
                    You can cancel within 10 minutes of booking
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
        </div>
      </div>
      <PatientBottomNav />
      
      {/* Rating Modal */}
      <RatingModal
        isOpen={isRatingModalOpen}
        onClose={() => setIsRatingModalOpen(false)}
        appointment={appointmentToRate}
        onSuccess={handleRatingSuccess}
      />
    </>
  );
}
