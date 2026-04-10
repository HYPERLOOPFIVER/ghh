'use client';

import { useEffect, useState } from 'react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuthStore } from '@/lib/store';
import Navbar from '@/components/Navbar';
import { Clock, Calendar, Save, CheckCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function DoctorSettings() {
  const { user } = useAuthStore();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  
  // Working days state
  const [workingDays, setWorkingDays] = useState<string[]>([]);
  
  // Timings state
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');
  const [startPeriod, setStartPeriod] = useState('AM');
  const [endPeriod, setEndPeriod] = useState('PM');

  useEffect(() => {
    if (!user) {
      router.push('/');
      return;
    }
    fetchDoctorData();
  }, [user]);

  const fetchDoctorData = async () => {
    try {
      const docRef = doc(db, 'doctors', user?.uid || '');
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        const data = docSnap.data();
        
        // Set working days
        if (data.workingDays && Array.isArray(data.workingDays)) {
          setWorkingDays(data.workingDays);
        } else {
          // Legacy format - check individual day flags
          const days = [];
          for (const day of DAYS) {
            if (data[day.toLowerCase()] === true) {
              days.push(day);
            }
          }
          setWorkingDays(days);
        }
        
        // Parse timings
        if (data.timings) {
          const timingMatch = data.timings.match(/(\d{1,2}):?(\d{2})?\s*(am|pm)?\s*-\s*(\d{1,2}):?(\d{2})?\s*(am|pm)?/i);
          if (timingMatch) {
            const [, startH, startM, startAP, endH, endM, endAP] = timingMatch;
            setStartTime(`${startH.padStart(2, '0')}:${(startM || '00').padStart(2, '0')}`);
            setEndTime(`${endH.padStart(2, '0')}:${(endM || '00').padStart(2, '0')}`);
            setStartPeriod(startAP?.toUpperCase() || 'AM');
            setEndPeriod(endAP?.toUpperCase() || 'PM');
          }
        }
      }
    } catch (error) {
      console.error('Error fetching doctor data:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleDay = (day: string) => {
    if (workingDays.includes(day)) {
      setWorkingDays(workingDays.filter(d => d !== day));
    } else {
      setWorkingDays([...workingDays, day]);
    }
  };

  const handleSave = async () => {
    if (workingDays.length === 0) {
      alert('Please select at least one working day');
      return;
    }

    setSaving(true);
    try {
      const docRef = doc(db, 'doctors', user?.uid || '');
      
      // Format timings string
      const timingsString = `${startTime} ${startPeriod} - ${endTime} ${endPeriod}`;
      
      // Update document
      const updateData: any = {
        workingDays: workingDays,
        timings: timingsString,
        updatedAt: new Date(),
      };
      
      // Also update individual day flags for backward compatibility
      for (const day of DAYS) {
        updateData[day.toLowerCase()] = workingDays.includes(day);
      }
      
      await updateDoc(docRef, updateData);
      
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (error) {
      console.error('Error saving settings:', error);
      alert('Failed to save settings. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-[#0a0e0a] via-[#0F110B] to-[#1a1410]">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <>
      <div className="min-h-screen bg-gradient-to-br from-[#0a0e0a] via-[#0F110B] to-[#1a1410]">
        <Navbar />
        
        <div className="max-w-4xl mx-auto px-4 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-white mb-2">Clinic Settings</h1>
            <p className="text-gray-400">Manage your working days and consultation timings</p>
          </div>

          {/* Success Message */}
          {saved && (
            <div className="mb-6 p-4 bg-green-500/20 border border-green-500/50 rounded-xl flex items-center gap-3 animate-fade-in">
              <CheckCircle className="text-green-400" size={24} />
              <p className="text-green-400 font-semibold">Settings saved successfully!</p>
            </div>
          )}

          {/* Working Days */}
          <div className="glass rounded-2xl p-6 md:p-8 mb-6">
            <div className="flex items-center gap-3 mb-6">
              <Calendar className="text-primary" size={28} />
              <h2 className="text-2xl font-bold text-white">Working Days</h2>
            </div>
            
            <p className="text-gray-400 mb-6">Select the days you are available for consultations</p>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {DAYS.map((day) => {
                const isSelected = workingDays.includes(day);
                return (
                  <button
                    key={day}
                    onClick={() => toggleDay(day)}
                    className={`p-4 rounded-xl border-2 transition-all ${
                      isSelected
                        ? 'border-primary bg-primary/20 text-white'
                        : 'border-white/10 bg-white/5 text-gray-400 hover:bg-white/10'
                    }`}
                  >
                    <p className="font-semibold text-lg">{day.slice(0, 3)}</p>
                    <p className="text-sm mt-1">{isSelected ? '✓ Available' : 'Off'}</p>
                  </button>
                );
              })}
            </div>

            {workingDays.length === 0 && (
              <div className="mt-4 p-3 bg-red-500/10 rounded-xl border border-red-500/20">
                <p className="text-red-400 text-sm">⚠️ Please select at least one working day</p>
              </div>
            )}
          </div>

          {/* Consultation Timings */}
          <div className="glass rounded-2xl p-6 md:p-8 mb-6">
            <div className="flex items-center gap-3 mb-6">
              <Clock className="text-primary" size={28} />
              <h2 className="text-2xl font-bold text-white">Consultation Timings</h2>
            </div>
            
            <p className="text-gray-400 mb-6">Set your daily consultation hours</p>
            
            <div className="grid md:grid-cols-2 gap-6">
              {/* Start Time */}
              <div>
                <label className="block text-sm font-medium text-white mb-3">Start Time</label>
                <div className="flex gap-3">
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-primary transition"
                  />
                  <select
                    value={startPeriod}
                    onChange={(e) => setStartPeriod(e.target.value)}
                    className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-primary transition"
                  >
                    <option value="AM">AM</option>
                    <option value="PM">PM</option>
                  </select>
                </div>
              </div>

              {/* End Time */}
              <div>
                <label className="block text-sm font-medium text-white mb-3">End Time</label>
                <div className="flex gap-3">
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-primary transition"
                  />
                  <select
                    value={endPeriod}
                    onChange={(e) => setEndPeriod(e.target.value)}
                    className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-primary transition"
                  >
                    <option value="AM">AM</option>
                    <option value="PM">PM</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Preview */}
            <div className="mt-6 p-4 bg-primary/10 rounded-xl border border-primary/20">
              <p className="text-sm text-gray-400 mb-1">Preview</p>
              <p className="text-white font-semibold text-lg">
                {startTime} {startPeriod} - {endTime} {endPeriod}
              </p>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="glass rounded-2xl p-6 mb-6">
            <h3 className="text-lg font-bold text-white mb-4">Quick Presets</h3>
            <div className="grid md:grid-cols-3 gap-3">
              <button
                onClick={() => {
                  setStartTime('09:00');
                  setStartPeriod('AM');
                  setEndTime('05:00');
                  setEndPeriod('PM');
                }}
                className="p-3 bg-white/5 rounded-xl hover:bg-white/10 transition text-left"
              >
                <p className="font-semibold text-white">Morning Shift</p>
                <p className="text-sm text-gray-400">9:00 AM - 5:00 PM</p>
              </button>
              <button
                onClick={() => {
                  setStartTime('02:00');
                  setStartPeriod('PM');
                  setEndTime('10:00');
                  setEndPeriod('PM');
                }}
                className="p-3 bg-white/5 rounded-xl hover:bg-white/10 transition text-left"
              >
                <p className="font-semibold text-white">Evening Shift</p>
                <p className="text-sm text-gray-400">2:00 PM - 10:00 PM</p>
              </button>
              <button
                onClick={() => {
                  setStartTime('10:00');
                  setStartPeriod('AM');
                  setEndTime('08:00');
                  setEndPeriod('PM');
                }}
                className="p-3 bg-white/5 rounded-xl hover:bg-white/10 transition text-left"
              >
                <p className="font-semibold text-white">Full Day</p>
                <p className="text-sm text-gray-400">10:00 AM - 8:00 PM</p>
              </button>
            </div>
          </div>

          {/* Save Button */}
          <button
            onClick={handleSave}
            disabled={saving || workingDays.length === 0}
            className="w-full bg-primary text-black px-6 py-4 rounded-xl font-bold text-lg hover:opacity-90 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
          >
            <Save size={24} />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>

          {/* Info Box */}
          <div className="mt-6 p-4 bg-blue-500/10 rounded-xl border border-blue-500/20">
            <p className="text-blue-400 text-sm">
              ℹ️ These settings will be used to generate available time slots for patient bookings. 
              Patients will only be able to book appointments during your selected working days and hours.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
