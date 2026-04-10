import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import AuthProvider from "@/components/AuthProvider";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Zeyphra Health - Book Doctors Online | Skip the Line | 10 Min Ambulance & Medicine Delivery",
  description: "Book doctor appointments instantly, skip waiting rooms with smart queue system. Get ambulance in 10 minutes, medicines delivered fast. Digital prescriptions, QR booking at clinics. Your complete healthcare solution.",
  keywords: [
    "book doctor online",
    "online doctor appointment",
    "skip hospital queue",
    "ambulance booking",
    "medicine delivery",
    "digital prescription",
    "QR code booking",
    "healthcare app",
    "doctor consultation",
    "medical appointment",
    "emergency ambulance",
    "online pharmacy",
    "telemedicine",
    "health records",
    "medical history",
    "instant doctor booking",
    "zeyphra health",
    "healthcare platform",
    "smart queue system",
    "live queue tracking"
  ],
  authors: [{ name: "Zeyphra Health" }],
  creator: "Zeyphra Health",
  publisher: "Zeyphra Health",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL('https://zeyphrahealth.com'),
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: "Zeyphra Health - Book Doctors Online | Skip the Line",
    description: "Book doctor appointments instantly. Get ambulance in 10 minutes, medicines delivered fast. Smart queue system, digital prescriptions.",
    url: 'https://zeyphrahealth.com',
    siteName: 'Zeyphra Health',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Zeyphra Health - Your Healthcare Assistant',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Zeyphra Health - Book Doctors Online',
    description: 'Book appointments instantly. Ambulance in 10 min. Smart queue system.',
    images: ['/og-image.png'],
    creator: '@zeyphrahealth',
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
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/icon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/icon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    other: [
      {
        rel: 'mask-icon',
        url: '/safari-pinned-tab.svg',
      },
    ],
  },
  manifest: '/manifest.json',
  verification: {
    google: 'your-google-verification-code',
    yandex: 'your-yandex-verification-code',
    yahoo: 'your-yahoo-verification-code',
  },
  category: 'healthcare',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/logo.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-icon.png" />
        <meta name="theme-color" content="#dab76e" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        
        {/* Structured Data for SEO */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "MedicalBusiness",
              "name": "Zeyphra Health",
              "description": "Online healthcare platform for booking doctors, ambulance services, and medicine delivery",
              "url": "https://zeyphrahealth.com",
              "logo": "https://zeyphrahealth.com/logo.svg",
              "image": "https://zeyphrahealth.com/og-image.png",
              "priceRange": "₹₹",
              "address": {
                "@type": "PostalAddress",
                "addressCountry": "IN"
              },
              "aggregateRating": {
                "@type": "AggregateRating",
                "ratingValue": "4.9",
                "reviewCount": "10000"
              },
              "sameAs": [
                "https://twitter.com/zeyphrahealth",
                "https://facebook.com/zeyphrahealth",
                "https://instagram.com/zeyphrahealth"
              ],
              "potentialAction": {
                "@type": "SearchAction",
                "target": "https://zeyphrahealth.com/patient/search?q={search_term_string}",
                "query-input": "required name=search_term_string"
              }
            })
          }}
        />
      </head>
      <body className={inter.className}>
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
