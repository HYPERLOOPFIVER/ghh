'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, Timestamp } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { useAuthStore } from '@/lib/store';
import Link from 'next/link';
import { User, Stethoscope, Mail, Lock, Phone, MapPin, Award } from 'lucide-react';

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState<'patient' | 'doctor'>('patient');
  
  // Common fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  
  // Doctor-specific fields
  const [specialization, setSpecialization] = useState('');
  const [degree, setDegree] = useState('');
  const [experience, setExperience] = useState('');
  const [fees, setFees] = useState('699');
  const [clinicAddress, setClinicAddress] = useState('');

  useEffect(() => {
    const roleParam = searchParams?.get('role');
    if (roleParam === 'doctor') {
      setRole('doctor');
    }
  }, [searchParams]);

  useEffect(() => {
    if (user) {
      router.push('/patient/home');
    }
  }, [user, router]);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email || !password || !name || !phone) {
      alert('Please fill all required fields');
      return;
    }

    if (role === 'doctor' && (!specialization || !degree)) {
      alert('Please fill all doctor details');
      return;
    }

    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const userId = userCredential.user.uid;

      if (role === 'doctor') {
        // Create doctor document
        await setDoc(doc(db, 'doctors', userId), {
          uid: userId,
          email: email.trim(),
          name: name.trim(),
          phone: phone.trim(),
          specialization: specialization.trim(),
          degree: degree.trim(),
          experience: parseInt(experience) || 5,
          fees: parseInt(fees) || 699,
          consultationFee: parseInt(fees) || 699,
          clinicAddress: clinicAddress.trim(),
          role: 'doctor',
          verified: true,
          online: false,
          autoApprove: false,
          autoApproveLimit: 50,
          rating: 4.9,
          totalPatients: 0,
          // Working days - default all days
          monday: true,
          tuesday: true,
          wednesday: true,
          thursday: true,
          friday: true,
          saturday: true,
          sunday: false,
          workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
          startTime: '9:00 AM',
          endTime: '6:00 PM',
          createdAt: Timestamp.now(),
        });

        // Also create in users collection for auth
        await setDoc(doc(db, 'users', userId), {
          uid: userId,
          email: email.trim(),
          name: name.trim(),
          phone: phone.trim(),
          role: 'doctor',
          createdAt: Timestamp.now(),
        });

        router.push('/doctor/dashboard');
      } else {
        // Create patient document
        await setDoc(doc(db, 'users', userId), {
          uid: userId,
          email: email.trim(),
          name: name.trim(),
          phone: phone.trim(),
          role: 'patient',
          age: 25,
          gender: 'other',
          createdAt: Timestamp.now(),
        });

        router.push('/patient/home');
      }
    } catch (error: any) {
      console.error('Signup error:', error);
      if (error.code === 'auth/email-already-in-use') {
        alert('Email already in use. Please sign in instead.');
      } else if (error.code === 'auth/weak-password') {
        alert('Password should be at least 6 characters');
      } else {
        alert('Signup failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-[#0a0e0a] via-[#0F110B] to-[#1a1410]">
      <div className="w-full max-w-md">
        <div className="glass rounded-3xl p-8 glow">
          {/* Logo */}
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-gradient-to-br from-primary to-yellow-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-primary/50">
              <svg width="40" height="40" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M50 50 L100 150 L150 50 L170 70 L100 180 L30 70 Z" fill="#000"/>
              </svg>
            </div>
            <h1 className="text-3xl font-bold mb-2">Create Account</h1>
            <p className="text-gray-400">Join Zeyphra Health</p>
          </div>

          {/* Role Selection */}
          <div className="flex gap-3 mb-6">
            <button
              onClick={() => setRole('patient')}
              className={`flex-1 p-4 rounded-xl border-2 transition ${
                role === 'patient'
                  ? 'border-primary bg-primary/20'
                  : 'border-white/10 bg-white/5'
              }`}
            >
              <User className="mx-auto mb-2" size={24} />
              <p className="font-semibold">Patient</p>
            </button>
            <button
              onClick={() => setRole('doctor')}
              className={`flex-1 p-4 rounded-xl border-2 transition ${
                role === 'doctor'
                  ? 'border-primary bg-primary/20'
                  : 'border-white/10 bg-white/5'
              }`}
            >
              <Stethoscope className="mx-auto mb-2" size={24} />
              <p className="font-semibold">Doctor</p>
            </button>
          </div>

          <form onSubmit={handleSignup} className="space-y-4">
            {/* Common Fields */}
            <div>
              <label className="block text-sm font-medium mb-2">Full Name *</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 py-3 focus:outline-none focus:border-primary transition"
                  placeholder="Enter your name"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Email *</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 py-3 focus:outline-none focus:border-primary transition"
                  placeholder="your@email.com"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Password *</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 py-3 focus:outline-none focus:border-primary transition"
                  placeholder="••••••••"
                  required
                  minLength={6}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Phone *</label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 py-3 focus:outline-none focus:border-primary transition"
                  placeholder="+91 1234567890"
                  required
                />
              </div>
            </div>

            {/* Doctor-specific Fields */}
            {role === 'doctor' && (
              <>
                <div>
                  <label className="block text-sm font-medium mb-2">Specialization *</label>
                  <input
                    type="text"
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition"
                    placeholder="e.g., Cardiologist, Dermatologist"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Degree *</label>
                  <div className="relative">
                    <Award className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                    <input
                      type="text"
                      value={degree}
                      onChange={(e) => setDegree(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 py-3 focus:outline-none focus:border-primary transition"
                      placeholder="e.g., MBBS, MD"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Experience (years)</label>
                    <input
                      type="number"
                      value={experience}
                      onChange={(e) => setExperience(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition"
                      placeholder="5"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">Consultation Fee (₹)</label>
                    <input
                      type="number"
                      value={fees}
                      onChange={(e) => setFees(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition"
                      placeholder="699"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Clinic Address</label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-3 text-gray-400" size={20} />
                    <textarea
                      value={clinicAddress}
                      onChange={(e) => setClinicAddress(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 py-3 focus:outline-none focus:border-primary transition min-h-[80px]"
                      placeholder="Enter clinic address"
                    />
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-black px-6 py-4 rounded-xl font-bold text-lg hover:opacity-90 transition disabled:opacity-50"
            >
              {loading ? 'Creating Account...' : 'Sign Up'}
            </button>
          </form>

          <p className="text-center text-sm text-gray-400 mt-6">
            Already have an account?{' '}
            <Link href="/auth/login" className="text-primary hover:underline font-semibold">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0a0e0a] via-[#0F110B] to-[#1a1410]"><div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-primary"></div></div>}>
      <SignupForm />
    </Suspense>
  );
}
