import { Metadata } from 'next';
import Link from 'next/link';
import { FileText, Shield, CreditCard, XCircle, AlertTriangle, Scale } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Terms and Conditions | Zeyphra Health',
  description: 'Read our terms and conditions, privacy policy, cancellation policy, and other important information about using Zeyphra Health platform.',
  keywords: 'terms and conditions, privacy policy, cancellation policy, healthcare terms, medical consultation terms, Zeyphra Health',
  robots: {
    index: true,
    follow: true,
  },
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0e0a] via-[#0F110B] to-[#1a1410] text-white">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-black/50 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <Link href="/" className="text-primary hover:underline">
            ← Back to Home
          </Link>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-12">
        {/* Hero */}
        <div className="text-center mb-12">
          <div className="w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <FileText className="text-primary" size={40} />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mb-4">Terms & Conditions</h1>
          <p className="text-gray-400 text-lg">Last updated: April 11, 2026</p>
        </div>

        {/* Quick Navigation */}
        <div className="glass rounded-2xl p-6 mb-8">
          <h2 className="text-xl font-bold mb-4">Quick Navigation</h2>
          <div className="grid md:grid-cols-2 gap-3">
            {[
              { icon: Scale, label: 'Terms of Service', href: '#terms' },
              { icon: Shield, label: 'Privacy Policy', href: '#privacy' },
              { icon: XCircle, label: 'Cancellation Policy', href: '#cancellation' },
              { icon: CreditCard, label: 'Payment Terms', href: '#payment' },
              { icon: AlertTriangle, label: 'Liability Disclaimer', href: '#liability' },
              { icon: FileText, label: 'Medical Disclaimer', href: '#medical' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="flex items-center gap-3 p-3 bg-white/5 rounded-xl hover:bg-white/10 transition"
              >
                <item.icon className="text-primary" size={20} />
                <span className="font-medium">{item.label}</span>
              </a>
            ))}
          </div>
        </div>

        {/* Content Sections */}
        <div className="space-y-8">
          {/* Terms of Service */}
          <section id="terms" className="glass rounded-2xl p-8">
            <div className="flex items-center gap-3 mb-6">
              <Scale className="text-primary" size={28} />
              <h2 className="text-3xl font-bold">Terms of Service</h2>
            </div>
            
            <div className="space-y-4 text-gray-300">
              <p>
                Welcome to Zeyphra Health. By accessing or using our platform, you agree to be bound by these Terms and Conditions. Please read them carefully.
              </p>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">1. Acceptance of Terms</h3>
              <p>
                By creating an account, booking appointments, or using any of our services, you acknowledge that you have read, understood, and agree to be bound by these Terms and Conditions, as well as our Privacy Policy.
              </p>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">2. User Eligibility</h3>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>You must be at least 18 years old to use our services independently</li>
                <li>Minors must have parental or guardian consent</li>
                <li>You must provide accurate and complete information during registration</li>
                <li>You are responsible for maintaining the confidentiality of your account</li>
              </ul>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">3. Services Provided</h3>
              <p>
                Zeyphra Health is a healthcare platform that connects patients with licensed medical professionals. We provide:
              </p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>Online appointment booking system</li>
                <li>Instant booking via QR code</li>
                <li>Digital prescription management</li>
                <li>Medical records storage</li>
                <li>Doctor-patient communication tools</li>
              </ul>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">4. User Responsibilities</h3>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>Provide accurate medical history and symptoms</li>
                <li>Attend scheduled appointments or cancel in advance</li>
                <li>Follow medical advice provided by healthcare professionals</li>
                <li>Respect doctor's time and clinic policies</li>
                <li>Make timely payments for services rendered</li>
              </ul>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">5. Prohibited Activities</h3>
              <p>You agree not to:</p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>Misuse the platform for fraudulent purposes</li>
                <li>Share false or misleading medical information</li>
                <li>Harass or abuse healthcare professionals</li>
                <li>Attempt to hack or compromise platform security</li>
                <li>Use the platform for any illegal activities</li>
              </ul>
            </div>
          </section>

          {/* Privacy Policy */}
          <section id="privacy" className="glass rounded-2xl p-8">
            <div className="flex items-center gap-3 mb-6">
              <Shield className="text-primary" size={28} />
              <h2 className="text-3xl font-bold">Privacy Policy</h2>
            </div>
            
            <div className="space-y-4 text-gray-300">
              <h3 className="text-xl font-semibold text-white mt-6 mb-3">Information We Collect</h3>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>Personal information (name, email, phone number, age)</li>
                <li>Medical information (symptoms, conditions, prescriptions)</li>
                <li>Appointment and booking history</li>
                <li>Payment information (processed securely)</li>
                <li>Device and usage data</li>
              </ul>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">How We Use Your Information</h3>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>To facilitate appointments and medical consultations</li>
                <li>To maintain your medical records securely</li>
                <li>To process payments and send receipts</li>
                <li>To improve our services and user experience</li>
                <li>To send important notifications about your appointments</li>
                <li>To comply with legal and regulatory requirements</li>
              </ul>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">Data Security</h3>
              <p>
                We implement industry-standard security measures to protect your personal and medical information. All data is encrypted in transit and at rest. We comply with HIPAA and other relevant healthcare data protection regulations.
              </p>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">Data Sharing</h3>
              <p>
                We do not sell your personal information. We only share your data with:
              </p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>Healthcare professionals you book appointments with</li>
                <li>Payment processors for transaction processing</li>
                <li>Legal authorities when required by law</li>
              </ul>
            </div>
          </section>

          {/* Cancellation Policy */}
          <section id="cancellation" className="glass rounded-2xl p-8">
            <div className="flex items-center gap-3 mb-6">
              <XCircle className="text-primary" size={28} />
              <h2 className="text-3xl font-bold">Cancellation Policy</h2>
            </div>
            
            <div className="space-y-4 text-gray-300">
              <div className="p-4 bg-yellow-500/10 rounded-xl border border-yellow-500/20">
                <p className="font-semibold text-yellow-400 mb-2">Important Notice</p>
                <p>You can cancel appointments within 10 minutes of booking without any charges.</p>
              </div>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">Cancellation Rules</h3>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li><strong>Within 10 minutes:</strong> Full refund, no cancellation fee</li>
                <li><strong>After 10 minutes:</strong> Cancellation not allowed through the platform</li>
                <li><strong>No-show:</strong> Full consultation fee will be charged</li>
                <li><strong>Doctor cancellation:</strong> Full refund will be processed immediately</li>
              </ul>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">How to Cancel</h3>
              <ol className="list-decimal list-inside space-y-2 ml-4">
                <li>Go to "My Appointments" section</li>
                <li>Select the appointment you want to cancel</li>
                <li>Click "Cancel Appointment" button (available for 10 minutes only)</li>
                <li>Confirm cancellation</li>
                <li>Refund will be processed within 5-7 business days</li>
              </ol>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">Rescheduling</h3>
              <p>
                If you need to reschedule after the 10-minute window, please contact the clinic directly using the phone number provided in your appointment details.
              </p>
            </div>
          </section>

          {/* Payment Terms */}
          <section id="payment" className="glass rounded-2xl p-8">
            <div className="flex items-center gap-3 mb-6">
              <CreditCard className="text-primary" size={28} />
              <h2 className="text-3xl font-bold">Payment Terms</h2>
            </div>
            
            <div className="space-y-4 text-gray-300">
              <h3 className="text-xl font-semibold text-white mt-6 mb-3">Payment Methods</h3>
              <p>We accept the following payment methods:</p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>Cash payment at clinic counter</li>
                <li>UPI (Google Pay, PhonePe, Paytm, etc.)</li>
                <li>Credit/Debit Cards (Visa, Mastercard, RuPay)</li>
                <li>Net Banking</li>
              </ul>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">Fee Structure</h3>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li><strong>Consultation Fee:</strong> Set by individual doctors (typically ₹500-₹2000)</li>
                <li><strong>Platform Fee:</strong> ₹25 per booking</li>
                <li><strong>No hidden charges:</strong> Total amount is displayed before booking</li>
              </ul>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">Refund Policy</h3>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>Cancellations within 10 minutes: Full refund</li>
                <li>Doctor cancellation: Full refund including platform fee</li>
                <li>Refunds processed within 5-7 business days</li>
                <li>Refund will be credited to original payment method</li>
              </ul>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">Payment Security</h3>
              <p>
                All online payments are processed through secure, PCI-DSS compliant payment gateways. We do not store your complete card details on our servers.
              </p>
            </div>
          </section>

          {/* Liability Disclaimer */}
          <section id="liability" className="glass rounded-2xl p-8">
            <div className="flex items-center gap-3 mb-6">
              <AlertTriangle className="text-primary" size={28} />
              <h2 className="text-3xl font-bold">Liability Disclaimer</h2>
            </div>
            
            <div className="space-y-4 text-gray-300">
              <div className="p-4 bg-red-500/10 rounded-xl border border-red-500/20">
                <p className="font-semibold text-red-400 mb-2">Important Legal Notice</p>
                <p>Please read this section carefully as it limits our liability.</p>
              </div>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">Platform Role</h3>
              <p>
                Zeyphra Health is a technology platform that connects patients with healthcare professionals. We are not a healthcare provider and do not practice medicine. All medical services are provided by independent, licensed healthcare professionals.
              </p>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">No Warranty</h3>
              <p>
                The platform is provided "as is" without any warranties, express or implied. We do not guarantee:
              </p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>Uninterrupted or error-free service</li>
                <li>Specific medical outcomes</li>
                <li>Accuracy of information provided by healthcare professionals</li>
                <li>Availability of specific doctors at all times</li>
              </ul>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">Limitation of Liability</h3>
              <p>
                To the maximum extent permitted by law, Zeyphra Health shall not be liable for:
              </p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>Medical malpractice or negligence by healthcare professionals</li>
                <li>Indirect, incidental, or consequential damages</li>
                <li>Loss of data or business interruption</li>
                <li>Any damages exceeding the amount paid for the service</li>
              </ul>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">User Responsibility</h3>
              <p>
                You are responsible for:
              </p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>Verifying doctor credentials before booking</li>
                <li>Providing accurate medical information</li>
                <li>Following medical advice at your own discretion</li>
                <li>Seeking emergency care when necessary (do not use this platform for emergencies)</li>
              </ul>
            </div>
          </section>

          {/* Medical Disclaimer */}
          <section id="medical" className="glass rounded-2xl p-8">
            <div className="flex items-center gap-3 mb-6">
              <FileText className="text-primary" size={28} />
              <h2 className="text-3xl font-bold">Medical Disclaimer</h2>
            </div>
            
            <div className="space-y-4 text-gray-300">
              <div className="p-4 bg-red-500/10 rounded-xl border border-red-500/20">
                <p className="font-semibold text-red-400 mb-2">Emergency Notice</p>
                <p>
                  In case of medical emergency, call emergency services (108/102) immediately. Do not use this platform for emergency medical situations.
                </p>
              </div>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">Not a Substitute for Professional Medical Advice</h3>
              <p>
                The information provided through Zeyphra Health is for informational purposes only and should not be considered as a substitute for professional medical advice, diagnosis, or treatment. Always seek the advice of your physician or other qualified health provider with any questions you may have regarding a medical condition.
              </p>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">No Doctor-Patient Relationship</h3>
              <p>
                Use of this platform does not create a doctor-patient relationship until you have an actual consultation with a healthcare professional. The platform merely facilitates appointment booking and communication.
              </p>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">Prescription Medications</h3>
              <p>
                Prescription medications should only be taken as directed by a licensed healthcare professional. Do not self-medicate based on information found on this platform.
              </p>

              <h3 className="text-xl font-semibold text-white mt-6 mb-3">Accuracy of Information</h3>
              <p>
                While we strive to provide accurate and up-to-date information, we make no representations or warranties about the completeness, accuracy, or reliability of any information provided through the platform.
              </p>
            </div>
          </section>

          {/* Contact Information */}
          <section className="glass rounded-2xl p-8">
            <h2 className="text-2xl font-bold mb-4">Contact Us</h2>
            <p className="text-gray-300 mb-4">
              If you have any questions about these Terms and Conditions, please contact us:
            </p>
            <div className="space-y-2 text-gray-300">
              <p><strong>Email:</strong> support@zeyphrahealth.com</p>
              <p><strong>Phone:</strong> +91 1800-XXX-XXXX</p>
              <p><strong>Address:</strong> Zeyphra Health Pvt. Ltd., [Address], India</p>
            </div>
          </section>

          {/* Last Updated */}
          <div className="text-center text-gray-500 text-sm">
            <p>These Terms and Conditions were last updated on April 11, 2026</p>
            <p className="mt-2">We reserve the right to modify these terms at any time. Continued use of the platform constitutes acceptance of modified terms.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
