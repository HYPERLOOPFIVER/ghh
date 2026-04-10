'use client';

import { useEffect, useState } from 'react';
import { doc, getDoc, updateDoc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuthStore } from '@/lib/store';
import Navbar from '@/components/Navbar';
import PatientBottomNav from '@/components/PatientBottomNav';
import { User, Mail, Phone, MapPin, Calendar, Activity, Edit, Save } from 'lucide-react';

export default function PatientProfile() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [profile, setProfile] = useState({
    name: '',
    email: '',
    phone: '',
    age: '',
    gender: '',
    bloodGroup: '',
    address: '',
    emergencyContact: '',
    emergencyName: '',
    allergies: '',
    chronicConditions: '',
    profilePic: '',
  });

  useEffect(() => {
    if (user?.uid) {
      fetchProfile();
    }
  }, [user?.uid]);

  const fetchProfile = async () => {
    try {
      const docSnap = await getDoc(doc(db, 'users', user!.uid));
      if (docSnap.exists()) {
        const data = docSnap.data();
        setProfile({
          name: data.name || '',
          email: data.email || user?.email || '',
          phone: data.phone || '',
          age: String(data.age || ''),
          gender: data.gender || '',
          bloodGroup: data.bloodGroup || '',
          address: typeof data.address === 'object' ? data.address.formatted || '' : data.address || '',
          emergencyContact: data.emergencyContact || '',
          emergencyName: data.emergencyName || '',
          allergies: data.allergies || '',
          chronicConditions: data.chronicConditions || '',
          profilePic: data.profilePic || data.photoURL || '',
        });
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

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
        phone: profile.phone,
        age: parseInt(profile.age) || 0,
        gender: profile.gender,
        bloodGroup: profile.bloodGroup,
        address: profile.address,
        emergencyContact: profile.emergencyContact,
        emergencyName: profile.emergencyName,
        allergies: profile.allergies,
        chronicConditions: profile.chronicConditions,
        profilePic: profile.profilePic,
        photoURL: profile.profilePic,
        updatedAt: new Date(),
      };

      await setDoc(doc(db, 'users', user.uid), updateData, { merge: true });
      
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
    <>
      <div className="min-h-screen pb-20 lg:pb-0">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
            <h1 className="text-3xl font-bold">My Profile</h1>
            <button
              onClick={() => editing ? handleSave() : setEditing(true)}
              disabled={saving}
              className="bg-primary text-black px-6 py-3 rounded-xl font-semibold hover:opacity-90 transition disabled:opacity-50 flex items-center gap-2"
            >
              {saving ? 'Saving...' : editing ? <><Save size={20} /> Save Changes</> : <><Edit size={20} /> Edit Profile</>}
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
                    className="w-24 h-24 rounded-full object-cover border-4 border-primary"
                  />
                ) : (
                  <div className="w-24 h-24 bg-primary/20 rounded-full flex items-center justify-center border-4 border-primary">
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
                <h2 className="text-2xl font-bold">{profile.name || 'User'}</h2>
                <p className="text-gray-400 mt-1">{profile.email}</p>
              </div>
            </div>

            {/* Form Fields */}
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                    <User size={16} className="text-primary" />
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    disabled={!editing}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50"
                    placeholder="Your name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                    <Mail size={16} className="text-primary" />
                    Email
                  </label>
                  <input
                    type="email"
                    value={profile.email}
                    disabled
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 opacity-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                    <Phone size={16} className="text-primary" />
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={profile.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    disabled={!editing}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50"
                    placeholder="+91 1234567890"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                    <Calendar size={16} className="text-primary" />
                    Age
                  </label>
                  <input
                    type="number"
                    value={profile.age}
                    onChange={(e) => setProfile({ ...profile, age: e.target.value })}
                    disabled={!editing}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50"
                    placeholder="25"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium mb-2">Gender</label>
                  <select
                    value={profile.gender}
                    onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
                    disabled={!editing}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50"
                  >
                    <option value="" className="bg-[#1A1A1E]">Select Gender</option>
                    <option value="male" className="bg-[#1A1A1E]">Male</option>
                    <option value="female" className="bg-[#1A1A1E]">Female</option>
                    <option value="other" className="bg-[#1A1A1E]">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                    <Activity size={16} className="text-primary" />
                    Blood Group
                  </label>
                  <select
                    value={profile.bloodGroup}
                    onChange={(e) => setProfile({ ...profile, bloodGroup: e.target.value })}
                    disabled={!editing}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50"
                  >
                    <option value="" className="bg-[#1A1A1E]">Select Blood Group</option>
                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bg => (
                      <option key={bg} value={bg} className="bg-[#1A1A1E]">{bg}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                  <MapPin size={16} className="text-primary" />
                  Address
                </label>
                <textarea
                  value={profile.address}
                  onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                  disabled={!editing}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50 min-h-[80px]"
                  placeholder="Your full address"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium mb-2">Emergency Contact Name</label>
                  <input
                    type="text"
                    value={profile.emergencyName}
                    onChange={(e) => setProfile({ ...profile, emergencyName: e.target.value })}
                    disabled={!editing}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50"
                    placeholder="Contact person name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Emergency Contact Number</label>
                  <input
                    type="tel"
                    value={profile.emergencyContact}
                    onChange={(e) => setProfile({ ...profile, emergencyContact: e.target.value })}
                    disabled={!editing}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50"
                    placeholder="+91 1234567890"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Allergies</label>
                <textarea
                  value={profile.allergies}
                  onChange={(e) => setProfile({ ...profile, allergies: e.target.value })}
                  disabled={!editing}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50 min-h-[80px]"
                  placeholder="List any allergies (medications, food, etc.)"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Chronic Conditions</label>
                <textarea
                  value={profile.chronicConditions}
                  onChange={(e) => setProfile({ ...profile, chronicConditions: e.target.value })}
                  disabled={!editing}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition disabled:opacity-50 min-h-[80px]"
                  placeholder="List any chronic conditions (diabetes, hypertension, etc.)"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
      <PatientBottomNav />
    </>
  );
}
