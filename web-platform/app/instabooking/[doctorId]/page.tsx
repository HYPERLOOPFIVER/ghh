'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { doc, getDoc, collection, query, where, getDocs, addDoc, Timestamp } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { 
  User, MapPin, Award, Clock, DollarSign, Calendar, 
  Phone, Mail, AlertCircle, CheckCircle, Stethoscope, Star
} from 'lucide-react';

export default function InstaBooking() {
  const params = useParams();
  const router = useRouter();
  const doctorId = params.doctorId as string;

  const [step, setStep] = useState<'profile' | 'booking' | 'payment'>('profile');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  // Doctor data
  const [doctorData, setDoctorData] = useState<any>(null);
  const [liveQueue, setLiveQueue] = useState(0);
  const [todayBookings, setTodayBookings] = useState<any[]>([]);
  const [isAvailableToday, setIsAvailableToday] = useState(false);
  const [todayDay, setTodayDay] = useState('');

  // Booking form
  const [patientName, setPatientName] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [existingConditions, setExistingConditions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');

  useEffect(() => {
    const fetchDoctorData = async () => {
      try {
        const docSnap = await getDoc(doc(db, 'doctors', doctorId));
        if (docSnap.exists()) {
          const doctor = { uid: doctorId, ...docSnap.data() };
          setDoctorData(doctor);
          
          // Check availability
          const today = new Date();
          const dayName = today.toLocaleDateString('en-US', { weekday: 'long' });
          setTodayDay(dayName);
          
          const available = isDoctorAvailable(doctor, dayName);
          setIsAvailableToday(available);
          
          // Fetch today's bookings for live queue
          const todayStr = today.toISOString().split('T')[0];
          const bookingsQuery = query(
            collection(db, 'bookings'),
            where('doctorId', '==', doctorId),
            where('appointmentDateStr', '==', todayStr)
          );
          const bookingsSnap = await getDocs(bookingsQuery);
          const bookings = bookingsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any[];
          setTodayBookings(bookings);
          
          // Calculate live queue (confirmed + pending)
          const queueCount = bookings.filter(
            (b: any) => b.status === 'confirmed' || b.status === 'pending'
          ).length;
          setLiveQueue(queueCount);
        } else {
          alert('Doctor not found');
        }
      } catch (error) {
        console.error('Error fetching doctor:', error);
      } finally {
        setLoading(false);
      }
    };

    if (doctorId) {
      fetchDoctorData();
    }
  }, [doctorId]);

  const isDoctorAvailable = (doctor: any, dayName: string) => {
    if (!doctor) return false;
    
    // Check if doctor has workingDays array
    if (doctor.workingDays && Array.isArray(doctor.workingDays)) {
      return doctor.workingDays.includes(dayName);
    }
    
    // Check individual day flags
    const dayMap: any = {
      'Monday': doctor.monday,
      'Tuesday': doctor.tuesday,
      'Wednesday': doctor.wednesday,
      'Thursday': doctor.thursday,
      'Friday': doctor.friday,
      'Saturday': doctor.saturday,
      'Sunday': doctor.sunday,
    };
    
    return dayMap[dayName] === true;
  };

  const handleBookingSubmit = async () => {
    if (!patientName.trim() || !patientAge || !patientPhone.trim() || !symptoms.trim()) {
      alert('Please fill all required fields');
      return;
    }

    if (!paymentMethod) {
      alert('Please select a payment method');
      return;
    }

    setSubmitting(true);
    try {
      let userId = '';
      
      // Check if user is already logged in
      const currentUser = auth.currentUser;
      
      if (currentUser) {
        // User is logged in, use their account
        userId = currentUser.uid;
      } else {
        // User not logged in, create account automatically
        const randomEmail = `patient_${patientPhone}@zeyphrahealth.com`;
        const randomPassword = `${patientPhone}_${Date.now()}`;
        
        try {
          // Try to create new account
          const userCredential = await createUserWithEmailAndPassword(auth, randomEmail, randomPassword);
          userId = userCredential.user.uid;
          
          // Create user document
          await addDoc(collection(db, 'users'), {
            uid: userId,
            email: randomEmail,
            name: patientName.trim(),
            phone: patientPhone.trim(),
            role: 'patient',
            isInstantBookingUser: true,
            createdAt: Timestamp.now(),
          });
        } catch (authError: any) {
          if (authError.code === 'auth/email-already-in-use') {
            // Account exists, sign in
            const userCredential = await signInWithEmailAndPassword(auth, randomEmail, randomPassword);
            userId = userCredential.user.uid;
          } else {
            throw authError;
          }
        }
      }

      // Create booking
      const consultationFee = doctorData?.fees || doctorData?.consultationFee || 699;
      const extraCharge = 25;
      const totalAmount = consultationFee + extraCharge;
      
      const today = new Date();
      const queueNumber = liveQueue + 1;

      await addDoc(collection(db, 'bookings'), {
        doctorId: doctorData.uid,
        doctorName: doctorData.name,
        doctorSpecialty: doctorData.specialization || doctorData.specialty || 'General',
        userId: userId,
        userName: patientName.trim(),
        userPhone: patientPhone.trim(),
        patientName: patientName.trim(),
        patientAge: parseInt(patientAge),
        symptoms: symptoms.trim(),
        existingConditions: existingConditions.trim(),
        appointmentDate: Timestamp.fromDate(today),
        appointmentDateStr: today.toISOString().split('T')[0],
        appointmentDay: today.toLocaleDateString('en-US', { weekday: 'long' }),
        queueNumber: queueNumber,
        paymentMethod: paymentMethod,
        consultationFee: consultationFee,
        extraCharge: extraCharge,
        totalAmount: totalAmount,
        paymentStatus: 'pending',
        status: 'pending',
        isInstantBooking: true,
        createdAt: Timestamp.now(),
      });

      // Redirect to patient home
      router.push('/patient/home');
    } catch (error: any) {
      console.error('Booking error:', error);
      alert('Failed to complete booking. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#0F110B]">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!doctorData) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#0F110B] p-4">
        <div className="glass rounded-2xl p-8 text-center max-w-md">
          <AlertCircle className="mx-auto mb-4 text-red-400" size={64} />
          <h2 className="text-2xl font-bold mb-2">Doctor Not Found</h2>
          <p className="text-gray-400">The QR code you scanned is invalid or expired.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0F110B] text-white">
      {/* Header */}
      <div className="bg-[#131315] border-b border-white/10 p-4">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-2xl font-bold text-primary">Zeyphra Health</h1>
          <p className="text-sm text-gray-400">Instant Appointment Booking</p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4 md:p-8">
        {/* Progress Steps */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {[
            { key: 'profile', label: 'Doctor' },
            { key: 'booking', label: 'Details' },
            { key: 'payment', label: 'Payment' },
          ].map((s, idx) => (
            <div key={s.key} className="flex items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                step === s.key ? 'bg-primary text-black' : 
                ['profile', 'booking'].indexOf(step) > idx ? 'bg-green-500 text-white' :
                'bg-white/10 text-gray-400'
              }`}>
                {['profile', 'booking'].indexOf(step) > idx ? '✓' : idx + 1}
              </div>
              <span className="text-xs ml-2 hidden md:inline">{s.label}</span>
              {idx < 2 && <div className="w-8 h-0.5 bg-white/10 mx-2"></div>}
            </div>
          ))}
        </div>

        {/* Step 1: Doctor Profile */}
        {step === 'profile' && (
          <div className="space-y-6">
            {/* Doctor Card */}
            <div className="glass rounded-2xl p-6 md:p-8">
              <div className="flex flex-col md:flex-row items-center gap-6 mb-6">
                {doctorData.profilePic ? (
                  <img 
                    src={doctorData.profilePic} 
                    alt={doctorData.name}
                    className="w-24 h-24 rounded-full object-cover border-4 border-primary"
                  />
                ) : (
                  <div className="w-24 h-24 bg-primary/20 rounded-full flex items-center justify-center border-4 border-primary">
                    <User className="text-primary" size={48} />
                  </div>
                )}
                <div className="text-center md:text-left flex-1">
                  <h2 className="text-3xl font-bold mb-2">Dr. {doctorData.name}</h2>
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mb-3">
                    <span className="px-3 py-1 bg-primary/20 text-primary rounded-lg text-sm font-medium flex items-center gap-1">
                      <Stethoscope size={14} />
                      {doctorData.specialization || doctorData.specialty || 'General Physician'}
                    </span>
                    <span className="px-3 py-1 bg-green-500/20 text-green-400 rounded-lg text-sm font-medium flex items-center gap-1">
                      <CheckCircle size={14} />
                      Verified
                    </span>
                  </div>
                  <div className="flex items-center justify-center md:justify-start gap-1 text-yellow-400">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star key={star} size={16} fill="currentColor" />
                    ))}
                    <span className="text-gray-400 text-sm ml-2">(4.9/5)</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className="p-4 bg-white/5 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <Award className="text-primary" size={20} />
                    <span className="text-sm text-gray-400">Experience</span>
                  </div>
                  <p className="text-xl font-bold">{doctorData.experience || 5}+ Years</p>
                </div>

                <div className="p-4 bg-white/5 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <DollarSign className="text-primary" size={20} />
                    <span className="text-sm text-gray-400">Consultation Fee</span>
                  </div>
                  <p className="text-xl font-bold text-primary">₹{doctorData.fees || doctorData.consultationFee || 699}</p>
                </div>

                <div className="p-4 bg-white/5 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <Clock className="text-primary" size={20} />
                    <span className="text-sm text-gray-400">Live Queue</span>
                  </div>
                  <p className="text-xl font-bold text-yellow-400">{liveQueue} Patients</p>
                </div>
              </div>

              {/* Availability Status */}
              <div className={`p-4 rounded-xl border-2 mb-6 ${
                isAvailableToday 
                  ? 'bg-green-500/10 border-green-500/50' 
                  : 'bg-red-500/10 border-red-500/50'
              }`}>
                <div className="flex items-center gap-3">
                  <Clock className={isAvailableToday ? 'text-green-400' : 'text-red-400'} size={24} />
                  <div className="flex-1">
                    <p className={`font-bold ${isAvailableToday ? 'text-green-400' : 'text-red-400'}`}>
                      {isAvailableToday ? `✓ Available Today (${todayDay})` : `✗ Not Available Today (${todayDay})`}
                    </p>
                    <p className="text-sm text-gray-400 mt-1">
                      {isAvailableToday 
                        ? 'You can book an appointment for today' 
                        : 'Doctor is not available on this day'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Working Days */}
              {(doctorData.workingDays || doctorData.monday !== undefined) && (
                <div className="mb-6">
                  <h3 className="font-semibold mb-3">Working Days</h3>
                  <div className="grid grid-cols-7 gap-2">
                    {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => {
                      const isWorking = doctorData.workingDays 
                        ? doctorData.workingDays.includes(day)
                        : doctorData[day.toLowerCase()] === true;
                      const isToday = day === todayDay;
                      
                      return (
                        <div 
                          key={day}
                          className={`p-2 rounded-lg text-center text-xs ${
                            isWorking 
                              ? isToday 
                                ? 'bg-primary text-black font-bold' 
                                : 'bg-green-500/20 text-green-400'
                              : 'bg-red-500/10 text-red-400'
                          }`}
                        >
                          <p className="font-medium">{day.slice(0, 3)}</p>
                          <p className="text-xs mt-1">{isWorking ? '✓' : '✗'}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {doctorData.about && (
                <div className="mb-6">
                  <h3 className="font-semibold mb-2">About</h3>
                  <p className="text-gray-300 text-sm">{doctorData.about}</p>
                </div>
              )}

              {doctorData.clinicAddress && (
                <div className="flex items-start gap-3 p-4 bg-white/5 rounded-xl mb-6">
                  <MapPin className="text-primary flex-shrink-0 mt-1" size={20} />
                  <div>
                    <p className="font-semibold mb-1">{doctorData.clinicName || 'Clinic'}</p>
                    <p className="text-sm text-gray-400">{doctorData.clinicAddress}</p>
                  </div>
                </div>
              )}

              <button
                onClick={() => setStep('booking')}
                disabled={!isAvailableToday}
                className="w-full bg-primary text-black px-6 py-4 rounded-xl font-bold text-lg hover:opacity-90 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {!isAvailableToday ? `Not Available on ${todayDay}` : 'Book Appointment Now'}
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Booking Details */}
        {step === 'booking' && (
          <div className="glass rounded-2xl p-6 md:p-8">
            <h2 className="text-2xl font-bold mb-6">Your Details</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Full Name *</label>
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition"
                  placeholder="Enter your full name"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Age *</label>
                  <input
                    type="number"
                    value={patientAge}
                    onChange={(e) => setPatientAge(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition"
                    placeholder="Age"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Phone *</label>
                  <input
                    type="tel"
                    value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition"
                    placeholder="Phone number"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Symptoms / Reason for Visit *</label>
                <textarea
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition min-h-[100px]"
                  placeholder="Describe your symptoms..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Existing Conditions (Optional)</label>
                <textarea
                  value={existingConditions}
                  onChange={(e) => setExistingConditions(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition min-h-[80px]"
                  placeholder="Any allergies, chronic conditions, current medications..."
                />
              </div>

              <div className="p-4 bg-blue-500/10 rounded-xl border border-blue-500/20 mb-4">
                <p className="text-sm text-blue-400">
                  {auth.currentUser 
                    ? '✓ You are logged in. Your phone number will be used from your account.' 
                    : 'ℹ️ An account will be created automatically with your phone number.'}
                </p>
              </div>

              <div className="flex gap-4">
                <button
                  onClick={() => setStep('profile')}
                  className="flex-1 bg-white/10 text-white px-6 py-3 rounded-xl font-semibold hover:bg-white/20 transition"
                >
                  Back
                </button>
                <button
                  onClick={() => setStep('payment')}
                  className="flex-1 bg-primary text-black px-6 py-3 rounded-xl font-semibold hover:opacity-90 transition"
                >
                  Continue
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Payment Method */}
        {step === 'payment' && (
          <div className="glass rounded-2xl p-6 md:p-8">
            <h2 className="text-2xl font-bold mb-6">Payment Method</h2>

            <div className="space-y-4 mb-6">
              {[
                { 
                  key: 'cash_on_counter', 
                  label: 'Pay at Counter', 
                  desc: 'Pay when you visit the clinic',
                  icon: '💵'
                },
                { 
                  key: 'upi', 
                  label: 'UPI Payment', 
                  desc: 'Pay now via UPI',
                  icon: '📱'
                },
                { 
                  key: 'card', 
                  label: 'Card Payment', 
                  desc: 'Pay now via Credit/Debit Card',
                  icon: '💳'
                },
              ].map((method) => (
                <button
                  key={method.key}
                  onClick={() => setPaymentMethod(method.key)}
                  className={`w-full p-4 rounded-xl border-2 transition text-left ${
                    paymentMethod === method.key
                      ? 'border-primary bg-primary/20'
                      : 'border-white/10 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <span className="text-3xl">{method.icon}</span>
                    <div className="flex-1">
                      <p className="font-semibold">{method.label}</p>
                      <p className="text-sm text-gray-400">{method.desc}</p>
                    </div>
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                      paymentMethod === method.key ? 'border-primary bg-primary' : 'border-white/30'
                    }`}>
                      {paymentMethod === method.key && <span className="text-black text-xs">✓</span>}
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* Fee Breakdown */}
            <div className="p-4 bg-white/5 rounded-xl mb-6">
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">Consultation Fee</span>
                <span className="font-semibold">₹{doctorData.fees || doctorData.consultationFee || 699}</span>
              </div>
              <div className="flex justify-between mb-2">
                <span className="text-gray-400">Platform Fee</span>
                <span className="font-semibold">₹25</span>
              </div>
              <div className="border-t border-white/10 pt-2 mt-2">
                <div className="flex justify-between">
                  <span className="font-bold">Total Amount</span>
                  <span className="font-bold text-primary text-xl">
                    ₹{(doctorData.fees || doctorData.consultationFee || 699) + 25}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-4">
              <button
                onClick={() => setStep('booking')}
                className="flex-1 bg-white/10 text-white px-6 py-3 rounded-xl font-semibold hover:bg-white/20 transition"
              >
                Back
              </button>
              <button
                onClick={handleBookingSubmit}
                disabled={submitting}
                className="flex-1 bg-primary text-black px-6 py-3 rounded-xl font-semibold hover:opacity-90 transition disabled:opacity-50"
              >
                {submitting ? 'Booking...' : 'Confirm Booking'}
              </button>
            </div>

            <p className="text-xs text-gray-400 text-center mt-4">
              By booking, you agree to our{' '}
              <a href="/terms" target="_blank" className="text-primary hover:underline">
                Terms & Conditions
              </a>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
