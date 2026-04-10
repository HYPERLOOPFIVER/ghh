'use client';

import { useEffect, useState } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuthStore } from '@/lib/store';
import { Search, User, Calendar, Phone, FileText } from 'lucide-react';
import PatientDetailsModal from '@/components/PatientDetailsModal';

interface Patient {
  id: string;
  patientName: string;
  patientAge: number;
  userPhone?: string;
  symptoms: string;
  appointmentDate: any;
  status: string;
}

export default function Patients() {
  const { user } = useAuthStore();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    if (!user?.uid) return;

    const fetchPatients = async () => {
      const q = query(
        collection(db, 'bookings'),
        where('doctorId', '==', user.uid)
      );
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Patient[];
      
      // Group by patient name to get unique patients
      const uniquePatients = data.reduce((acc, curr) => {
        const existing = acc.find(p => p.patientName === curr.patientName);
        if (!existing) {
          acc.push(curr);
        }
        return acc;
      }, [] as Patient[]);
      
      setPatients(uniquePatients);
      setLoading(false);
    };

    fetchPatients();
  }, [user?.uid]);

  const filteredPatients = patients.filter(p =>
    p.patientName?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 md:p-8">
      <h1 className="text-3xl md:text-4xl font-bold mb-8">My Patients</h1>

      {/* Search Bar */}
      <div className="glass rounded-2xl p-4 md:p-6 mb-8">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search patients by name..."
            className="w-full bg-white/5 border border-white/10 rounded-xl pl-12 pr-4 py-3 focus:outline-none focus:border-primary transition"
          />
        </div>
      </div>

      {/* Patients Grid */}
      {filteredPatients.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center">
          <User className="mx-auto mb-4 text-gray-600" size={64} />
          <p className="text-gray-400 text-lg">No patients found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {filteredPatients.map((patient) => (
            <div key={patient.id} className="glass rounded-2xl p-6 hover:glow transition">
              <div className="flex items-start justify-between mb-4">
                <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center">
                  <span className="text-2xl font-bold text-primary">
                    {patient.patientName?.charAt(0) || 'P'}
                  </span>
                </div>
                <span className={`px-3 py-1 rounded-lg text-xs font-medium ${
                  patient.status === 'completed' ? 'bg-purple-500/20 text-purple-400' :
                  patient.status === 'confirmed' ? 'bg-green-500/20 text-green-400' :
                  'bg-yellow-500/20 text-yellow-400'
                }`}>
                  {patient.status}
                </span>
              </div>

              <h3 className="text-xl font-bold mb-2">{patient.patientName}</h3>
              
              <div className="space-y-2 text-sm text-gray-400">
                <div className="flex items-center gap-2">
                  <User size={14} />
                  <span>{patient.patientAge} years old</span>
                </div>
                
                {patient.userPhone && (
                  <div className="flex items-center gap-2">
                    <Phone size={14} />
                    <span>{patient.userPhone}</span>
                  </div>
                )}
                
                <div className="flex items-start gap-2">
                  <FileText size={14} className="mt-0.5 flex-shrink-0" />
                  <span className="line-clamp-2">{patient.symptoms}</span>
                </div>
              </div>

              <button className="w-full mt-4 bg-primary text-black font-semibold py-2 rounded-xl hover:opacity-90 transition"
                onClick={() => {
                  setSelectedPatient(patient);
                  setShowDetails(true);
                }}
              >
                View Full Details
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Patient Details Modal */}
      {showDetails && selectedPatient && (
        <PatientDetailsModal
          booking={selectedPatient}
          onClose={() => setShowDetails(false)}
        />
      )}
    </div>
  );
}
