// cloudinary.ts
import * as FileSystem from 'expo-file-system';

// Cloudinary Configuration - REPLACE WITH YOUR DETAILS
const CLOUDINARY_CLOUD_NAME = 'dwnsgport'; // Replace with your cloud name
const CLOUDINARY_UPLOAD_PRESET = 'PRESCRIPTIONS'; // Replace with your upload preset

interface UploadResult {
  secure_url: string;
  public_id: string;
  pdf_url: string;
  image_url: string;
}

// Upload image to Cloudinary and convert to PDF
export async function uploadPrescriptionToCloudinary(imageUri: string): Promise<UploadResult> {
  try {
    console.log('Starting Cloudinary upload...');
    
    // Get image as base64
    const base64 = await FileSystem.readAsStringAsync(imageUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    
    // Create form data for upload
    const formData = new FormData();
    formData.append('file', `data:image/jpeg;base64,${base64}`);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    formData.append('folder', 'prescriptions');
    
    // Upload to Cloudinary
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
      {
        method: 'POST',
        body: formData,
      }
    );
    
    const data = await response.json();
    
    if (!data.secure_url) {
      throw new Error('Upload failed');
    }
    
    console.log('Upload successful:', data.secure_url);
    
    // Generate PDF URL (Cloudinary can deliver any image as PDF)
    const pdfUrl = data.secure_url.replace(/\.[^/.]+$/, '.pdf');
    
    return {
      secure_url: data.secure_url,
      public_id: data.public_id,
      image_url: data.secure_url,
      pdf_url: pdfUrl,
    };
    
  } catch (error) {
    console.error('Cloudinary upload error:', error);
    throw error;
  }
}

// Optional: Upload multiple pages as single PDF
export async function uploadMultiplePages(images: string[]): Promise<UploadResult[]> {
  const uploads = await Promise.all(images.map(img => uploadPrescriptionToCloudinary(img)));
  return uploads;
}