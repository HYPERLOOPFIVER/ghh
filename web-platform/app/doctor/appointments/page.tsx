'use client';

import { useEffect, useState } from 'react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuthStore } from '@/lib/store';
import { Calendar, Clock, User, AlertCircle } from 'lucide-react';
import PatientDetailsModal from '@/components/PatientDetailsModal';

interface Appointment {
  id: string;
  patientName: string;
  patientAge: number;
  symptoms: string;
  appointmentDate: any;
  queueNumber: number;
  status: string;
  totalAmount: number;
}

export default function Appointments() {
  const { user } = useAuthStore();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'today' | 'upcoming' | 'past'>('all');
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    if (!user?.uid) return;

    const fetchAppointments = async () => {
      const q = query(
        collection(db, 'bookings'),
        where('doctorId', '==', user.uid),
        orderBy('appointmentDate', 'desc')
      );
      const snapshot = await getDocs(q);
      setAppointments(snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Appointment[]);
      setLoading(false);
    };

    fetchAppointments();
  }, [user?.uid]);

  const today = new Date().toDateString();
  
  const filtered = appointments.filter(apt => {
    const aptDate = new Date(apt.appointmentDate?.seconds * 1000);
    
    if (filter === 'today') {
      return aptDate.toDateString() === today;
    }
    if (filter === 'upcoming') {
      return aptDate > new Date();
    }
    if (filter === 'past') {
      return aptDate < new Date();
    }
    return true;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 md:p-8">
      <h1 className="text-3xl md:text-4xl font-bold mb-8">Appointments</h1>

      {/* Filter Tabs */}
      <div className="flex gap-4 mb-6 overflow-x-auto pb-2">
        {[
          { key: 'all', label: 'All' },
          { key: 'today', label: 'Today' },
          { key: 'upcoming', label: 'Upcoming' },
          { key: 'past', label: 'Past' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key as any)}
            className={`px-6 py-3 rounded-xl font-medium transition whitespace-nowrap ${
              filter === tab.key
                ? 'bg-primary text-black'
                : 'glass hover:bg-white/10'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Appointments List */}
      {filtered.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center">
          <Calendar className="mx-auto mb-4 text-gray-600" size={64} />
          <p className="text-gray-400 text-lg">No {filter !== 'all' ? filter : ''} appointments</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((appointment) => (
            <div 
              key={appointment.id} 
              className="glass rounded-2xl p-6 hover:glow transition cursor-pointer"
              onClick={() => {
                setSelectedAppointment(appointment);
                setShowDetails(true);
              }}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-4 flex-1">
                  <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center flex-shrink-0">
                    <User className="text-primary" size={24} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-xl font-bold">{appointment.patientName}</h3>
                    <div className="flex flex-wrap items-center gap-3 text-sm text-gray-400 mt-2">
                      <div className="flex items-center gap-1">
                        <Calendar size={14} />
                        <span>{new Date(appointment.appointmentDate?.seconds * 1000).toLocaleDateString()}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Clock size={14} />
                        <span>Queue #{appointment.queueNumber}</span>
                      </div>
                      <span>{appointment.patientAge} years</span>
                    </div>
                    <div className="flex items-start gap-2 mt-3">
                      <AlertCircle size={14} className="text-red-400 mt-0.5 flex-shrink-0" />
                      <p className="text-sm text-gray-400 line-clamp-2">{appointment.symptoms}</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2">
                  <span className={`px-4 py-2 rounded-lg text-sm font-medium ${
                    appointment.status === 'completed' ? 'bg-purple-500/20 text-purple-400' :
                    appointment.status === 'confirmed' ? 'bg-green-500/20 text-green-400' :
                    appointment.status === 'pending' ? 'bg-yellow-500/20 text-yellow-400' :
                    'bg-red-500/20 text-red-400'
                  }`}>
                    {appointment.status}
                  </span>
                  <span className="text-lg font-bold text-primary">₹{appointment.totalAmount}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Patient Details Modal */}
      {showDetails && selectedAppointment && (
        <PatientDetailsModal
          booking={selectedAppointment}
          onClose={() => setShowDetails(false)}
        />
      )}
    </div>
  );
}
