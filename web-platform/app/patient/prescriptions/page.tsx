'use client';

import { useEffect, useState } from 'react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuthStore } from '@/lib/store';
import Navbar from '@/components/Navbar';
import PatientBottomNav from '@/components/PatientBottomNav';
import { FileText, Calendar, User, Download, Eye, Pill, Activity } from 'lucide-react';

export default function Prescriptions() {
  const { user } = useAuthStore();
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPrescription, setSelectedPrescription] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    if (user?.uid) {
      fetchPrescriptions();
    }
  }, [user?.uid]);

  const fetchPrescriptions = async () => {
    try {
      const q = query(
        collection(db, 'summaries'),
        where('userId', '==', user?.uid),
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);
      setPrescriptions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any[]);
    } catch (error) {
      console.error('Error fetching prescriptions:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="min-h-screen pb-20 lg:pb-0">
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <h1 className="text-3xl font-bold mb-8">My Prescriptions</h1>

          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-primary mx-auto"></div>
            </div>
          ) : prescriptions.length === 0 ? (
            <div className="glass rounded-2xl p-12 text-center">
              <FileText className="mx-auto mb-4 text-gray-600" size={64} />
              <p className="text-gray-400 text-lg">No prescriptions yet</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {prescriptions.map((prescription) => (
                <div 
                  key={prescription.id} 
                  className="glass rounded-2xl p-6 hover:glow transition cursor-pointer"
                  onClick={() => {
                    setSelectedPrescription(prescription);
                    setShowModal(true);
                  }}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center">
                      <FileText className="text-primary" size={24} />
                    </div>
                    <span className="px-3 py-1 bg-primary/20 text-primary rounded-lg text-xs font-medium">
                      {prescription.prescriptionType || 'digital'}
                    </span>
                  </div>

                  <h3 className="font-bold text-lg mb-2">Dr. {prescription.doctorName}</h3>
                  <p className="text-sm text-gray-400 mb-4">{prescription.doctorSpecialty}</p>

                  <div className="flex items-center gap-2 text-sm text-gray-400 mb-4">
                    <Calendar size={14} />
                    <span>
                      {prescription.createdAt?.toDate?.()?.toLocaleDateString() || 'Date not available'}
                    </span>
                  </div>

                  {prescription.diagnosis && (
                    <div className="p-3 bg-white/5 rounded-lg mb-3">
                      <p className="text-xs text-gray-400 mb-1">Diagnosis</p>
                      <p className="text-sm line-clamp-2">{prescription.diagnosis}</p>
                    </div>
                  )}

                  {prescription.medicines && prescription.medicines.length > 0 && (
                    <div className="flex items-center gap-2 text-sm">
                      <Pill className="text-primary" size={14} />
                      <span>{prescription.medicines.length} medicines prescribed</span>
                    </div>
                  )}

                  <button className="w-full mt-4 bg-primary/20 text-primary py-2 rounded-xl font-semibold hover:bg-primary/30 transition">
                    View Details
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Prescription Details Modal */}
          {showModal && selectedPrescription && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => setShowModal(false)}>
              <div className="bg-[#1A1A1E] rounded-2xl p-6 md:p-8 max-w-4xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-bold">Prescription Details</h2>
                  <button onClick={() => setShowModal(false)} className="p-2 hover:bg-white/10 rounded-lg transition">
                    ✕
                  </button>
                </div>

                {/* Doctor Info */}
                <div className="flex items-center gap-4 mb-6 p-4 bg-white/5 rounded-xl">
                  <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center">
                    <User className="text-primary" size={32} />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">Dr. {selectedPrescription.doctorName}</h3>
                    <p className="text-gray-400">{selectedPrescription.doctorSpecialty}</p>
                    <p className="text-sm text-gray-500">
                      {selectedPrescription.createdAt?.toDate?.()?.toLocaleDateString()}
                    </p>
                  </div>
                </div>

                {/* Patient Info */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="p-4 bg-white/5 rounded-xl">
                    <p className="text-sm text-gray-400 mb-1">Patient Name</p>
                    <p className="font-bold">{selectedPrescription.patientName}</p>
                  </div>
                  <div className="p-4 bg-white/5 rounded-xl">
                    <p className="text-sm text-gray-400 mb-1">Age</p>
                    <p className="font-bold">{selectedPrescription.patientAge} years</p>
                  </div>
                </div>

                {/* Diagnosis */}
                {selectedPrescription.diagnosis && (
                  <div className="mb-6">
                    <h4 className="font-semibold mb-2">Diagnosis</h4>
                    <div className="p-4 bg-blue-500/10 rounded-xl border border-blue-500/20">
                      <p className="text-gray-300">{selectedPrescription.diagnosis}</p>
                    </div>
                  </div>
                )}

                {/* Medicines */}
                {selectedPrescription.medicines && selectedPrescription.medicines.length > 0 && (
                  <div className="mb-6">
                    <h4 className="font-semibold mb-3 flex items-center gap-2">
                      <Pill className="text-primary" size={20} />
                      Medicines ({selectedPrescription.medicines.length})
                    </h4>
                    <div className="space-y-3">
                      {selectedPrescription.medicines.map((med: any, idx: number) => (
                        <div key={idx} className="p-4 bg-white/5 rounded-xl">
                          <p className="font-bold mb-2">{med.name}</p>
                          <div className="grid grid-cols-2 gap-2 text-sm">
                            <div>
                              <span className="text-gray-400">Dosage:</span> {med.dosage}
                            </div>
                            <div>
                              <span className="text-gray-400">Frequency:</span> {med.frequency}
                            </div>
                            <div>
                              <span className="text-gray-400">Duration:</span> {med.duration}
                            </div>
                            <div>
                              <span className="text-gray-400">Instructions:</span> {med.instructions}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Lab Tests */}
                {selectedPrescription.labTests && selectedPrescription.labTests.length > 0 && (
                  <div className="mb-6">
                    <h4 className="font-semibold mb-2">Lab Tests</h4>
                    <div className="p-4 bg-yellow-500/10 rounded-xl border border-yellow-500/20">
                      <ul className="list-disc list-inside space-y-1">
                        {selectedPrescription.labTests.map((test: string, idx: number) => (
                          <li key={idx} className="text-gray-300">{test}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* Doctor's Advice */}
                {selectedPrescription.advice && (
                  <div className="mb-6">
                    <h4 className="font-semibold mb-2">Doctor's Advice</h4>
                    <div className="p-4 bg-green-500/10 rounded-xl border border-green-500/20">
                      <p className="text-gray-300">{selectedPrescription.advice}</p>
                    </div>
                  </div>
                )}

                {/* Handwritten Prescription Image */}
                {selectedPrescription.prescriptionImage && (
                  <div className="mb-6">
                    <h4 className="font-semibold mb-2">Prescription Image</h4>
                    <img 
                      src={selectedPrescription.prescriptionImage} 
                      alt="Prescription" 
                      className="w-full rounded-xl border border-white/10 cursor-pointer hover:opacity-80 transition"
                      onClick={() => window.open(selectedPrescription.prescriptionImage, '_blank')}
                      onError={(e) => {
                        console.error('Image load error:', selectedPrescription.prescriptionImage);
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                )}

                {selectedPrescription.prescriptionPdf && (
                  <div className="mb-6">
                    <a 
                      href={selectedPrescription.prescriptionPdf}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 p-4 bg-primary/20 text-primary rounded-xl hover:bg-primary/30 transition"
                    >
                      <FileText size={20} />
                      <span>Download Prescription PDF</span>
                    </a>
                  </div>
                )}

                {/* Follow Up */}
                {selectedPrescription.followUpDate && (
                  <div className="p-4 bg-primary/10 rounded-xl border border-primary/20">
                    <p className="font-semibold text-primary mb-1">Follow-up Required</p>
                    <p className="text-sm text-gray-300">
                      {selectedPrescription.followUpDate}
                      {selectedPrescription.followUpNotes && ` - ${selectedPrescription.followUpNotes}`}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      <PatientBottomNav />
    </>
  );
}
