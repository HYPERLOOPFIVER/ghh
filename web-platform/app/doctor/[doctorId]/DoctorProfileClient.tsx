'use client';

import { useState } from 'react';
import { Star, MapPin, Phone, Clock, Share2 } from 'lucide-react';
import BookingModal from '@/components/BookingModal';
import Link from 'next/link';

interface DoctorProfileClientProps {
  doctor: any;
  reviews: any[];
  similarDoctors: any[];
}

export default function DoctorProfileClient({ doctor, reviews, similarDoctors }: DoctorProfileClientProps) {
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);

  const avgRating = reviews.length > 0
    ? reviews.reduce((acc, r) => acc + (r.rating || 0), 0) / reviews.length
    : 0;

  const spec = doctor.specialization || doctor.specialty || doctor.category || 'General';
  const degrees = doctor.degrees?.length ? doctor.degrees : doctor.degree ? [doctor.degree] : [];
  const certifications = doctor.certifications || [];
  const clinicAddress = doctor.clinicAddress || doctor.address || 'Not available';
  const phone = doctor.phone || doctor.phoneNumber || 'Not available';
  const languages = doctor.languages || [];
  const availableDays = doctor.workingDays || doctor.availableDays || [];

  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `Dr. ${doctor.name} - ${spec}`,
        text: `Book appointment with Dr. ${doctor.name} on Zeyphra Health`,
        url: window.location.href,
      });
    }
  };

  return (
    <>
      <div className="min-h-screen bg-gradient-to-br from-[#0a0e0a] via-[#0F110B] to-[#1a1410]">
        {/* SEO-optimized structured data */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'Physician',
              name: `Dr. ${doctor.name}`,
              image: doctor.photoURL || doctor.profilePic,
              medicalSpecialty: spec,
              address: {
                '@type': 'PostalAddress',
                streetAddress: clinicAddress,
              },
              telephone: phone,
              aggregateRating: avgRating > 0 ? {
                '@type': 'AggregateRating',
                ratingValue: avgRating.toFixed(1),
                reviewCount: reviews.length,
                bestRating: 5,
                worstRating: 1,
              } : undefined,
              priceRange: `₹${doctor.fees || 699}`,
              availableService: {
                '@type': 'MedicalProcedure',
                name: 'Medical Consultation',
              },
            }),
          }}
        />

        {/* Header */}
        <div className="sticky top-0 z-10 bg-black/50 backdrop-blur-xl border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
            <Link href="/patient/search" className="text-primary hover:underline">
              ← Back to Search
            </Link>
            <button onClick={handleShare} className="p-2 hover:bg-white/10 rounded-full transition">
              <Share2 size={20} className="text-white" />
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 py-8">
          {/* Doctor Profile Card */}
          <div className="glass rounded-3xl p-8 mb-8">
            <div className="flex flex-col md:flex-row gap-8">
              {/* Avatar */}
              <div className="flex-shrink-0">
                <div className="w-32 h-32 rounded-full bg-primary/20 flex items-center justify-center overflow-hidden">
                  {doctor.photoURL || doctor.profilePic ? (
                    <img
                      src={doctor.photoURL || doctor.profilePic}
                      alt={`Dr. ${doctor.name}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-5xl font-bold text-primary">
                      {doctor.name ? doctor.name[0].toUpperCase() : 'D'}
                    </span>
                  )}
                </div>
              </div>

              {/* Info */}
              <div className="flex-1">
                <h1 className="text-4xl font-bold text-white mb-2">Dr. {doctor.name}</h1>
                <p className="text-xl text-primary font-medium mb-4">{spec}</p>
                {degrees.length > 0 && (
                  <p className="text-gray-400 mb-4">{degrees.join(' · ')}</p>
                )}

                {/* Rating */}
                {avgRating > 0 && (
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          size={20}
                          className={star <= Math.round(avgRating) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-600'}
                        />
                      ))}
                    </div>
                    <span className="text-white font-semibold text-lg">{avgRating.toFixed(1)}</span>
                    <span className="text-gray-400">({reviews.length} reviews)</span>
                  </div>
                )}

                {/* Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                  <div className="bg-white/5 rounded-xl p-4 text-center">
                    <p className="text-2xl font-bold text-white">{doctor.experience || 0}+</p>
                    <p className="text-xs text-gray-400">Years Exp</p>
                  </div>
                  <div className="bg-white/5 rounded-xl p-4 text-center">
                    <p className="text-2xl font-bold text-white">{doctor.totalPatients || 0}</p>
                    <p className="text-xs text-gray-400">Patients</p>
                  </div>
                  <div className="bg-white/5 rounded-xl p-4 text-center">
                    <p className="text-2xl font-bold text-white">{certifications.length || degrees.length}</p>
                    <p className="text-xs text-gray-400">Certificates</p>
                  </div>
                  <div className="bg-white/5 rounded-xl p-4 text-center">
                    <p className="text-2xl font-bold text-primary">₹{doctor.fees || 699}</p>
                    <p className="text-xs text-gray-400">Fee</p>
                  </div>
                </div>

                {/* CTA */}
                <button
                  onClick={() => setIsBookingModalOpen(true)}
                  className="w-full md:w-auto px-8 py-4 bg-primary text-black rounded-xl font-bold hover:opacity-90 transition"
                >
                  Book Appointment
                </button>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-8">
              {/* About */}
              {(doctor.bio || doctor.about) && (
                <div className="glass rounded-2xl p-6">
                  <h2 className="text-2xl font-bold text-white mb-4">About</h2>
                  <p className="text-gray-300 leading-relaxed">{doctor.bio || doctor.about}</p>
                </div>
              )}

              {/* Reviews */}
              <div className="glass rounded-2xl p-6">
                <h2 className="text-2xl font-bold text-white mb-6">Patient Reviews</h2>
                
                {reviews.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="text-6xl mb-4">💬</div>
                    <p className="text-gray-400">No reviews yet</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {reviews.map((review) => (
                      <div key={review.id} className="bg-white/5 rounded-xl p-4">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 bg-primary/20 rounded-full flex items-center justify-center flex-shrink-0">
                            <span className="text-primary font-bold">
                              {review.userName ? review.userName[0].toUpperCase() : 'A'}
                            </span>
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center justify-between mb-2">
                              <p className="font-semibold text-white">{review.userName || 'Anonymous'}</p>
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <Star
                                    key={star}
                                    size={14}
                                    className={star <= (review.rating || 0) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-600'}
                                  />
                                ))}
                              </div>
                            </div>
                            {review.comment && (
                              <p className="text-gray-300 text-sm">{review.comment}</p>
                            )}
                            {review.createdAt?.seconds && (
                              <p className="text-xs text-gray-500 mt-2">
                                {new Date(review.createdAt.seconds * 1000).toLocaleDateString()}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Contact */}
              <div className="glass rounded-2xl p-6">
                <h3 className="text-xl font-bold text-white mb-4">Contact Info</h3>
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <MapPin className="text-primary flex-shrink-0 mt-1" size={20} />
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Clinic Address</p>
                      <p className="text-white text-sm">{clinicAddress}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Phone className="text-primary flex-shrink-0 mt-1" size={20} />
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Phone</p>
                      <p className="text-white text-sm">{phone}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Availability */}
              {availableDays.length > 0 && (
                <div className="glass rounded-2xl p-6">
                  <h3 className="text-xl font-bold text-white mb-4">Availability</h3>
                  <div className="flex flex-wrap gap-2">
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
                  {doctor.timings && (
                    <div className="mt-4 flex items-center gap-2 text-gray-300">
                      <Clock size={16} />
                      <span className="text-sm">{doctor.timings}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Languages */}
              {languages.length > 0 && (
                <div className="glass rounded-2xl p-6">
                  <h3 className="text-xl font-bold text-white mb-4">Languages</h3>
                  <div className="flex flex-wrap gap-2">
                    {languages.map((lang: string, i: number) => (
                      <span key={i} className="px-3 py-1 bg-primary/20 text-primary rounded-lg text-sm">
                        {lang}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Similar Doctors */}
          {similarDoctors.length > 0 && (
            <div className="mt-12">
              <h2 className="text-2xl font-bold text-white mb-6">Similar Doctors</h2>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {similarDoctors.map((doc) => (
                  <Link key={doc.id} href={`/doctor/${doc.id}`}>
                    <div className="glass rounded-2xl p-6 hover:glow transition cursor-pointer">
                      <div className="flex items-center gap-4 mb-4">
                        <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center overflow-hidden">
                          {doc.photoURL || doc.profilePic ? (
                            <img src={doc.photoURL || doc.profilePic} alt={doc.name} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-xl font-bold text-primary">{doc.name[0]}</span>
                          )}
                        </div>
                        <div>
                          <h3 className="font-bold text-white">Dr. {doc.name}</h3>
                          <p className="text-sm text-primary">{doc.specialization || doc.specialty}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-400">{doc.experience || 0}y exp</span>
                        <span className="text-white font-semibold">₹{doc.fees || 699}</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <BookingModal
        isOpen={isBookingModalOpen}
        onClose={() => setIsBookingModalOpen(false)}
        doctor={doctor}
        onSuccess={() => {}}
      />
    </>
  );
}
