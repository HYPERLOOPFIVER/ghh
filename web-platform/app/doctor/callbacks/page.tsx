'use client';

import { useEffect, useState } from 'react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuthStore } from '@/lib/store';
import { Phone, Plus, Calendar, User, Clock, FileText, Filter, Search } from 'lucide-react';
import CallbackModal from '@/components/CallbackModal';
import CreateCallbackModal from '@/components/CreateCallbackModal';
import Toast from '@/components/Toast';
import { useToast } from '@/hooks/useToast';

interface Callback {
  id: string;
  patientName: string;
  patientAge: number;
  userId: string;
  userPhone?: string;
  callbackReason: string;
  callbackReasonType: string;
  callbackNote?: string;
  appointmentDate: any;
  appointmentDateStr: string;
  status: string;
  consultationFee: number;
  totalAmount: number;
  isCallback: boolean;
  callbackFromBookingId?: string;
  createdAt: any;
}

interface CompletedBooking {
  id: string;
  patientName: string;
  patientAge: number;
  userId: string;
  userPhone?: string;
  symptoms: string;
  status: string;
}

export default function Callbacks() {
  const { user } = useAuthStore();
  const [callbacks, setCallbacks] = useState<Callback[]>([]);
  const [completedBookings, setCompletedBookings] = useState<CompletedBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'confirmed' | 'completed'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<any>(null);
  const [doctorData, setDoctorData] = useState<any>(null);
  const { toasts, showToast, removeToast } = useToast();

  useEffect(() => {
    if (!user?.uid) return;

    const fetchData = async () => {
      try {
        // Fetch doctor data
        const { getDoc, doc } = await import('firebase/firestore');
        const docSnap = await getDoc(doc(db, 'doctors', user.uid));
        if (docSnap.exists()) {
          setDoctorData({ uid: user.uid, ...docSnap.data() });
        }

        // Fetch all callbacks
        const callbacksQuery = query(
          collection(db, 'bookings'),
          where('doctorId', '==', user.uid),
          where('isCallback', '==', true),
          orderBy('createdAt', 'desc')
        );
        const callbacksSnap = await getDocs(callbacksQuery);
        const callbacksData = callbacksSnap.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as Callback[];
        setCallbacks(callbacksData);

        // Fetch completed bookings (for creating new callbacks)
        const completedQuery = query(
          collection(db, 'bookings'),
          where('doctorId', '==', user.uid),
          where('status', '==', 'completed')
        );
        const completedSnap = await getDocs(completedQuery);
        const completedData = completedSnap.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as CompletedBooking[];
        setCompletedBookings(completedData);
      } catch (error) {
        console.error('Error fetching callbacks:', error);
        showToast('Failed to load callbacks', 'error');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user?.uid]);

  const filteredCallbacks = callbacks.filter(callback => {
    const matchesFilter = filter === 'all' || callback.status === filter;
    const matchesSearch = callback.patientName?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed': return 'text-green-400 bg-green-500/20';
      case 'pending': return 'text-yellow-400 bg-yellow-500/20';
      case 'cancelled': return 'text-red-400 bg-red-500/20';
      case 'completed': return 'text-purple-400 bg-purple-500/20';
      default: return 'text-gray-400 bg-gray-500/20';
    }
  };

  const getReasonIcon = (reasonType: string) => {
    switch (reasonType) {
      case 'follow_up_previous': return '🔄';
      case 'report_review': return '📋';
      case 'medicine_adjustment': return '💊';
      case 'post_procedure': return '🏥';
      case 'urgent_concern': return '⚠️';
      case 'other': return '📝';
      default: return '📞';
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
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold flex items-center gap-3">
            <Phone className="text-primary" size={36} />
            Callback Management
          </h1>
          <p className="text-gray-400 mt-2">{callbacks.length} total callbacks scheduled</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-primary text-black px-6 py-3 rounded-xl font-semibold hover:opacity-90 transition flex items-center gap-2"
        >
          <Plus size={20} />
          Schedule Callback
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="glass rounded-2xl p-4 md:p-6">
          <div className="flex items-center justify-between mb-2">
            <Clock className="text-yellow-400" size={20} />
            <span className="text-2xl font-bold">{callbacks.filter(c => c.status === 'pending').length}</span>
          </div>
          <p className="text-sm text-gray-400">Pending</p>
        </div>

        <div className="glass rounded-2xl p-4 md:p-6">
          <div className="flex items-center justify-between mb-2">
            <Calendar className="text-green-400" size={20} />
            <span className="text-2xl font-bold">{callbacks.filter(c => c.status === 'confirmed').length}</span>
          </div>
          <p className="text-sm text-gray-400">Confirmed</p>
        </div>

        <div className="glass rounded-2xl p-4 md:p-6">
          <div className="flex items-center justify-between mb-2">
            <FileText className="text-purple-400" size={20} />
            <span className="text-2xl font-bold">{callbacks.filter(c => c.status === 'completed').length}</span>
          </div>
          <p className="text-sm text-gray-400">Completed</p>
        </div>

        <div className="glass rounded-2xl p-4 md:p-6">
          <div className="flex items-center justify-between mb-2">
            <User className="text-primary" size={20} />
            <span className="text-2xl font-bold">{completedBookings.length}</span>
          </div>
          <p className="text-sm text-gray-400">Available Patients</p>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="glass rounded-2xl p-4 md:p-6 mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by patient name..."
              className="w-full bg-white/5 border border-white/10 rounded-xl pl-12 pr-4 py-3 focus:outline-none focus:border-primary transition"
            />
          </div>

          {/* Filter */}
          <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0">
            {[
              { key: 'all', label: 'All' },
              { key: 'pending', label: 'Pending' },
              { key: 'confirmed', label: 'Confirmed' },
              { key: 'completed', label: 'Completed' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key as any)}
                className={`px-4 py-2 rounded-lg font-medium transition whitespace-nowrap ${
                  filter === tab.key
                    ? 'bg-primary text-black'
                    : 'bg-white/5 hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Callbacks List */}
      {filteredCallbacks.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center">
          <Phone className="mx-auto mb-4 text-gray-600" size={64} />
          <p className="text-gray-400 text-lg">
            {searchTerm ? 'No callbacks found matching your search' : 'No callbacks scheduled yet'}
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="mt-6 bg-primary text-black px-6 py-3 rounded-xl font-semibold hover:opacity-90 transition"
          >
            Schedule Your First Callback
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredCallbacks.map((callback) => (
            <div key={callback.id} className="glass rounded-2xl p-4 md:p-6 hover:glow transition">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                {/* Patient Info */}
                <div className="flex items-start gap-4 flex-1">
                  <div className="w-12 h-12 md:w-16 md:h-16 bg-primary/20 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-lg md:text-2xl font-bold text-primary">
                      {callback.patientName?.charAt(0) || 'P'}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-lg md:text-xl font-bold">{callback.patientName}</h3>
                      <span className="text-2xl">{getReasonIcon(callback.callbackReasonType)}</span>
                    </div>
                    <p className="text-sm text-gray-400 mb-2">
                      {callback.patientAge} years · {callback.userPhone || 'No phone'}
                    </p>
                    
                    {/* Callback Reason */}
                    <div className="flex items-start gap-2 mb-2">
                      <Phone size={14} className="text-primary mt-1 flex-shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-primary">{callback.callbackReason}</p>
                        {callback.callbackNote && (
                          <p className="text-xs text-gray-400 mt-1">{callback.callbackNote}</p>
                        )}
                      </div>
                    </div>

                    {/* Appointment Date */}
                    <div className="flex items-center gap-2 text-sm text-gray-400">
                      <Calendar size={14} />
                      <span>{callback.appointmentDateStr || 'Date not set'}</span>
                    </div>
                  </div>
                </div>

                {/* Status & Amount */}
                <div className="flex flex-col items-end gap-3">
                  <span className={`px-3 py-1 rounded-lg text-sm font-medium ${getStatusColor(callback.status)}`}>
                    {callback.status}
                  </span>
                  
                  <div className="text-right">
                    <p className="text-xs text-gray-400">Consultation Fee</p>
                    <p className="text-xl font-bold text-primary">
                      {callback.consultationFee === 0 ? 'FREE' : `₹${callback.consultationFee}`}
                    </p>
                  </div>

                  {callback.callbackFromBookingId && (
                    <p className="text-xs text-gray-500">
                      Follow-up from previous visit
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Callback Modal */}
      {showCreateModal && (
        <CreateCallbackModal
          completedBookings={completedBookings}
          doctorData={doctorData}
          onClose={() => setShowCreateModal(false)}
          onSaved={() => {
            setShowCreateModal(false);
            showToast('Callback scheduled successfully!', 'success');
            // Refresh callbacks list
            window.location.reload();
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
