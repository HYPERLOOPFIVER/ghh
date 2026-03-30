const CLOUDINARY_CLOUD_NAME = 'your_cloud_name'; // replace
const CLOUDINARY_UPLOAD_PRESET = 'your_preset';  // replace (unsigned preset)

export async function uploadToCloudinary(imageUri: string): Promise<string> {
  const formData = new FormData();
  formData.append('file', {
    uri: imageUri,
    type: 'image/jpeg',
    name: 'prescription.jpg',
  } as any);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  formData.append('folder', 'prescriptions');

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    { method: 'POST', body: formData }
  );
  const data = await res.json();
  if (!data.secure_url) throw new Error('Cloudinary upload failed');
  return data.secure_url;
}