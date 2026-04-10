'use client';

import { useState, useEffect } from 'react';
import { X, Search, Star, Users } from 'lucide-react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectDoctor: (doctor: any) => void;
  initialQuery?: string;
}

export default function SearchModal({ isOpen, onClose, onSelectDoctor, initialQuery = '' }: SearchModalProps) {
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [allDoctors, setAllDoctors] = useState<any[]>([]);
  const [filteredDoctors, setFilteredDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSearchQuery(initialQuery);
      setLoading(true);
      
      // Real-time listener for doctors
      const unsubscribe = onSnapshot(collection(db, 'doctors'), (snapshot) => {
        const doctors = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any[];
        setAllDoctors(doctors);
        setFilteredDoctors(doctors);
        setLoading(false);
      });

      return () => unsubscribe();
    } else {
      setSearchQuery('');
      setAllDoctors([]);
      setFilteredDoctors([]);
    }
  }, [isOpen, initialQuery]);

  useEffect(() => {
    const query = searchQuery.trim().toLowerCase();
    
    if (!query) {
      setFilteredDoctors(allDoctors);
      return;
    }

    // Specialty aliases for better search
    const aliases: Record<string, string[]> = {
      'derma': ['dermatologist', 'dermatology', 'skin'],
      'neuro': ['neurologist', 'neurology', 'brain'],
      'cardio': ['cardiologist', 'cardiology', 'heart'],
      'ortho': ['orthopedic', 'orthopedics', 'bone'],
      'pedia': ['pediatrician', 'pediatrics', 'child'],
      'denti': ['dentist', 'dental', 'teeth'],
    };

    const results = allDoctors.filter((doctor) => {
      const searchStr = [
        doctor.name,
        doctor.specialization,
        doctor.specialty,
        doctor.category,
        doctor.degree,
      ].join(' ').toLowerCase();

      // Direct match
      if (searchStr.includes(query)) return true;

      // Alias match
      for (const [key, values] of Object.entries(aliases)) {
        if (query.includes(key) && values.some(v => searchStr.includes(v))) {
          return true;
        }
      }

      return false;
    });

    setFilteredDoctors(results);
  }, [searchQuery, allDoctors]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black animate-fade-in">
      <div className="h-full flex flex-col">
        {/* Instagram-style Header */}
        <div className="flex items-center gap-4 p-4 border-b border-white/10">
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-full transition"
          >
            <X size={24} className="text-white" />
          </button>
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search doctors, specialties..."
              className="w-full bg-white/10 border-none rounded-full pl-12 pr-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:bg-white/15 transition"
              autoFocus
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-4 top-1/2 -translate-y-1/2 p-1 hover:bg-white/10 rounded-full transition"
              >
                <X size={18} className="text-gray-400" />
              </button>
            )}
          </div>
        </div>

        {/* Results Count */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
          <p className="text-gray-400 text-sm">
            {filteredDoctors.length} {filteredDoctors.length === 1 ? 'doctor' : 'doctors'} found
          </p>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-xs text-green-400 font-bold uppercase tracking-wider">LIVE</span>
          </div>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
            </div>
          ) : filteredDoctors.length === 0 && searchQuery ? (
            <div className="text-center py-20 px-4">
              <Search className="mx-auto mb-4 text-gray-600" size={64} />
              <h3 className="text-xl font-bold text-white mb-2">No doctors found</h3>
              <p className="text-gray-400">Try searching with a different specialty</p>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {filteredDoctors.map((doctor) => (
                <button
                  key={doctor.id}
                  onClick={() => {
                    onClose();
                    setTimeout(() => onSelectDoctor(doctor), 150);
                  }}
                  className="w-full p-4 hover:bg-white/5 transition text-left"
                >
                  <div className="flex items-center gap-4">
                    {/* Avatar */}
                    <div className="w-14 h-14 bg-primary/20 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden">
                      {doctor.photoURL || doctor.profilePic ? (
                        <img
                          src={doctor.photoURL || doctor.profilePic}
                          alt={doctor.name || 'Doctor'}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xl font-bold text-primary">
                          {doctor.name ? doctor.name[0].toUpperCase() : 'D'}
                        </span>
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-white mb-1">Dr. {doctor.name || 'Unknown'}</h3>
                      <p className="text-primary text-sm font-medium mb-2">
                        {doctor.specialization || doctor.specialty || doctor.category || 'General'}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-sm">
                        {doctor.rating && (
                          <div className="flex items-center gap-1">
                            <Star size={12} className="fill-yellow-400 text-yellow-400" />
                            <span className="font-semibold text-yellow-400">{doctor.rating}</span>
                          </div>
                        )}
                        {doctor.experience && (
                          <span className="text-gray-400">{doctor.experience}y exp</span>
                        )}
                        <span className="text-white font-semibold">₹{doctor.fees || doctor.consultationFee || 699}</span>
                      </div>
                    </div>

                    {/* Arrow */}
                    <svg
                      className="w-6 h-6 text-gray-400 flex-shrink-0"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
