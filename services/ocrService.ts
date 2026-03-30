// ocrService.ts - Optimized for Zivante Prescription Form
import * as ImageManipulator from 'expo-image-manipulator';

interface PrescriptionData {
  diagnosis: string;
  medicines: Array<{
    name: string;
    dosage: string;
    frequency: string;
    duration: string;
    instructions: string;
  }>;
  labTests: string;
  advice: string;
  existingConditions: string;
  followUpDate: string;
  followUpNotes: string;
  rawText?: string;
}

// Preprocess image for better OCR
async function preprocessImage(imageUri: string): Promise<string> {
  try {
    const processed = await ImageManipulator.manipulateAsync(
      imageUri,
      [
        { resize: { width: 1600 } },
        { rotate: 0 },
      ],
      {
        compress: 0.9,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      }
    );
    return processed.base64 || processed.uri;
  } catch (error) {
    console.error('Image preprocessing error:', error);
    return imageUri;
  }
}

// Main OCR function
export async function ocrWithTesseract(imageUri: string): Promise<PrescriptionData> {
  try {
    console.log('Starting OCR for Zivante prescription form...');
    const processedImage = await preprocessImage(imageUri);
    const ocrResult = await performOCR(processedImage);
    const parsed = parseZivanteForm(ocrResult);
    return parsed;
  } catch (error) {
    console.error('OCR Error:', error);
    return getEmptyPrescription();
  }
}

async function performOCR(base64Image: any): Promise<string> {
  try {
    const base64Data = typeof base64Image === 'string' && base64Image.includes('base64,')
      ? base64Image.split('base64,')[1]
      : base64Image;
    
    const response = await fetch('https://api.ocr.space/parse/image', {
      method: 'POST',
      headers: {
        'apikey': 'helloworld',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        'base64Image': `data:image/jpeg;base64,${base64Data}`,
        'language': 'eng',
        'OCREngine': '2',
        'scale': 'true',
        'detectOrientation': 'true',
        'isTable': 'true',
      }).toString(),
    });
    
    const data = await response.json();
    
    if (data.IsErroredOnProcessing) {
      throw new Error(data.ErrorMessage?.[0] || 'OCR failed');
    }
    
    const parsedText = data.ParsedResults?.[0]?.ParsedText || '';
    console.log('OCR Extracted Text Length:', parsedText.length);
    
    return parsedText;
  } catch (error) {
    console.error('OCR API Error:', error);
    return '';
  }
}

// Parse Zivante form structure
function parseZivanteForm(ocrText: string): PrescriptionData {
  const result: PrescriptionData = {
    diagnosis: '',
    medicines: [],
    labTests: '',
    advice: '',
    existingConditions: '',
    followUpDate: '',
    followUpNotes: '',
    rawText: ocrText,
  };
  
  const lines = ocrText.split('\n').map(l => l.trim()).filter(l => l);
  const fullText = ocrText.toLowerCase();
  
  // Extract Existing Conditions / Allergies
  const conditionsIndex = fullText.indexOf('existing conditions');
  const allergiesIndex = fullText.indexOf('allergies');
  if (conditionsIndex !== -1 || allergiesIndex !== -1) {
    const startIdx = Math.max(conditionsIndex, allergiesIndex);
    const endIdx = fullText.indexOf('diagnosis', startIdx);
    if (endIdx !== -1) {
      result.existingConditions = fullText.substring(startIdx + 20, endIdx).trim();
    }
  }
  
  // Extract DIAGNOSIS
  const diagnosisIndex = fullText.indexOf('diagnosis');
  if (diagnosisIndex !== -1) {
    const startIdx = diagnosisIndex + 9;
    const endIdx = fullText.indexOf('medicines', startIdx);
    if (endIdx !== -1) {
      result.diagnosis = fullText.substring(startIdx, endIdx).trim();
    } else {
      result.diagnosis = fullText.substring(startIdx, startIdx + 200).trim();
    }
  }
  
  // Extract MEDICINES
  const medicinesIndex = fullText.indexOf('medicines');
  const labTestsIndex = fullText.indexOf('lab tests');
  if (medicinesIndex !== -1 && labTestsIndex !== -1) {
    const medicinesText = fullText.substring(medicinesIndex, labTestsIndex);
    result.medicines = extractMedicinesFromText(medicinesText);
  }
  
  // Extract LAB TESTS
  const labIndex = fullText.indexOf('lab tests');
  const signatureIndex = fullText.indexOf('doctor\'s signature');
  if (labIndex !== -1) {
    const startIdx = labIndex + 9;
    const endIdx = signatureIndex !== -1 ? signatureIndex : startIdx + 200;
    result.labTests = fullText.substring(startIdx, endIdx).trim();
  }
  
  // Extract ADVICE
  const adviceKeywords = ['advice', 'instructions', 'recommendations'];
  for (const keyword of adviceKeywords) {
    const idx = fullText.indexOf(keyword);
    if (idx !== -1) {
      const endIdx = Math.min(idx + 150, fullText.length);
      result.advice += fullText.substring(idx + keyword.length, endIdx).trim() + '\n';
    }
  }
  
  // Clean up
  result.diagnosis = cleanText(result.diagnosis);
  result.existingConditions = cleanText(result.existingConditions);
  result.labTests = cleanText(result.labTests);
  result.advice = cleanText(result.advice);
  
  if (result.medicines.length === 0) {
    result.medicines = [{ name: '', dosage: '', frequency: '', duration: '', instructions: '' }];
  }
  
  return result;
}

function extractMedicinesFromText(text: string): Array<any> {
  const medicines: Array<any> = [];
  const lines = text.split('\n');
  let currentMedicine: any = null;
  
  for (let line of lines) {
    line = line.trim();
    if (!line) continue;
    
    const numberMatch = line.match(/^(\d+)\./);
    if (numberMatch) {
      if (currentMedicine && currentMedicine.name) {
        medicines.push(currentMedicine);
      }
      currentMedicine = {
        name: line.replace(/^\d+\.\s*/, '').trim(),
        dosage: '',
        frequency: '',
        duration: '',
        instructions: ''
      };
      continue;
    }
    
    if (currentMedicine) {
      const dosageMatch = line.match(/(\d+(?:\.\d+)?)\s*(mg|ml|gm|mcg)/i);
      if (dosageMatch && !currentMedicine.dosage) {
        currentMedicine.dosage = dosageMatch[0];
      }
      
      const freqMatch = line.match(/(\d+)\s*(?:times?|x)\s*(?:per|a)\s*(day|week|month)|(once|twice|thrice)\s*(daily|weekly)/i);
      if (freqMatch && !currentMedicine.frequency) {
        currentMedicine.frequency = freqMatch[0];
      }
      
      const durationMatch = line.match(/for\s+(\d+)\s*(?:day|week|month)s?/i);
      if (durationMatch && !currentMedicine.duration) {
        currentMedicine.duration = durationMatch[0];
      }
    }
  }
  
  if (currentMedicine && currentMedicine.name) {
    medicines.push(currentMedicine);
  }
  
  return medicines;
}

function cleanText(text: string): string {
  return text
    .replace(/[^\w\s,.-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getEmptyPrescription(): PrescriptionData {
  return {
    diagnosis: '',
    medicines: [{ name: '', dosage: '', frequency: '', duration: '', instructions: '' }],
    labTests: '',
    advice: '',
    existingConditions: '',
    followUpDate: '',
    followUpNotes: '',
  };
}