'use client';

import { useState, useEffect } from 'react';
import { X, Star, Users, Award, Calendar, MapPin, Phone, Mail, Clock, Share2 } from 'lucide-react';
import { doc, getDoc, collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';

interface DoctorProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  doctor: any;
  onBook: (doctor: any) => void;
}

export default function DoctorProfileModal({ isOpen, onClose, doctor, onBook }: DoctorProfileModalProps) {
  const [activeTab, setActiveTab] = useState<'info' | 'reviews'>('info');
  const [fullDoctor, setFullDoctor] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingReviews, setLoadingReviews] = useState(false);

  useEffect(() => {
    if (isOpen && doctor) {
      fetchDoctorDetails();
      fetchReviews();
    }
  }, [isOpen, doctor]);

  const fetchDoctorDetails = async () => {
    setLoading(true);
    try {
      const docRef = doc(db, 'doctors', doctor.id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setFullDoctor({ id: docSnap.id, ...docSnap.data() });
      } else {
        setFullDoctor(doctor);
      }
    } catch (error) {
      console.error('Error fetching doctor:', error);
      setFullDoctor(doctor);
    } finally {
      setLoading(false);
    }
  };

  const fetchReviews = async () => {
    setLoadingReviews(true);
    try {
      const q = query(
        collection(db, 'ratings'),
        where('doctorId', '==', doctor.id),
        orderBy('createdAt', 'desc'),
        limit(20)
      );
      const snapshot = await getDocs(q);
      const reviewsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any[];
      setReviews(reviewsData);
    } catch (error) {
      console.error('Error fetching reviews:', error);
      setReviews([]);
    } finally {
      setLoadingReviews(false);
    }
  };

  if (!isOpen || !doctor) return null;

  const d = fullDoctor || doctor;
  const fee = d.fees || d.consultationFee || 699;
  const spec = d.specialization || d.specialty || d.category || 'General';
  const avgRating = reviews.length > 0
    ? reviews.reduce((acc, r) => acc + (r.rating || 0), 0) / reviews.length
    : d.rating || 0;

  const degrees = d.degrees?.length ? d.degrees : d.degree ? [d.degree] : [];
  const certifications = d.certifications || [];
  const clinicName = d.clinicName || 'Not available';
  const clinicAddress = d.clinicAddress || d.address || 'Not available';
  const phone = d.phone || d.phoneNumber || 'Not available';
  const college = d.college || d.university || 'Not available';
  const languages = d.languages || [];
  const availableDays = d.availableDays || d.workingDays || [];

  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="relative w-full max-w-4xl max-h-[95vh] bg-[#0D0604] rounded-3xl shadow-2xl overflow-hidden border border-white/10">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-[#0D0604]/95 backdrop-blur-xl border-b border-white/10 p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-white">Doctor Profile</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (navigator.share) {
                    navigator.share({
                      title: `Dr. ${d.name}`,
                      text: `Book an appointment with Dr. ${d.name} on Zeyphra Health!`,
                      url: `https://zeyphrahealth.com/doctor-profile?id=${d.id}`
                    });
                  }
                }}
                className="p-2 hover:bg-white/10 rounded-full transition"
              >
                <Share2 size={20} className="text-gray-400" />
              </button>
              <button
                onClick={onClose}
                className="p-2 hover:bg-white/10 rounded-full transition"
              >
                <X size={24} className="text-gray-400" />
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="overflow-y-auto max-h-[calc(95vh-180px)]">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
            </div>
          ) : (
            <>
              {/* Doctor Banner */}
              <div className="p-8 text-center border-b border-white/10">
                <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-primary/20 flex items-center justify-center text-4xl font-bold text-primary overflow-hidden">
                  {d.photoURL || d.profilePic ? (
                    <img src={d.photoURL || d.profilePic} alt={d.name || 'Doctor'} className="w-full h-full rounded-full object-cover" />
                  ) : (
                    <span>{d.name ? d.name[0].toUpperCase() : 'D'}</span>
                  )}
                </div>
                <h3 className="text-2xl font-bold text-white mb-1">Dr. {d.name || 'Unknown'}</h3>
                <p className="text-primary font-medium mb-2">{spec}</p>
                {degrees.length > 0 && (
                  <p className="text-sm text-gray-400 mb-4">{degrees.join(' · ')}</p>
                )}

                {avgRating > 0 && (
                  <div className="flex items-center justify-center gap-2 mb-4">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          size={16}
                          className={star <= Math.round(avgRating) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-600'}
                        />
                      ))}
                    </div>
                    <span className="text-white font-semibold">{avgRating.toFixed(1)}</span>
                    {reviews.length > 0 && (
                      <span className="text-gray-400 text-sm">({reviews.length} reviews)</span>
                    )}
                  </div>
                )}

                {/* Stats */}
                <div className="flex items-center justify-center gap-8 p-4 bg-white/5 rounded-xl">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-white">{d.experience || '—'}</p>
                    <p className="text-xs text-gray-400">Years Exp</p>
                  </div>
                  <div className="w-px h-10 bg-white/10"></div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-white">{d.totalPatients || '—'}</p>
                    <p className="text-xs text-gray-400">Patients</p>
                  </div>
                  <div className="w-px h-10 bg-white/10"></div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-white">{certifications.length || degrees.length || '—'}</p>
                    <p className="text-xs text-gray-400">Certificates</p>
                  </div>
                  <div className="w-px h-10 bg-white/10"></div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-primary">₹{fee}</p>
                    <p className="text-xs text-gray-400">Fee</p>
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-white/10">
                <button
                  onClick={() => setActiveTab('info')}
                  className={`flex-1 py-4 px-6 font-semibold transition ${
                    activeTab === 'info'
                      ? 'text-primary border-b-2 border-primary'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  About & Info
                </button>
                <button
                  onClick={() => setActiveTab('reviews')}
                  className={`flex-1 py-4 px-6 font-semibold transition ${
                    activeTab === 'reviews'
                      ? 'text-primary border-b-2 border-primary'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Reviews {reviews.length > 0 && `(${reviews.length})`}
                </button>
              </div>

              {/* Tab Content */}
              <div className="p-6">
                {activeTab === 'info' && (
                  <div className="space-y-6">
                    {/* About */}
                    {(d.bio || d.about) && (
                      <div className="p-4 bg-white/5 rounded-xl">
                        <h4 className="font-semibold text-white mb-3 flex items-center gap-2">
                          <Users size={18} className="text-primary" />
                          About
                        </h4>
                        <p className="text-gray-300 leading-relaxed">{d.bio || d.about}</p>
                      </div>
                    )}

                    {/* Clinic & Contact */}
                    <div className="p-4 bg-white/5 rounded-xl">
                      <h4 className="font-semibold text-white mb-4 flex items-center gap-2">
                        <MapPin size={18} className="text-primary" />
                        Clinic & Contact
                      </h4>
                      <div className="space-y-3">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center flex-shrink-0">
                            <MapPin size={18} className="text-blue-400" />
                          </div>
                          <div>
                            <p className="text-xs text-gray-400 mb-1">Clinic Name</p>
                            <p className="text-white font-medium">{clinicName}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 bg-red-500/20 rounded-lg flex items-center justify-center flex-shrink-0">
                            <MapPin size={18} className="text-red-400" />
                          </div>
                          <div>
                            <p className="text-xs text-gray-400 mb-1">Address</p>
                            <p className="text-white font-medium">{clinicAddress}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 bg-green-500/20 rounded-lg flex items-center justify-center flex-shrink-0">
                            <Phone size={18} className="text-green-400" />
                          </div>
                          <div>
                            <p className="text-xs text-gray-400 mb-1">Phone</p>
                            <p className="text-white font-medium">{phone}</p>
                          </div>
                        </div>
                        {d.email && (
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 bg-purple-500/20 rounded-lg flex items-center justify-center flex-shrink-0">
                              <Mail size={18} className="text-purple-400" />
                            </div>
                            <div>
                              <p className="text-xs text-gray-400 mb-1">Email</p>
                              <p className="text-white font-medium">{d.email}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Education */}
                    <div className="p-4 bg-white/5 rounded-xl">
                      <h4 className="font-semibold text-white mb-4 flex items-center gap-2">
                        <Award size={18} className="text-primary" />
                        Education
                      </h4>
                      <div className="space-y-3">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 bg-primary/20 rounded-lg flex items-center justify-center flex-shrink-0">
                            <Award size={18} className="text-primary" />
                          </div>
                          <div>
                            <p className="text-xs text-gray-400 mb-1">College/University</p>
                            <p className="text-white font-medium">{college}</p>
                          </div>
                        </div>
                        {degrees.length > 0 && (
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 bg-yellow-500/20 rounded-lg flex items-center justify-center flex-shrink-0">
                              <Award size={18} className="text-yellow-400" />
                            </div>
                            <div className="flex-1">
                              <p className="text-xs text-gray-400 mb-2">Degrees</p>
                              <div className="flex flex-wrap gap-2">
                                {degrees.map((deg: string, i: number) => (
                                  <span key={i} className="px-3 py-1 bg-yellow-500/20 text-yellow-400 rounded-lg text-sm">
                                    {deg}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Certifications */}
                    {certifications.length > 0 && (
                      <div className="p-4 bg-white/5 rounded-xl">
                        <h4 className="font-semibold text-white mb-4 flex items-center gap-2">
                          <Award size={18} className="text-primary" />
                          Certifications
                        </h4>
                        <div className="space-y-2">
                          {certifications.map((cert: string, i: number) => (
                            <div key={i} className="flex items-center gap-3 p-2 bg-white/5 rounded-lg">
                              <div className="w-6 h-6 bg-green-500/20 rounded-full flex items-center justify-center flex-shrink-0">
                                <Award size={14} className="text-green-400" />
                              </div>
                              <p className="text-white text-sm">{cert}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Availability */}
                    {(availableDays.length > 0 || d.timings) && (
                      <div className="p-4 bg-white/5 rounded-xl">
                        <h4 className="font-semibold text-white mb-4 flex items-center gap-2">
                          <Calendar size={18} className="text-primary" />
                          Availability
                        </h4>
                        {availableDays.length > 0 && (
                          <div className="flex flex-wrap gap-2 mb-3">
                            {DAYS.map((day) => {
                              const isAvailable = availableDays.some((d: string) =>
                                d.toLowerCase().startsWith(day.toLowerCase())
                              );
                              return (
                                <span
                                  key={day}
                                  className={`px-3 py-1 rounded-lg text-sm font-medium ${
                                    isAvailable
                                      ? 'bg-green-500/20 text-green-400'
                                      : 'bg-white/5 text-gray-500'
                                  }`}
                                >
                                  {day}
                                </span>
                              );
                            })}
                          </div>
                        )}
                        {d.timings && (
                          <div className="flex items-center gap-2 text-gray-300">
                            <Clock size={16} className="text-gray-400" />
                            <span className="text-sm">{d.timings}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Languages */}
                    {languages.length > 0 && (
                      <div className="p-4 bg-white/5 rounded-xl">
                        <h4 className="font-semibold text-white mb-3">Languages Spoken</h4>
                        <div className="flex flex-wrap gap-2">
                          {languages.map((lang: string, i: number) => (
                            <span key={i} className="px-3 py-1 bg-green-500/20 text-green-400 rounded-lg text-sm">
                              {lang}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'reviews' && (
                  <div className="space-y-4">
                    {loadingReviews ? (
                      <div className="flex items-center justify-center py-12">
                        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
                      </div>
                    ) : reviews.length === 0 ? (
                      <div className="text-center py-12">
                        <div className="text-6xl mb-4">💬</div>
                        <h4 className="text-xl font-semibold text-white mb-2">No reviews yet</h4>
                        <p className="text-gray-400">Be the first to share your experience with Dr. {d.name}</p>
                      </div>
                    ) : (
                      <>
                        {/* Rating Summary */}
                        {avgRating > 0 && (
                          <div className="p-6 bg-white/5 rounded-xl flex items-center gap-6">
                            <div className="text-center">
                              <p className="text-5xl font-bold text-white mb-2">{avgRating.toFixed(1)}</p>
                              <div className="flex items-center gap-1 mb-1">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <Star
                                    key={star}
                                    size={14}
                                    className={star <= Math.round(avgRating) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-600'}
                                  />
                                ))}
                              </div>
                              <p className="text-sm text-gray-400">{reviews.length} reviews</p>
                            </div>
                            <div className="flex-1">
                              {[5, 4, 3, 2, 1].map((star) => {
                                const count = reviews.filter((r) => Math.round(r.rating || 0) === star).length;
                                const percentage = reviews.length > 0 ? (count / reviews.length) * 100 : 0;
                                return (
                                  <div key={star} className="flex items-center gap-3 mb-2">
                                    <span className="text-xs text-gray-400 w-2">{star}</span>
                                    <Star size={10} className="fill-yellow-400 text-yellow-400" />
                                    <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
                                      <div
                                        className="h-full bg-yellow-400 rounded-full transition-all"
                                        style={{ width: `${percentage}%` }}
                                      ></div>
                                    </div>
                                    <span className="text-xs text-gray-400 w-6">{count}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Reviews List */}
                        {reviews.map((review) => (
                          <div key={review.id} className="p-4 bg-white/5 rounded-xl">
                            <div className="flex items-start gap-3 mb-3">
                              <div className="w-10 h-10 bg-primary/20 rounded-full flex items-center justify-center flex-shrink-0">
                                {review.userPhoto ? (
                                  <img src={review.userPhoto} alt="" className="w-full h-full rounded-full object-cover" />
                                ) : (
                                  <span className="text-primary font-bold">
                                    {review.userName ? review.userName[0].toUpperCase() : 'A'}
                                  </span>
                                )}
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center justify-between mb-1">
                                  <p className="font-semibold text-white">{review.userName || 'Anonymous Patient'}</p>
                                  {review.rating > 0 && (
                                    <div className="px-2 py-1 bg-yellow-500/20 rounded-lg flex items-center gap-1">
                                      <Star size={12} className="fill-yellow-400 text-yellow-400" />
                                      <span className="text-xs font-semibold text-yellow-400">{review.rating.toFixed(1)}</span>
                                    </div>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 mb-2">
                                  {review.rating > 0 && (
                                    <div className="flex items-center gap-1">
                                      {[1, 2, 3, 4, 5].map((star) => (
                                        <Star
                                          key={star}
                                          size={11}
                                          className={star <= Math.round(review.rating) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-600'}
                                        />
                                      ))}
                                    </div>
                                  )}
                                  {review.createdAt && review.createdAt.seconds && (
                                    <span className="text-xs text-gray-400">
                                      {new Date(review.createdAt.seconds * 1000).toLocaleDateString()}
                                    </span>
                                  )}
                                </div>
                                {(review.comment || review.review || review.text) && (
                                  <p className="text-gray-300 text-sm leading-relaxed">
                                    {review.comment || review.review || review.text}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-[#0D0604]/95 backdrop-blur-xl border-t border-white/10 p-6">
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <p className="text-xs text-gray-400 mb-1">Consultation Fee</p>
              <p className="text-2xl font-bold text-primary">₹{fee}</p>
            </div>
            <button
              onClick={() => {
                onClose();
                setTimeout(() => onBook(d), 150);
              }}
              disabled={d.online === false || d.isOnline === false}
              className={`flex-1 px-6 py-4 rounded-xl font-bold transition flex items-center justify-center gap-2 ${
                d.online === false || d.isOnline === false
                  ? 'bg-white/10 text-gray-400 cursor-not-allowed'
                  : 'bg-primary text-black hover:opacity-90'
              }`}
            >
              <Calendar size={20} />
              {d.online === false || d.isOnline === false ? 'Currently Offline' : 'Book Appointment'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
