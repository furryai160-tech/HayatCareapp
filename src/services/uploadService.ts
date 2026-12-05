import * as FileSystem from 'expo-file-system/legacy';
import { db } from '../lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

/**
 * Converts an image from a local URI to Base64 with proper data URI prefix.
 * This completely bypasses Firebase Storage and stores images directly in Firestore.
 * 
 * @param uri Local file URI (e.g. file://...)
 * @returns Base64 string with data URI prefix (data:image/jpeg;base64,...)
 */
export const convertImageToBase64 = async (uri: string): Promise<string> => {
  if (!uri) throw new Error("No URI provided for conversion");

  try {
    console.log(`[UploadService] Converting image to Base64: ${uri}`);
    
    const base64 = await FileSystem.readAsStringAsync(uri, { 
      encoding: FileSystem.EncodingType.Base64 
    });
    
    const dataUri = `data:image/jpeg;base64,${base64}`;
    console.log(`[UploadService] Conversion successful`);
    
    return dataUri;
  } catch (error: any) {
    console.error("[UploadService] Conversion failed:", error);
    throw new Error(error.message || "Image conversion failed");
  }
};

/**
 * Legacy function name for backward compatibility.
 * Now returns Base64 string instead of Storage URL.
 * 
 * @deprecated Use convertImageToBase64 instead
 */
export const uploadImageNative = async (uri: string, path: string): Promise<string> => {
  console.warn('[UploadService] uploadImageNative is deprecated. Returning Base64 instead of uploading to Storage.');
  return await convertImageToBase64(uri);
};

/**
 * Handles the full sign-up flow including image conversions.
 * Converts all images to Base64 for direct Firestore storage.
 */
export const handleSignUpAndUpload = async (
  userData: any, 
  images: { [key: string]: string }, 
  collectionName: string = 'users'
) => {
  try {
    const conversions = [];
    const base64Images: { [key: string]: string } = {};

    // 1. Convert all images to Base64 in parallel
    for (const [key, uri] of Object.entries(images)) {
      if (uri) {
        conversions.push(
          convertImageToBase64(uri).then(base64 => {
            base64Images[key] = base64;
          })
        );
      }
    }

    await Promise.all(conversions);

    // 2. Return Base64 images for Firestore storage
    return base64Images;
  } catch (error) {
    console.error("SignUp/Upload Error:", error);
    throw error;
  }
};
