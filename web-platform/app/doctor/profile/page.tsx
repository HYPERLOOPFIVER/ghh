'use client';

import { useEffect, useState } from 'react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuthStore } from '@/lib/store';
import { User, Mail, Stethoscope, Award, MapPin, DollarSign, FileText } from 'lucide-react';

export default function Profile() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState(false);

  const [profile, setProfile] = useState({
    name: '',
    email: '',
    specialization: '',
    experience: '',
    consultationFee: '',
    degree: '',
    university: '',
    clinicName: '',
    clinicAddress: '',
    about: '',
    profilePic: '',
    online: true,
  });

  useEffect(() => {
    if (!user?.uid) return;

    const fetchProfile = async () => {
      // Try doctors collection first
      let docRef = doc(db, 'doctors', user.uid);
      let snap = await getDoc(docRef);
      
      // If not found in doctors, try users collection
      if (!snap.exists()) {
        docRef = doc(db, 'users', user.uid);
        snap = await getDoc(docRef);
      }
      
      if (snap.exists()) {
        const data = snap.data();
        setProfile({
          name: data.name || '',
          email: data.email || user.email || '',
          specialization: data.specialization || data.specialty || '',
          experience: String(data.experience || ''),
          consultationFee: String(data.consultationFee || data.fees || ''),
          degree: data.degree || data.qualifications || '',
          university: data.university || data.college || '',
          clinicName: data.clinicName || '',
          clinicAddress: data.clinicAddress || data.address || '',
          about: data.about || data.bio || '',
          profilePic: data.profilePic || data.photoURL || '',
          online: data.online !== false,
        });
      }
      setLoading(false);
    };

    fetchProfile();
  }, [user?.uid]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_preset', 'PRESCRIPTIONS');
      formData.append('folder', 'profiles');

      const response = await fetch(
        'https://api.cloudinary.com/v1_1/dwnsgport/image/upload',
        { method: 'POST', body: formData }
      );

      const data = await response.json();
      if (data.secure_url) {
        setProfile({ ...profile, profilePic: data.secure_url });
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!user?.uid) return;

    setSaving(true);
    try {
      const updateData = {
        name: profile.name,
        specialization: profile.specialization,
        specialty: profile.specialization,
        experience: parseInt(profile.experience) || 0,
        consultationFee: parseFloat(profile.consultationFee) || 0,
        fees: parseFloat(profile.consultationFee) || 0,
        degree: profile.degree,
        qualifications: profile.degree,
        university: profile.university,
        college: profile.university,
        clinicName: profile.clinicName,
        clinicAddress: profile.clinicAddress,
        address: profile.clinicAddress,
        about: profile.about,
        bio: profile.about,
        profilePic: profile.profilePic,
        photoURL: profile.profilePic,
        online: profile.online,
        isOnline: profile.online,
        updatedAt: new Date(),
      };

      // Update doctors collection
      await updateDoc(doc(db, 'doctors', user.uid), updateData);
      
      // Also update users collection for consistency
      try {
        await updateDoc(doc(db, 'users', user.uid), updateData);
      } catch (e) {
        console.log('Users collection update skipped');
      }
      
      setEditing(false);
      alert('Profile updated successfully!');
    } catch (error) {
      console.error('Error updating profile:', error);
      alert('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <h1 className="text-3xl md:text-4xl font-bold">My Profile</h1>
          <button
            onClick={() => editing ? handleSave() : setEditing(true)}
            disabled={saving}
            className="bg-primary text-black px-6 py-3 rounded-xl font-semibold hover:opacity-90 transition disabled:opacity-50"
          >
            {saving ? 'Saving...' : editing ? 'Save Changes' : 'Edit Profile'}
          </button>
        </div>

        {/* Profile Card */}
        <div className="glass rounded-2xl p-6 md:p-8 mb-6">
          <div className="flex flex-col md:flex-row items-center gap-6 mb-8">
            <div className="relative">
              {profile.profilePic ? (
                <img 
                  src={profile.profilePic} 
                  alt="Profile" 
                  className="w-24 h-24 rounded-full object-cover border-2 border-primary"
                />
              ) : (
                <div className="w-24 h-24 bg-primary/20 rounded-full flex items-center justify-center border-2 border-primary">
                  <User className="text-primary" size={48} />
                </div>
              )}
              {editing && (
                <label className="absolute bottom-0 right-0 w-8 h-8 bg-primary rounded-full flex items-center justify-center cursor-pointer hover:opacity-90 transition">
                  {uploading ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-black"></div>
                  ) : (
                    <span className="text-black text-lg">+</span>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                    disabled={uploading}
                  />
                </label>
              )}
            </div>
            <div className="text-center md:text-left">
              <h2 className="text-2xl font-bold">Dr. {profile.name}</h2>
              <p className="text-gray-400 mt-1">{profile.email}</p>
              <div className="flex items-center justify-center md:justify-start gap-2 mt-2">
                <span className="px-3 py-1 bg-primary/20 text-primary rounded-lg text-sm font-medium">
                  Verified Doctor
                </span>
                <span className={`px-3 py-1 rounded-lg text-sm font-medium ${
                  profile.online ? 'bg-green-500/20 text-green-400' : 'bg-gray-500/20 text-gray-400'
                }`}>
                  {profile.online ? 'Online' : 'Offline'}
                </span>
              </div>
            </div>
          </div>

          {/* Form Fields */}
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                  <Award size={16} className="text-primary" />
                  Medical Degrees
                </label>
                <input
                  type="text"
                  value={profile.degree}
                  onChange={(e) => setProfile({ ...profile, degree: e.target.value })}
                  disabled={!editing}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50"
                  placeholder="e.g. MBBS, MD"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                  <FileText size={16} className="text-primary" />
                  University
                </label>
                <input
                  type="text"
                  value={profile.university}
                  onChange={(e) => setProfile({ ...profile, university: e.target.value })}
                  disabled={!editing}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50"
                  placeholder="Where you graduated from"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                <Stethoscope size={16} className="text-primary" />
                Specialization
              </label>
              <input
                type="text"
                value={profile.specialization}
                onChange={(e) => setProfile({ ...profile, specialization: e.target.value })}
                disabled={!editing}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50"
                placeholder="e.g. Cardiology"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium mb-2">Experience (Years)</label>
                <input
                  type="number"
                  value={profile.experience}
                  onChange={(e) => setProfile({ ...profile, experience: e.target.value })}
                  disabled={!editing}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50"
                  placeholder="0"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                  <DollarSign size={16} className="text-primary" />
                  Consultation Fee (₹)
                </label>
                <input
                  type="number"
                  value={profile.consultationFee}
                  onChange={(e) => setProfile({ ...profile, consultationFee: e.target.value })}
                  disabled={!editing}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50"
                  placeholder="Amount"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Clinic Name</label>
              <input
                type="text"
                value={profile.clinicName}
                onChange={(e) => setProfile({ ...profile, clinicName: e.target.value })}
                disabled={!editing}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50"
                placeholder="e.g. Apollo Hospital"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                <MapPin size={16} className="text-primary" />
                Clinic Address
              </label>
              <textarea
                value={profile.clinicAddress}
                onChange={(e) => setProfile({ ...profile, clinicAddress: e.target.value })}
                disabled={!editing}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50 min-h-[80px]"
                placeholder="Full location details"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">About Me</label>
              <textarea
                value={profile.about}
                onChange={(e) => setProfile({ ...profile, about: e.target.value })}
                disabled={!editing}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50 min-h-[120px]"
                placeholder="Write a short biography..."
              />
            </div>

            <div className="flex items-center justify-between p-4 bg-white/5 rounded-xl">
              <div>
                <p className="font-medium">Accepting Appointments</p>
                <p className="text-sm text-gray-400">Show as active to patients</p>
              </div>
              <button
                onClick={() => setProfile({ ...profile, online: !profile.online })}
                disabled={!editing}
                className={`relative w-14 h-8 rounded-full transition-colors ${
                  profile.online ? 'bg-primary' : 'bg-gray-600'
                } disabled:opacity-50`}
              >
                <div className={`absolute top-1 left-1 w-6 h-6 bg-white rounded-full transition-transform ${
                  profile.online ? 'translate-x-6' : ''
                }`} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
