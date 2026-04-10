'use client';

import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, updateDoc, doc, Timestamp, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuthStore } from '@/lib/store';
import { 
  Calendar, Clock, Users, DollarSign, CheckCircle, 
  XCircle, AlertCircle, FileText, Zap, ZapOff, Phone 
} from 'lucide-react';
import PrescriptionModal from '@/components/PrescriptionModal';
import CallbackModal from '@/components/CallbackModal';
import PatientDetailsModal from '@/components/PatientDetailsModal';
import Toast from '@/components/Toast';
import { useToast } from '@/hooks/useToast';

interface Booking {
  id: string;
  patientName: string;
  patientAge: number;
  symptoms: string;
  appointmentDate: any;
  queueNumber: number;
  status: string;
  totalAmount: number;
  consultationFee: number;
}

export default function DoctorDashboard() {
  const { user } = useAuthStore();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'pending' | 'confirmed' | 'completed' | 'all'>('pending');
  const [autoApprove, setAutoApprove] = useState(false);
  const [autoLimit, setAutoLimit] = useState(50);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
  const [showCallbackModal, setShowCallbackModal] = useState(false);
  const [showPatientDetails, setShowPatientDetails] = useState(false);
  const [doctorData, setDoctorData] = useState<any>(null);
  const { toasts, showToast, removeToast } = useToast();

  useEffect(() => {
    if (!user?.uid) return;

    // Fetch doctor data
    const fetchDoctorData = async () => {
      const { getDoc, doc } = await import('firebase/firestore');
      const docSnap = await getDoc(doc(db, 'doctors', user.uid));
      if (docSnap.exists()) {
        setDoctorData({ uid: user.uid, ...docSnap.data() });
      }
    };
    fetchDoctorData();

    const q = query(
      collection(db, 'bookings'),
      where('doctorId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Booking[];
      setBookings(data);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user?.uid]);

  // Auto-approve logic
  useEffect(() => {
    if (!autoApprove || !user?.uid) return;

    const autoApproveBookings = async () => {
      const today = new Date().toISOString().split('T')[0];
      
      // Count confirmed bookings for today
      const confirmedToday = bookings.filter(
        b => b.status === 'confirmed' && 
        b.appointmentDate?.toDate?.()?.toISOString().split('T')[0] === today
      ).length;

      // Get pending bookings
      const pendingBookings = bookings.filter(b => b.status === 'pending');

      // Auto-approve if under limit
      for (const booking of pendingBookings) {
        const bookingDate = booking.appointmentDate?.toDate?.()?.toISOString().split('T')[0];
        if (bookingDate === today && confirmedToday < autoLimit) {
          await updateDoc(doc(db, 'bookings', booking.id), {
            status: 'confirmed',
            confirmedByDoctor: true,
            autoApproved: true,
            confirmedAt: Timestamp.now()
          });
        }
      }
    };

    autoApproveBookings();
  }, [autoApprove, autoLimit, bookings, user?.uid]);

  const handleAccept = async (bookingId: string) => {
    try {
      await updateDoc(doc(db, 'bookings', bookingId), {
        status: 'confirmed',
        confirmedByDoctor: true,
        confirmedAt: Timestamp.now()
      });
      showToast('Appointment confirmed successfully!', 'success');
    } catch (error) {
      showToast('Failed to confirm appointment', 'error');
    }
  };

  const handleReject = async (bookingId: string) => {
    try {
      await updateDoc(doc(db, 'bookings', bookingId), {
        status: 'cancelled',
        cancelledBy: 'doctor',
        cancelledAt: Timestamp.now()
      });
      showToast('Appointment rejected', 'warning');
    } catch (error) {
      showToast('Failed to reject appointment', 'error');
    }
  };

  const handleComplete = async (bookingId: string) => {
    try {
      await updateDoc(doc(db, 'bookings', bookingId), {
        status: 'completed',
        completedAt: Timestamp.now()
      });
      showToast('Appointment marked as completed!', 'success');
    } catch (error) {
      showToast('Failed to complete appointment', 'error');
    }
  };

  const pending = bookings.filter(b => b.status === 'pending');
  const confirmed = bookings.filter(b => b.status === 'confirmed');
  const completed = bookings.filter(b => b.status === 'completed');
  const earnings = completed.reduce((sum, b) => sum + (b.consultationFee || 0), 0);

  const filtered = bookings.filter(b => activeTab === 'all' || b.status === activeTab);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed': return 'text-green-400 bg-green-500/20';
      case 'pending': return 'text-yellow-400 bg-yellow-500/20';
      case 'cancelled': return 'text-red-400 bg-red-500/20';
      case 'completed': return 'text-purple-400 bg-purple-500/20';
      default: return 'text-gray-400 bg-gray-500/20';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 md:p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl md:text-4xl font-bold mb-2">Good Morning, Doctor 👋</h1>
        <p className="text-gray-400">Manage your practice efficiently</p>
      </div>

      {/* Auto-Approve Toggle */}
      <div className="glass rounded-2xl p-4 md:p-6 mb-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {autoApprove ? <Zap className="text-primary" size={20} /> : <ZapOff className="text-gray-400" size={20} />}
          <div>
            <p className="font-semibold">
              {autoApprove ? '⚡ Auto-Approve Active' : 'Auto-Approve Off'}
            </p>
            <p className="text-sm text-gray-400">
              {autoApprove ? `Up to ${autoLimit} patients/day auto-confirmed` : 'Manual review mode'}
            </p>
          </div>
        </div>
        <button
          onClick={() => setAutoApprove(!autoApprove)}
          className={`px-6 py-2 rounded-xl font-medium transition ${
            autoApprove ? 'bg-primary text-black' : 'bg-white/10 text-white'
          }`}
        >
          {autoApprove ? 'Disable' : 'Enable'}
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-8">
        <div className="glass rounded-2xl p-4 md:p-6">
          <div className="flex items-center justify-between mb-4">
            <Calendar className="text-primary" size={24} />
            <span className="text-2xl md:text-3xl font-bold">{bookings.length}</span>
          </div>
          <p className="text-sm text-gray-400">Total Bookings</p>
        </div>

        <div className="glass rounded-2xl p-4 md:p-6">
          <div className="flex items-center justify-between mb-4">
            <Clock className="text-yellow-400" size={24} />
            <span className="text-2xl md:text-3xl font-bold">{pending.length}</span>
          </div>
          <p className="text-sm text-gray-400">Pending</p>
        </div>

        <div className="glass rounded-2xl p-4 md:p-6">
          <div className="flex items-center justify-between mb-4">
            <CheckCircle className="text-green-400" size={24} />
            <span className="text-2xl md:text-3xl font-bold">{confirmed.length}</span>
          </div>
          <p className="text-sm text-gray-400">Confirmed</p>
        </div>

        <div className="glass rounded-2xl p-4 md:p-6">
          <div className="flex items-center justify-between mb-4">
            <DollarSign className="text-primary" size={24} />
            <span className="text-2xl md:text-3xl font-bold">₹{earnings}</span>
          </div>
          <p className="text-sm text-gray-400">Earnings</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 md:gap-4 mb-6 overflow-x-auto pb-2">
        {[
          { key: 'pending', label: 'Pending', count: pending.length },
          { key: 'confirmed', label: 'Confirmed', count: confirmed.length },
          { key: 'completed', label: 'Completed', count: completed.length },
          { key: 'all', label: 'All', count: bookings.length },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`px-4 md:px-6 py-2 md:py-3 rounded-xl font-medium transition whitespace-nowrap ${
              activeTab === tab.key
                ? 'bg-primary text-black'
                : 'glass hover:bg-white/10'
            }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {/* Bookings List */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="glass rounded-2xl p-12 text-center">
            <Calendar className="mx-auto mb-4 text-gray-600" size={64} />
            <p className="text-gray-400 text-lg">No {activeTab !== 'all' ? activeTab : ''} appointments</p>
          </div>
        ) : (
          filtered.map((booking) => (
            <div 
              key={booking.id} 
              className="glass rounded-2xl p-4 md:p-6 hover:glow transition cursor-pointer"
              onClick={() => {
                setSelectedBooking(booking);
                setShowPatientDetails(true);
              }}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                {/* Patient Info */}
                <div className="flex items-start gap-4 flex-1">
                  <div className="w-12 h-12 md:w-16 md:h-16 bg-primary/20 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-lg md:text-2xl font-bold text-primary">
                      {booking.patientName?.charAt(0) || 'P'}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-lg md:text-xl font-bold truncate">{booking.patientName}</h3>
                    <p className="text-sm text-gray-400 mt-1">
                      {booking.patientAge} years · Queue #{booking.queueNumber}
                    </p>
                    <div className="flex items-center gap-2 mt-2 text-sm">
                      <AlertCircle size={14} className="text-red-400 flex-shrink-0" />
                      <p className="text-gray-400 line-clamp-2">{booking.symptoms}</p>
                    </div>
                  </div>
                </div>

                {/* Status & Actions */}
                <div className="flex flex-col items-end gap-3">
                  <span className={`px-3 py-1 rounded-lg text-sm font-medium ${getStatusColor(booking.status)}`}>
                    {booking.status}
                  </span>

                  {booking.status === 'pending' && (
                    <div className="flex gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleReject(booking.id);
                        }}
                        className="px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition text-sm md:text-base"
                      >
                        Reject
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAccept(booking.id);
                        }}
                        className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition text-sm md:text-base"
                      >
                        Confirm
                      </button>
                    </div>
                  )}

                  {booking.status === 'confirmed' && (
                    <div className="flex gap-2">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedBooking(booking);
                          setShowPrescriptionModal(true);
                        }}
                        className="px-4 py-2 bg-primary/20 text-primary rounded-lg hover:bg-primary/30 transition text-sm md:text-base flex items-center gap-2"
                      >
                        <FileText size={16} />
                        <span className="hidden md:inline">Prescribe</span>
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleComplete(booking.id);
                        }}
                        className="px-4 py-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600 transition text-sm md:text-base"
                      >
                        Done
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Patient Details Modal */}
      {showPatientDetails && selectedBooking && (
        <PatientDetailsModal
          booking={selectedBooking}
          onClose={() => setShowPatientDetails(false)}
        />
      )}

      {/* Prescription Modal */}
      {showPrescriptionModal && selectedBooking && (
        <PrescriptionModal
          booking={selectedBooking}
          doctorData={doctorData}
          onClose={() => setShowPrescriptionModal(false)}
          onSaved={() => {
            setShowPrescriptionModal(false);
            showToast('Prescription saved successfully!', 'success');
          }}
        />
      )}

      {/* Callback Modal */}
      {showCallbackModal && selectedBooking && (
        <CallbackModal
          booking={selectedBooking}
          doctorData={doctorData}
          onClose={() => setShowCallbackModal(false)}
          onSaved={() => {
            setShowCallbackModal(false);
            showToast('Callback appointment created!', 'success');
          }}
        />
      )}

      {/* Toast Notifications */}
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          onClose={() => removeToast(toast.id)}
        />
      ))}
    </div>
  );
}
