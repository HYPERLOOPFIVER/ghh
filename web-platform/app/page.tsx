'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { useAuthStore } from '@/lib/store';

export default function WelcomePage() {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuthStore();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [fadeIn, setFadeIn] = useState(true);

  const ONBOARDING_DATA = [
    {
      title: 'Your assistant in\nhealth care',
      subtitle: 'Take care of your health together with professionals',
      graphic: 'https://assets10.lottiefiles.com/packages/lf20_5njp3vgg.json',
      color: 'from-blue-500/30 to-cyan-500/30'
    },
    {
      title: 'Book doctors\nskip the line',
      subtitle: 'Connect with top specialists instantly. Real-time availability',
      graphic: 'https://assets2.lottiefiles.com/packages/lf20_tutvdkg0.json',
      color: 'from-purple-500/30 to-pink-500/30'
    },
    {
      title: 'Ambulance in\n10 minutes',
      subtitle: 'Emergency? Get an ambulance at your doorstep within 10 minutes',
      graphic: 'https://assets4.lottiefiles.com/packages/lf20_yfsxuhpk.json',
      color: 'from-red-500/30 to-orange-500/30'
    },
    {
      title: 'Medicines in\n10 minutes',
      subtitle: 'Order medicines and get them delivered super fast',
      graphic: 'https://assets9.lottiefiles.com/packages/lf20_qmfs6c3i.json',
      color: 'from-green-500/30 to-emerald-500/30'
    },
    {
      title: 'Smart queue\nsystem',
      subtitle: 'Track your position in real-time. Know exactly when your turn is',
      graphic: 'https://assets5.lottiefiles.com/packages/lf20_w51pcehl.json',
      color: 'from-indigo-500/30 to-purple-500/30'
    },
    {
      title: 'Scan with phone\nbook instantly',
      subtitle: 'Just scan the QR code with your phone and book in seconds',
      graphic: 'https://assets1.lottiefiles.com/packages/lf20_ystsffqy.json',
      color: 'from-cyan-500/30 to-blue-500/30'
    },
    {
      title: 'Digital\nprescriptions',
      subtitle: 'Get instant prescriptions. Access medical history anytime',
      graphic: 'https://assets3.lottiefiles.com/packages/lf20_DMgKk1.json',
      color: 'from-violet-500/30 to-purple-500/30'
    },
    {
      title: 'Medical dossier\norganized',
      subtitle: 'Your medical history, intelligently structured',
      graphic: 'https://assets7.lottiefiles.com/packages/lf20_myejiggj.json',
      color: 'from-orange-500/30 to-yellow-500/30'
    },
  ];

  // Auto-swipe functionality
  useEffect(() => {
    const timer = setInterval(() => {
      setFadeIn(false);
      setTimeout(() => {
        setCurrentIndex((prev) => (prev + 1) % ONBOARDING_DATA.length);
        setFadeIn(true);
      }, 300);
    }, 4500);

    return () => clearInterval(timer);
  }, []);

  // Redirect if user is logged in
  useEffect(() => {
    if (user) {
      router.push('/patient/home');
    }
  }, [user, router]);

  const currentData = ONBOARDING_DATA[currentIndex];

  const handleNext = () => {
    if (currentIndex === ONBOARDING_DATA.length - 1) {
      router.push('/auth/login');
    } else {
      setFadeIn(false);
      setTimeout(() => {
        setCurrentIndex((prev) => prev + 1);
        setFadeIn(true);
      }, 300);
    }
  };

  const handleSkip = () => {
    router.push('/auth/login');
  };

  // Don't show welcome screen on instant booking pages or if user is logged in
  if (pathname?.includes('/instabooking') || user) {
    return null;
  }

  return (
    <>
      <script src="https://unpkg.com/@dotlottie/player-component@latest/dist/dotlottie-player.mjs" type="module"></script>
      
      <div className="relative min-h-screen bg-gradient-to-br from-[#0a0e0a] via-[#0F110B] to-[#1a1410] overflow-x-hidden">
      {/* Animated Gradient Glow Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-gradient-to-b from-primary/20 via-purple-500/10 to-transparent rounded-full blur-[100px] animate-pulse-slow"></div>
        <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-gradient-to-t from-blue-500/10 to-transparent rounded-full blur-[100px] animate-pulse-slow delay-1000"></div>
      </div>

      {/* Content */}
      <div className="relative z-10">
        {/* Welcome Screen Section */}
        <div className="flex flex-col min-h-screen justify-between">
          {/* Brand Header */}
          <div className="pt-8 text-center">
            <div className="flex items-center justify-center gap-3 mb-2">
              <div className="w-12 h-12 bg-gradient-to-br from-primary to-yellow-600 rounded-2xl flex items-center justify-center shadow-lg shadow-primary/50">
                <svg width="32" height="32" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M50 50 L100 150 L150 50 L170 70 L100 180 L30 70 Z" fill="#000"/>
                </svg>
              </div>
            </div>
            <h1 className="text-3xl font-black text-primary tracking-tight">
              Zeyphra Health
            </h1>
            <p className="text-sm text-gray-400 mt-1">Your Healthcare Assistant</p>
          </div>

          {/* Main Content */}
          <div className="flex-1 flex items-center justify-center px-6 md:px-16 lg:px-32 py-8">
            <div 
              className={`transition-all duration-500 text-center max-w-md ${
                fadeIn ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
              }`}
            >
              {/* Animated Graphic */}
              <div className="relative w-80 h-80 mx-auto mb-8">
                <div className={`absolute inset-0 bg-gradient-to-br ${currentData.color} rounded-full blur-3xl`}></div>
                <div className="relative w-full h-full flex items-center justify-center">
                  <dotlottie-player
                    src={currentData.graphic}
                    background="transparent"
                    speed="1"
                    style={{ width: '100%', height: '100%' }}
                    loop
                    autoplay
                  ></dotlottie-player>
                </div>
              </div>

              {/* Title */}
              <h2 className="text-4xl md:text-5xl font-black text-white leading-tight mb-4 whitespace-pre-line">
                {currentData.title}
              </h2>

              {/* Subtitle */}
              <p className="text-lg text-gray-300 leading-relaxed">
                {currentData.subtitle}
              </p>
            </div>
          </div>

          {/* Bottom Actions */}
          <div className="pb-8 px-6 md:px-16 lg:px-32">
            <div className="max-w-md mx-auto">
              <div className="flex gap-3 mb-6">
                <button
                  onClick={handleSkip}
                  className="flex-1 h-14 rounded-full bg-white/5 backdrop-blur-md border border-white/10 text-white text-base font-medium hover:bg-white/10 transition-all"
                >
                  Skip
                </button>
                <button
                  onClick={handleNext}
                  className="flex-[1.5] h-14 rounded-full bg-gradient-to-r from-primary to-yellow-600 text-black text-base font-bold hover:opacity-90 transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary/30"
                >
                  {currentIndex === ONBOARDING_DATA.length - 1 ? 'Get Started' : 'Continue'}
                  <ArrowRight size={18} />
                </button>
              </div>

              {/* Pagination Dots */}
              <div className="flex justify-center gap-1.5">
                {ONBOARDING_DATA.map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-1 rounded-full transition-all duration-300 ${
                      currentIndex === idx
                        ? 'w-8 bg-primary'
                        : 'w-1.5 bg-white/20'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  );
}
