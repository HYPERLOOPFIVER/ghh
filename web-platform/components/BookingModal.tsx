'use client';

import { useState, useEffect } from 'react';
import { X, Calendar, Clock, AlertCircle } from 'lucide-react';
import { addDoc, collection, Timestamp, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuthStore } from '@/lib/store';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  doctor: any;
  onSuccess: () => void;
}

export default function BookingModal({ isOpen, onClose, doctor, onSuccess }: BookingModalProps) {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  const [queueCount, setQueueCount] = useState(0);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [existingConditions, setExistingConditions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash_on_counter');
  const [timeSlots, setTimeSlots] = useState<any[]>([]);

  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Generate time slots when date changes
  useEffect(() => {
    if (!selectedDate || !doctor) {
      setTimeSlots([]);
      return;
    }

    const selectedDateObj = new Date(selectedDate);
    const isToday = selectedDateObj.toDateString() === new Date().toDateString();
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();

    let startHour = 9;
    let endHour = 18;

    if (doctor.timings) {
      const timingMatch = doctor.timings.match(/(\d{1,2}):?(\d{2})?\s*(am|pm)?\s*-\s*(\d{1,2}):?(\d{2})?\s*(am|pm)?/i);
      if (timingMatch) {
        let [, startH, , startAP, endH, , endAP] = timingMatch;
        
        startHour = parseInt(startH);
        endHour = parseInt(endH);
        
        if (startAP && startAP.toLowerCase() === 'pm' && startHour !== 12) startHour += 12;
        if (startAP && startAP.toLowerCase() === 'am' && startHour === 12) startHour = 0;
        if (endAP && endAP.toLowerCase() === 'pm' && endHour !== 12) endHour += 12;
        if (endAP && endAP.toLowerCase() === 'am' && endHour === 12) endHour = 0;
      }
    }

    const slots = [];
    
    for (let hour = startHour; hour < endHour; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        if (isToday && (hour < currentHour || (hour === currentHour && minute <= currentMinute))) {
          continue;
        }

        const nextMinute = minute + 30;
        const nextHour = nextMinute >= 60 ? hour + 1 : hour;
        const adjustedNextMinute = nextMinute >= 60 ? 0 : nextMinute;

        if (nextHour > endHour || (nextHour === endHour && adjustedNextMinute > 0)) {
          break;
        }

        const formatTime = (h: number, m: number) => {
          const period = h >= 12 ? 'PM' : 'AM';
          const displayHour = h > 12 ? h - 12 : h === 0 ? 12 : h;
          return `${displayHour}:${m.toString().padStart(2, '0')} ${period}`;
        };

        const startTime = formatTime(hour, minute);
        const endTime = formatTime(nextHour, adjustedNextMinute);

        let period = 'Morning';
        if (hour >= 12 && hour < 17) period = 'Afternoon';
        else if (hour >= 17 && hour < 20) period = 'Evening';
        else if (hour >= 20 || hour < 6) period = 'Night';

        slots.push({
          id: `${startTime} - ${endTime}`,
          label: `${startTime} - ${endTime}`,
          period,
        });
      }
    }

    setTimeSlots(slots);
  }, [selectedDate, doctor]);

  // Fetch queue count
  useEffect(() => {
    if (selectedDate && doctor) {
      const fetchQueueCount = async () => {
        try {
          const q = query(
            collection(db, 'bookings'),
            where('doctorId', '==', doctor.id),
            where('appointmentDateStr', '==', selectedDate)
          );
          const snapshot = await getDocs(q);
          setQueueCount(snapshot.size);
        } catch (error) {
          console.error('Error fetching queue:', error);
          setQueueCount(0);
        }
      };
      fetchQueueCount();
    }
  }, [selectedDate, doctor]);

  if (!isOpen || !doctor) return null;

  const isDoctorAvailableOnDay = (date: Date) => {
    const dayName = DAYS[date.getDay()];
    const workingDays = doctor.workingDays || doctor.availableDays || [];
    
    if (workingDays.length === 0) return true;
    
    return workingDays.some((day: string) => 
      day.toLowerCase() === dayName.toLowerCase() || 
      day.toLowerCase().startsWith(dayName.toLowerCase().slice(0, 3))
    );
  };

  const getNext14Days = () => {
    const days = [];
    for (let i = 0; i < 14; i++) {
      const date = new Date();
      date.setDate(date.getDate() + i);
      days.push({
        dateStr: date.toISOString().split('T')[0],
        day: SHORT_DAYS[date.getDay()],
        dayNum: date.getDate(),
        month: date.toLocaleDateString('en-US', { month: 'short' }),
        isToday: i === 0,
        isAvailable: isDoctorAvailableOnDay(date)
      });
    }
    return days;
  };

  const availableDates = getNext14Days();

  const handleSubmit = async () => {
    if (!selectedDate || !selectedTime || !symptoms.trim()) {
      alert('Please fill all required fields');
      return;
    }

    setLoading(true);
    try {
      const consultationFee = doctor.fees || doctor.consultationFee || 699;
      const extraCharge = 25;
      const totalAmount = consultationFee + extraCharge;

      await addDoc(collection(db, 'bookings'), {
        doctorId: doctor.id,
        doctorName: doctor.name,
        doctorSpecialty: doctor.specialization || doctor.specialty || 'General',
        userId: user?.uid,
        userName: user?.email,
        patientName: user?.email?.split('@')[0],
        patientAge: 25,
        symptoms: symptoms.trim(),
        existingConditions: existingConditions.trim(),
        appointmentDate: Timestamp.fromDate(new Date(selectedDate)),
        appointmentDateStr: selectedDate,
        appointmentDay: new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long' }),
        appointmentTimeSlot: selectedTime,
        queueNumber: queueCount + 1,
        paymentMethod: paymentMethod,
        consultationFee: consultationFee,
        extraCharge: extraCharge,
        totalAmount: totalAmount,
        paymentStatus: 'pending',
        status: 'pending',
        createdAt: Timestamp.now(),
      });

      onSuccess();
      onClose();
      setStep(1);
      setSelectedDate('');
      setSelectedTime('');
      setSymptoms('');
      setExistingConditions('');
    } catch (error) {
      console.error('Booking error:', error);
      alert('Failed to book appointment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black animate-fade-in">
      <div className="h-full flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/10">
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition">
            <X size={24} className="text-white" />
          </button>
          <div className="text-center flex-1">
            <h2 className="text-lg font-bold text-white">Book Appointment</h2>
            <p className="text-sm text-gray-400">Dr. {doctor.name}</p>
          </div>
          <div className="w-10"></div>
        </div>

        {/* Progress */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-white/10">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex-1">
              <div className={`h-1 rounded-full transition ${step >= s ? 'bg-primary' : 'bg-white/10'}`} />
            </div>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {step === 1 && (
            <div className="p-4 space-y-6">
              <div>
                <label className="block text-sm font-medium text-white mb-3">Select Date</label>
                <div className="flex overflow-x-auto gap-2 pb-2 -mx-4 px-4">
                  {availableDates.map((dateObj) => {
                    const isSelected = selectedDate === dateObj.dateStr;
                    return (
                      <button
                        key={dateObj.dateStr}
                        onClick={() => dateObj.isAvailable && setSelectedDate(dateObj.dateStr)}
                        disabled={!dateObj.isAvailable}
                        className={`flex-shrink-0 w-16 p-3 rounded-2xl border-2 transition ${
                          isSelected
                            ? 'border-primary bg-primary/20'
                            : dateObj.isAvailable
                            ? 'border-white/10 bg-white/5 hover:bg-white/10'
                            : 'border-white/5 bg-white/5 opacity-40'
                        }`}
                      >
                        <p className={`text-xs mb-1 ${isSelected ? 'text-primary' : dateObj.isAvailable ? 'text-gray-400' : 'text-gray-600'}`}>
                          {dateObj.day}
                        </p>
                        <p className={`text-xl font-bold mb-1 ${isSelected ? 'text-white' : dateObj.isAvailable ? 'text-white' : 'text-gray-600'}`}>
                          {dateObj.dayNum}
                        </p>
                        <p className={`text-xs ${isSelected ? 'text-primary' : dateObj.isAvailable ? 'text-gray-400' : 'text-gray-600'}`}>
                          {dateObj.month}
                        </p>
                        {!dateObj.isAvailable && <p className="text-xs text-red-400 mt-1">Off</p>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedDate && (
                <>
                  <div className="flex items-center gap-3 p-4 bg-green-500/10 rounded-2xl border border-green-500/20">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-green-400">Live Queue</p>
                      <p className="text-xs text-gray-400">
                        {queueCount === 0 ? 'You will be the first patient' : `${queueCount} patients ahead, you'll be #${queueCount + 1}`}
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-white mb-3">Select Time Slot</label>
                    {timeSlots.length === 0 ? (
                      <div className="text-center py-8 px-4 bg-white/5 rounded-2xl">
                        <AlertCircle className="mx-auto mb-3 text-gray-400" size={32} />
                        <p className="text-white font-medium mb-1">No slots available</p>
                        <p className="text-sm text-gray-400">Please choose another date</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {timeSlots.map((slot) => {
                          const isSelected = selectedTime === slot.id;
                          return (
                            <button
                              key={slot.id}
                              onClick={() => setSelectedTime(slot.id)}
                              className={`w-full p-4 rounded-2xl border-2 transition text-left ${
                                isSelected ? 'border-primary bg-primary/20' : 'border-white/10 bg-white/5 hover:bg-white/10'
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <Clock className={isSelected ? 'text-primary' : 'text-gray-400'} size={20} />
                                <div className="flex-1">
                                  <p className="font-semibold text-white">{slot.period}</p>
                                  <p className={`text-sm ${isSelected ? 'text-primary' : 'text-gray-400'}`}>{slot.label}</p>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="p-4 space-y-6">
              <div>
                <label className="block text-sm font-medium text-white mb-2">Symptoms *</label>
                <textarea
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white focus:outline-none focus:border-primary transition min-h-[120px]"
                  placeholder="Describe your symptoms..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-white mb-2">Existing Conditions (Optional)</label>
                <textarea
                  value={existingConditions}
                  onChange={(e) => setExistingConditions(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white focus:outline-none focus:border-primary transition min-h-[100px]"
                  placeholder="Any allergies, chronic conditions..."
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="p-4 space-y-6">
              <div>
                <label className="block text-sm font-medium text-white mb-3">Payment Method</label>
                <button
                  onClick={() => setPaymentMethod('cash_on_counter')}
                  className="w-full p-4 rounded-2xl border-2 border-primary bg-primary/20 text-left"
                >
                  <div className="flex items-center gap-4">
                    <span className="text-3xl">💵</span>
                    <span className="font-semibold text-white flex-1">Pay at Counter</span>
                  </div>
                </button>
              </div>
              <div className="p-4 bg-white/5 rounded-2xl space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Consultation Fee</span>
                  <span className="font-semibold text-white">₹{doctor.fees || 699}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Platform Fee</span>
                  <span className="font-semibold text-white">₹25</span>
                </div>
                <div className="border-t border-white/10 pt-3">
                  <div className="flex justify-between">
                    <span className="font-bold text-white">Total</span>
                    <span className="font-bold text-primary text-xl">₹{(doctor.fees || 699) + 25}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-white/10 p-4">
          <div className="flex gap-3">
            {step > 1 && (
              <button
                onClick={() => setStep(step - 1)}
                className="flex-1 px-6 py-4 bg-white/10 text-white rounded-2xl font-semibold hover:bg-white/20 transition"
              >
                Back
              </button>
            )}
            <button
              onClick={() => {
                if (step < 3) {
                  if (step === 1 && (!selectedDate || !selectedTime)) {
                    alert('Please select date and time');
                    return;
                  }
                  setStep(step + 1);
                } else {
                  handleSubmit();
                }
              }}
              disabled={loading || (step === 1 && (!selectedDate || !selectedTime))}
              className="flex-1 px-6 py-4 bg-primary text-black rounded-2xl font-bold hover:opacity-90 transition disabled:opacity-50"
            >
              {loading ? 'Booking...' : step === 3 ? 'Confirm Booking' : 'Continue'}
            </button>
          </div>
          {step === 3 && (
            <p className="text-xs text-gray-400 text-center mt-2">
              By booking, you agree to our{' '}
              <a href="/terms" target="_blank" className="text-primary hover:underline">
                Terms & Conditions
              </a>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
