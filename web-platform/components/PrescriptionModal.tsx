'use client';

import { useState, useEffect } from 'react';
import { addDoc, collection, updateDoc, doc, Timestamp, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { X, FileText, Camera, Plus, Trash2 } from 'lucide-react';

interface Medicine {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

const CLOUDINARY_CLOUD_NAME = 'dwnsgport';
const CLOUDINARY_UPLOAD_PRESET = 'PRESCRIPTIONS';

export default function PrescriptionModal({ 
  booking, 
  doctorData, 
  onClose, 
  onSaved 
}: { 
  booking: any; 
  doctorData: any; 
  onClose: () => void; 
  onSaved: () => void;
}) {
  const [step, setStep] = useState<'type' | 'digital' | 'handwritten'>('type');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [storeMedicines, setStoreMedicines] = useState<any[]>([]);
  const [loadingStore, setLoadingStore] = useState(true);

  // Digital prescription state
  const [diagnosis, setDiagnosis] = useState('');
  const [existingConditions, setExistingConditions] = useState('');
  const [medicines, setMedicines] = useState<Medicine[]>([{
    name: '', dosage: '', frequency: '', duration: '', instructions: ''
  }]);
  const [labTests, setLabTests] = useState('');
  const [advice, setAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpNotes, setFollowUpNotes] = useState('');

  // Handwritten prescription state
  const [prescriptionImage, setPrescriptionImage] = useState<string | null>(null);

  // Fetch doctor's store medicines
  useEffect(() => {
    const fetchStoreMedicines = async () => {
      if (!doctorData?.uid) return;
      
      try {
        // Get doctor's shop
        const shopQuery = query(collection(db, 'shops'), where('doctorId', '==', doctorData.uid));
        const shopSnap = await getDocs(shopQuery);
        
        if (!shopSnap.empty) {
          const shopId = shopSnap.docs[0].data().shopId;
          
          // Get medicines from shop
          const medQuery = query(collection(db, 'products'), where('shopId', '==', shopId));
          const medSnap = await getDocs(medQuery);
          const meds = medSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any[];
          setStoreMedicines(meds);
        }
      } catch (error) {
        console.error('Error fetching store medicines:', error);
      } finally {
        setLoadingStore(false);
      }
    };

    fetchStoreMedicines();
  }, [doctorData?.uid]);

  const addMedicine = () => {
    setMedicines([...medicines, { name: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
  };

  const removeMedicine = (index: number) => {
    setMedicines(medicines.filter((_, i) => i !== index));
  };

  const updateMedicine = (index: number, field: keyof Medicine, value: string) => {
    const updated = [...medicines];
    updated[index][field] = value;
    setMedicines(updated);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
      formData.append('folder', 'prescriptions');

      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
        { method: 'POST', body: formData }
      );

      const data = await response.json();
      if (data.secure_url) {
        setPrescriptionImage(data.secure_url);
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const saveDigitalPrescription = async () => {
    if (!diagnosis.trim()) {
      alert('Please enter a diagnosis');
      return;
    }

    const validMedicines = medicines.filter(m => m.name.trim());
    if (validMedicines.length === 0) {
      alert('Please add at least one medicine');
      return;
    }

    setSaving(true);
    try {
      await addDoc(collection(db, 'summaries'), {
        bookingId: booking.id,
        doctorId: doctorData?.uid || '',
        doctorName: doctorData?.name || '',
        doctorSpecialty: doctorData?.specialty || 'General',
        userId: booking.userId,
        userName: booking.userName || '',
        patientName: booking.patientName,
        patientAge: booking.patientAge,
        appointmentDate: booking.appointmentDate,
        appointmentDateStr: booking.appointmentDateStr,
        symptoms: booking.symptoms,
        existingConditions,
        diagnosis: diagnosis.trim(),
        medicines: validMedicines,
        labTests: labTests.split(',').map(t => t.trim()).filter(Boolean),
        advice: advice.trim(),
        followUpDate: followUpDate.trim(),
        followUpNotes: followUpNotes.trim(),
        prescriptionType: 'digital',
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });

      await updateDoc(doc(db, 'bookings', booking.id), {
        status: 'completed',
        prescriptionWritten: true,
        completedAt: Timestamp.now(),
      });

      onSaved();
      onClose();
    } catch (error) {
      console.error('Error saving prescription:', error);
      alert('Failed to save prescription');
    } finally {
      setSaving(false);
    }
  };

  const saveHandwrittenPrescription = async () => {
    if (!prescriptionImage) {
      alert('Please upload a prescription image');
      return;
    }

    setSaving(true);
    try {
      await addDoc(collection(db, 'summaries'), {
        bookingId: booking.id,
        doctorId: doctorData?.uid || '',
        doctorName: doctorData?.name || '',
        doctorSpecialty: doctorData?.specialty || 'General',
        patientId: booking.userId,
        userId: booking.userId,
        userName: booking.userName || '',
        patientName: booking.patientName,
        patientAge: booking.patientAge,
        appointmentDate: booking.appointmentDate,
        appointmentDateStr: booking.appointmentDateStr,
        symptoms: booking.symptoms,
        prescriptionImage: prescriptionImage,
        prescriptionPdf: prescriptionImage.replace(/\.[^/.]+$/, '.pdf'),
        prescriptionType: 'handwritten',
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });

      await updateDoc(doc(db, 'bookings', booking.id), {
        status: 'completed',
        prescriptionWritten: true,
        prescriptionUrl: prescriptionImage,
        completedAt: Timestamp.now(),
      });

      onSaved();
      onClose();
    } catch (error) {
      console.error('Error saving prescription:', error);
      alert('Failed to save prescription');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div className="bg-[#1A1A1E] rounded-2xl p-6 md:p-8 max-w-4xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold">Write Prescription</h2>
            <p className="text-gray-400">{booking.patientName} · Queue #{booking.queueNumber}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-lg transition">
            <X size={24} />
          </button>
        </div>

        {/* Type Selection */}
        {step === 'type' && (
          <div className="space-y-4">
            <button
              onClick={() => setStep('digital')}
              className="w-full p-6 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 hover:border-primary/50 transition text-left"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center">
                  <FileText className="text-primary" size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-lg">Digital Prescription</h3>
                  <p className="text-sm text-gray-400">Type diagnosis, medicines & follow-up notes</p>
                </div>
              </div>
            </button>

            <button
              onClick={() => setStep('handwritten')}
              className="w-full p-6 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 hover:border-primary/50 transition text-left"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-yellow-500/20 rounded-xl flex items-center justify-center">
                  <Camera className="text-yellow-400" size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-lg">Scan Handwritten</h3>
                  <p className="text-sm text-gray-400">Upload photo of paper prescription</p>
                </div>
              </div>
            </button>
          </div>
        )}

        {/* Digital Prescription Form */}
        {step === 'digital' && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium mb-2">Existing Conditions / Allergies</label>
              <textarea
                value={existingConditions}
                onChange={(e) => setExistingConditions(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition min-h-[80px]"
                placeholder="Diabetes, hypertension, allergies..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Diagnosis *</label>
              <textarea
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition min-h-[80px]"
                placeholder="Primary diagnosis..."
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="text-sm font-medium">Medicines *</label>
                <button
                  onClick={addMedicine}
                  className="flex items-center gap-2 px-4 py-2 bg-primary/20 text-primary rounded-lg hover:bg-primary/30 transition text-sm"
                >
                  <Plus size={16} />
                  Add Medicine
                </button>
              </div>

              {medicines.map((med, index) => (
                <div key={index} className="mb-4 p-4 bg-white/5 rounded-xl border border-white/10">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-medium">Medicine #{index + 1}</span>
                    {medicines.length > 1 && (
                      <button onClick={() => removeMedicine(index)} className="text-red-400 hover:text-red-300">
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="relative">
                      <input
                        type="text"
                        value={med.name}
                        onChange={(e) => updateMedicine(index, 'name', e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 focus:outline-none focus:border-primary transition"
                        placeholder="Medicine name"
                        list={`medicines-${index}`}
                      />
                      {!loadingStore && storeMedicines.length > 0 && (
                        <datalist id={`medicines-${index}`}>
                          {storeMedicines.map((storeMed) => (
                            <option key={storeMed.id} value={storeMed.name}>
                              {storeMed.name} - ₹{(storeMed.price * 1.12).toFixed(2)} (incl. GST)
                            </option>
                          ))}
                        </datalist>
                      )}
                      {storeMedicines.length > 0 && (
                        <p className="text-xs text-gray-500 mt-1">💡 Start typing to see medicines from your store</p>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={med.dosage}
                        onChange={(e) => updateMedicine(index, 'dosage', e.target.value)}
                        className="bg-white/5 border border-white/10 rounded-lg px-4 py-2 focus:outline-none focus:border-primary transition"
                        placeholder="Dosage (500mg)"
                      />
                      <input
                        type="text"
                        value={med.frequency}
                        onChange={(e) => updateMedicine(index, 'frequency', e.target.value)}
                        className="bg-white/5 border border-white/10 rounded-lg px-4 py-2 focus:outline-none focus:border-primary transition"
                        placeholder="Frequency (1-0-1)"
                      />
                    </div>
                    <input
                      type="text"
                      value={med.duration}
                      onChange={(e) => updateMedicine(index, 'duration', e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 focus:outline-none focus:border-primary transition"
                      placeholder="Duration (5 days)"
                    />
                    <input
                      type="text"
                      value={med.instructions}
                      onChange={(e) => updateMedicine(index, 'instructions', e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 focus:outline-none focus:border-primary transition"
                      placeholder="Instructions (After meals)"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Lab Tests (comma separated)</label>
              <input
                type="text"
                value={labTests}
                onChange={(e) => setLabTests(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition"
                placeholder="CBC, Blood Sugar, X-Ray..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Doctor's Advice</label>
              <textarea
                value={advice}
                onChange={(e) => setAdvice(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition min-h-[80px]"
                placeholder="Rest, diet, precautions..."
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Follow Up Date</label>
                <input
                  type="text"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition"
                  placeholder="After 7 days"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Follow Up Notes</label>
                <input
                  type="text"
                  value={followUpNotes}
                  onChange={(e) => setFollowUpNotes(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition"
                  placeholder="Instructions..."
                />
              </div>
            </div>

            <div className="flex gap-4">
              <button
                onClick={() => setStep('type')}
                className="flex-1 px-6 py-3 bg-white/10 rounded-xl hover:bg-white/20 transition font-semibold"
              >
                Back
              </button>
              <button
                onClick={saveDigitalPrescription}
                disabled={saving}
                className="flex-1 px-6 py-3 bg-primary text-black rounded-xl hover:opacity-90 transition font-semibold disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Prescription'}
              </button>
            </div>
          </div>
        )}

        {/* Handwritten Prescription Upload */}
        {step === 'handwritten' && (
          <div className="space-y-6">
            <div className="border-2 border-dashed border-white/20 rounded-xl p-8 text-center">
              {prescriptionImage ? (
                <div className="space-y-4">
                  <img src={prescriptionImage} alt="Prescription" className="max-h-96 mx-auto rounded-lg" />
                  <button
                    onClick={() => setPrescriptionImage(null)}
                    className="text-red-400 hover:text-red-300 text-sm"
                  >
                    Remove Image
                  </button>
                </div>
              ) : (
                <div>
                  <Camera className="mx-auto mb-4 text-gray-600" size={64} />
                  <p className="text-gray-400 mb-4">Upload prescription image</p>
                  <label className="inline-block px-6 py-3 bg-primary text-black rounded-xl hover:opacity-90 transition font-semibold cursor-pointer">
                    {uploading ? 'Uploading...' : 'Choose Image'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                      disabled={uploading}
                    />
                  </label>
                </div>
              )}
            </div>

            <div className="flex gap-4">
              <button
                onClick={() => setStep('type')}
                className="flex-1 px-6 py-3 bg-white/10 rounded-xl hover:bg-white/20 transition font-semibold"
              >
                Back
              </button>
              <button
                onClick={saveHandwrittenPrescription}
                disabled={saving || !prescriptionImage}
                className="flex-1 px-6 py-3 bg-primary text-black rounded-xl hover:opacity-90 transition font-semibold disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Prescription'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
