'use client';

import { useEffect, useState } from 'react';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { X, User, Phone, Mail, Calendar, MapPin, FileText, Clock, AlertCircle, Activity } from 'lucide-react';

interface PatientDetailsModalProps {
  booking: any;
  onClose: () => void;
}

export default function PatientDetailsModal({ booking, onClose }: PatientDetailsModalProps) {
  const [loading, setLoading] = useState(true);
  const [patientData, setPatientData] = useState<any>(null);
  const [allBookings, setAllBookings] = useState<any[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);

  useEffect(() => {
    const fetchPatientDetails = async () => {
      try {
        // Fetch patient user data
        if (booking.userId) {
          const userDoc = await getDoc(doc(db, 'users', booking.userId));
          if (userDoc.exists()) {
            const userData = userDoc.data();
            // Handle address object
            if (userData.address && typeof userData.address === 'object') {
              userData.addressFormatted = `${userData.address.street || ''}, ${userData.address.city || ''}, ${userData.address.state || ''} ${userData.address.pincode || ''}`.trim();
            }
            setPatientData(userData);
          }
        }

        // Fetch all bookings for this patient
        const bookingsQuery = query(
          collection(db, 'bookings'),
          where('userId', '==', booking.userId)
        );
        const bookingsSnap = await getDocs(bookingsQuery);
        const bookingsData = bookingsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any[];
        setAllBookings(bookingsData);

        // Fetch all prescriptions
        const prescriptionsQuery = query(
          collection(db, 'summaries'),
          where('userId', '==', booking.userId)
        );
        const prescriptionsSnap = await getDocs(prescriptionsQuery);
        const prescriptionsData = prescriptionsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any[];
        setPrescriptions(prescriptionsData);
      } catch (error) {
        console.error('Error fetching patient details:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchPatientDetails();
  }, [booking.userId]);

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
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
        <div className="bg-[#1A1A1E] rounded-2xl p-8">
          <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 overflow-y-auto" onClick={onClose}>
      <div className="bg-[#1A1A1E] rounded-2xl p-6 md:p-8 max-w-5xl w-full max-h-[90vh] overflow-y-auto my-8" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-6 sticky top-0 bg-[#1A1A1E] pb-4 border-b border-white/10">
          <h2 className="text-2xl font-bold">Complete Patient Details</h2>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-lg transition">
            <X size={24} />
          </button>
        </div>

        {/* Patient Profile */}
        <div className="glass rounded-2xl p-6 mb-6">
          <div className="flex items-center gap-4 mb-6">
            {patientData?.profilePic ? (
              <img src={patientData.profilePic} alt="Patient" className="w-20 h-20 rounded-full object-cover border-2 border-primary" />
            ) : (
              <div className="w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center border-2 border-primary">
                <User className="text-primary" size={40} />
              </div>
            )}
            <div>
              <h3 className="text-2xl font-bold">{booking.patientName}</h3>
              <p className="text-gray-400">{booking.patientAge} years old</p>
              <div className="flex items-center gap-2 mt-2">
                <span className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded-lg text-sm">
                  Patient ID: {booking.userId?.slice(0, 8)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl">
              <Phone className="text-primary" size={20} />
              <div>
                <p className="text-xs text-gray-400">Phone</p>
                <p className="font-medium">{patientData?.phone || booking.userPhone || 'Not provided'}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl">
              <Mail className="text-primary" size={20} />
              <div>
                <p className="text-xs text-gray-400">Email</p>
                <p className="font-medium text-sm">{patientData?.email || 'Not provided'}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl">
              <MapPin className="text-primary" size={20} />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-400">Address</p>
                <p className="font-medium text-sm break-words">
                  {patientData?.addressFormatted || patientData?.address || 'Not provided'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl">
              <Activity className="text-primary" size={20} />
              <div>
                <p className="text-xs text-gray-400">Blood Group</p>
                <p className="font-medium">{patientData?.bloodGroup || 'Not provided'}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Current Appointment */}
        <div className="glass rounded-2xl p-6 mb-6">
          <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Calendar className="text-primary" size={24} />
            Current Appointment
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 bg-white/5 rounded-xl">
              <p className="text-sm text-gray-400 mb-1">Queue Number</p>
              <p className="text-2xl font-bold text-primary">#{booking.queueNumber}</p>
            </div>
            <div className="p-4 bg-white/5 rounded-xl">
              <p className="text-sm text-gray-400 mb-1">Status</p>
              <span className={`inline-block px-3 py-1 rounded-lg text-sm font-medium ${getStatusColor(booking.status)}`}>
                {booking.status}
              </span>
            </div>
            <div className="p-4 bg-white/5 rounded-xl">
              <p className="text-sm text-gray-400 mb-1">Consultation Fee</p>
              <p className="text-xl font-bold">₹{booking.consultationFee}</p>
            </div>
            <div className="p-4 bg-white/5 rounded-xl">
              <p className="text-sm text-gray-400 mb-1">Total Amount</p>
              <p className="text-xl font-bold">₹{booking.totalAmount}</p>
            </div>
          </div>

          <div className="mt-4 p-4 bg-red-500/10 rounded-xl border border-red-500/20">
            <div className="flex items-start gap-2">
              <AlertCircle className="text-red-400 flex-shrink-0 mt-1" size={20} />
              <div>
                <p className="font-semibold text-red-400 mb-1">Symptoms</p>
                <p className="text-gray-300">{booking.symptoms}</p>
              </div>
            </div>
          </div>

          {booking.existingConditions && (
            <div className="mt-4 p-4 bg-yellow-500/10 rounded-xl border border-yellow-500/20">
              <div className="flex items-start gap-2">
                <AlertCircle className="text-yellow-400 flex-shrink-0 mt-1" size={20} />
                <div>
                  <p className="font-semibold text-yellow-400 mb-1">Existing Conditions</p>
                  <p className="text-gray-300">{booking.existingConditions}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Visit History */}
        <div className="glass rounded-2xl p-6 mb-6">
          <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Clock className="text-primary" size={24} />
            Visit History ({allBookings.length} visits)
          </h3>
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {allBookings.length === 0 ? (
              <p className="text-gray-400 text-center py-4">No previous visits</p>
            ) : (
              allBookings.map((visit) => (
                <div key={visit.id} className="p-4 bg-white/5 rounded-xl flex items-center justify-between">
                  <div>
                    <p className="font-medium">{visit.appointmentDateStr || 'Date not available'}</p>
                    <p className="text-sm text-gray-400">{visit.symptoms?.slice(0, 60)}...</p>
                  </div>
                  <span className={`px-3 py-1 rounded-lg text-sm font-medium ${getStatusColor(visit.status)}`}>
                    {visit.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Prescription History */}
        <div className="glass rounded-2xl p-6">
          <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
            <FileText className="text-primary" size={24} />
            Prescription History ({prescriptions.length} prescriptions)
          </h3>
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {prescriptions.length === 0 ? (
              <p className="text-gray-400 text-center py-4">No prescriptions yet</p>
            ) : (
              prescriptions.map((prescription) => (
                <div key={prescription.id} className="p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="font-semibold">Dr. {prescription.doctorName}</p>
                      <p className="text-sm text-gray-400">
                        {prescription.createdAt?.toDate?.()?.toLocaleDateString() || 'Date not available'}
                      </p>
                    </div>
                    <span className="px-3 py-1 bg-primary/20 text-primary rounded-lg text-sm">
                      {prescription.prescriptionType || 'digital'}
                    </span>
                  </div>

                  {prescription.diagnosis && (
                    <div className="mb-3">
                      <p className="text-sm font-medium text-gray-400">Diagnosis:</p>
                      <p className="text-white">{prescription.diagnosis}</p>
                    </div>
                  )}

                  {prescription.medicines && prescription.medicines.length > 0 && (
                    <div className="mb-3">
                      <p className="text-sm font-medium text-gray-400 mb-2">Medicines:</p>
                      <div className="space-y-2">
                        {prescription.medicines.map((med: any, idx: number) => (
                          <div key={idx} className="p-2 bg-white/5 rounded text-sm">
                            <p className="font-medium">{med.name}</p>
                            <p className="text-gray-400 text-xs">
                              {med.dosage} · {med.frequency} · {med.duration}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {prescription.prescriptionImage && (
                    <div className="mt-3">
                      <img 
                        src={prescription.prescriptionImage} 
                        alt="Prescription" 
                        className="w-full rounded-lg border border-white/10 cursor-pointer hover:opacity-80 transition"
                        onClick={() => window.open(prescription.prescriptionImage, '_blank')}
                      />
                    </div>
                  )}

                  {prescription.advice && (
                    <div className="mt-3 p-3 bg-blue-500/10 rounded-lg border border-blue-500/20">
                      <p className="text-sm font-medium text-blue-400">Doctor's Advice:</p>
                      <p className="text-sm text-gray-300">{prescription.advice}</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
