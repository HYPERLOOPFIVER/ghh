import { Metadata } from 'next';
import { doc, getDoc, collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import DoctorProfileClient from './DoctorProfileClient';

interface PageProps {
  params: {
    doctorId: string;
  };
}

interface DoctorData {
  id: string;
  name?: string;
  specialization?: string;
  specialty?: string;
  category?: string;
  clinicAddress?: string;
  address?: string;
  experience?: number;
  rating?: number;
  fees?: number;
  consultationFee?: number;
  photoURL?: string;
  profilePic?: string;
  [key: string]: any;
}

// Generate metadata for SEO
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  try {
    const doctorDoc = await getDoc(doc(db, 'doctors', params.doctorId));
    
    if (!doctorDoc.exists()) {
      return {
        title: 'Doctor Not Found | Zeyphra Health',
        description: 'The requested doctor profile could not be found.',
      };
    }

    const doctor: DoctorData = { id: doctorDoc.id, ...doctorDoc.data() };
    const name = doctor.name || 'Doctor';
    const specialty = doctor.specialization || doctor.specialty || doctor.category || 'Healthcare Professional';
    const location = doctor.clinicAddress || doctor.address || 'India';
    const experience = doctor.experience || 0;
    const rating = doctor.rating || 0;
    const fees = doctor.fees || doctor.consultationFee || 699;

    const title = `Dr. ${name} - ${specialty} in ${location} | Book Appointment Online`;
    const description = `Book appointment with Dr. ${name}, experienced ${specialty} with ${experience}+ years of experience. ${rating > 0 ? `Rated ${rating}/5 by patients.` : ''} Consultation fee: ₹${fees}. Available for online and in-person consultations.`;

    return {
      title,
      description,
      keywords: [
        `Dr. ${name}`,
        specialty,
        `${specialty} in ${location}`,
        `best ${specialty}`,
        `book ${specialty} appointment`,
        `online doctor consultation`,
        `${specialty} near me`,
        location,
        'Zeyphra Health',
        'online appointment booking',
        'healthcare',
        'medical consultation',
      ].join(', '),
      authors: [{ name: 'Zeyphra Health' }],
      openGraph: {
        title,
        description,
        type: 'profile',
        url: `https://zeyphrahealth.com/doctor/${params.doctorId}`,
        images: [
          {
            url: doctor.photoURL || doctor.profilePic || 'https://zeyphrahealth.com/og-image.svg',
            width: 1200,
            height: 630,
            alt: `Dr. ${name} - ${specialty}`,
          },
        ],
        siteName: 'Zeyphra Health',
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: [doctor.photoURL || doctor.profilePic || 'https://zeyphrahealth.com/og-image.svg'],
      },
      alternates: {
        canonical: `https://zeyphrahealth.com/doctor/${params.doctorId}`,
      },
      robots: {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          'max-video-preview': -1,
          'max-image-preview': 'large',
          'max-snippet': -1,
        },
      },
    };
  } catch (error) {
    console.error('Error generating metadata:', error);
    return {
      title: 'Doctor Profile | Zeyphra Health',
      description: 'View doctor profile and book appointment online.',
    };
  }
}

// Generate static params for popular doctors (optional, for static generation)
export async function generateStaticParams() {
  try {
    const doctorsQuery = query(
      collection(db, 'doctors'),
      orderBy('totalPatients', 'desc'),
      limit(50) // Generate static pages for top 50 doctors
    );
    const snapshot = await getDocs(doctorsQuery);
    
    return snapshot.docs.map((doc) => ({
      doctorId: doc.id,
    }));
  } catch (error) {
    console.error('Error generating static params:', error);
    return [];
  }
}

export default async function DoctorProfilePage({ params }: PageProps) {
  try {
    // Fetch doctor data
    const doctorDoc = await getDoc(doc(db, 'doctors', params.doctorId));
    
    if (!doctorDoc.exists()) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0a0e0a] via-[#0F110B] to-[#1a1410]">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-white mb-4">Doctor Not Found</h1>
            <p className="text-gray-400 mb-6">The requested doctor profile could not be found.</p>
            <a href="/patient/search" className="px-6 py-3 bg-primary text-black rounded-xl font-bold hover:opacity-90 transition">
              Search Doctors
            </a>
          </div>
        </div>
      );
    }

    const doctor: DoctorData = { id: doctorDoc.id, ...doctorDoc.data() };

    // Fetch real ratings only (no mock data)
    const reviewsQuery = query(
      collection(db, 'ratings'),
      where('doctorId', '==', params.doctorId),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const reviewsSnapshot = await getDocs(reviewsQuery);
    const reviews = reviewsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any[];

    // Fetch similar doctors (same specialty)
    const specialty = doctor.specialization || doctor.specialty || doctor.category || 'General';
    const similarQuery = query(
      collection(db, 'doctors'),
      where('specialization', '==', specialty),
      limit(6)
    );
    const similarSnapshot = await getDocs(similarQuery);
    const similarDoctors = similarSnapshot.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(d => d.id !== params.doctorId);

    return <DoctorProfileClient doctor={doctor} reviews={reviews} similarDoctors={similarDoctors} />;
  } catch (error) {
    console.error('Error loading doctor profile:', error);
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0a0e0a] via-[#0F110B] to-[#1a1410]">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-white mb-4">Error Loading Profile</h1>
          <p className="text-gray-400 mb-6">Something went wrong. Please try again later.</p>
          <a href="/patient/search" className="px-6 py-3 bg-primary text-black rounded-xl font-bold hover:opacity-90 transition">
            Search Doctors
          </a>
        </div>
      </div>
    );
  }
}
