import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '../../src/components/ui/Button';
import { StatusBar } from 'expo-status-bar';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, storage } from '../../src/lib/firebase';
import * as ImagePicker from 'expo-image-picker';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

import * as FileSystem from 'expo-file-system/legacy';
import { DocumentIcon, BuildingStorefrontIcon } from 'react-native-heroicons/solid';

export default function RegisterPharmacyScreen() {
  const router = useRouter();

  const [form, setForm] = useState({
    pharmacyName: '',
    phone: '',
    email: '',
    password: '',
    licenseNumber: '',
    pharmacistId: '',
    address: '',
    governorate: '',
    city: '',
  });

  const [documents, setDocuments] = useState({
    pharmacyLicense: null as string | null,
    pharmacistIdCard: null as string | null,
    logo: null as string | null,
  });

  const [uploading, setUploading] = useState(false);

  const pickImage = async (documentType: keyof typeof documents) => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setDocuments(prev => ({ ...prev, [documentType]: result.assets[0].uri }));
      }
    } catch (error) {
      console.error('Image picker error:', error);
      Alert.alert('خطأ', 'فشل اختيار الصورة');
    }
  };

  const getBlobFromUri = (uri: string): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.onload = function () {
        resolve(xhr.response);
      };
      xhr.onerror = function (e) {
        console.log(e);
        reject(new TypeError("Network request failed"));
      };
      xhr.responseType = "blob";
      xhr.open("GET", uri, true);
      xhr.send(null);
    });
  };

  const uploadDocument = async (uri: string, path: string): Promise<string> => {
     try {
        const blob = await getBlobFromUri(uri);
        const storageRef = ref(storage, path);
        
        // Ensure metadata is set if needed (optional but good practice)
        await uploadBytes(storageRef, blob);
        
        // Close blob to release memory
        // @ts-ignore
        if (blob.close) { blob.close(); }

        return await getDownloadURL(storageRef);
    } catch (error) {
        console.error("Upload error:", error);
        throw error;
    }
  };

  const handleRegister = async () => {
    if (!form.pharmacyName || !form.phone || !form.email || !form.password || !form.licenseNumber || !form.pharmacistId || !form.address) {
      Alert.alert('تنبيه', 'يرجى ملء جميع البيانات المطلوبة');
      return;
    }

    if (!documents.pharmacyLicense || !documents.pharmacistIdCard) {
      Alert.alert('تنبيه', 'يرجى رفع صور رخصة الصيدلية وكارنيه النقابة');
      return;
    }

    setUploading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, form.email, form.password);
      const uid = userCredential.user.uid;

      // Upload Documents
      const [licenseUrl, idCardUrl, logoUrl] = await Promise.all([
        uploadDocument(documents.pharmacyLicense, `suppliers/${uid}/pharmacy_license.jpg`),
        uploadDocument(documents.pharmacistIdCard, `suppliers/${uid}/pharmacist_id.jpg`),
        documents.logo ? uploadDocument(documents.logo, `suppliers/${uid}/logo.jpg`) : Promise.resolve(null)
      ]);

      await setDoc(doc(db, 'suppliers', uid), { 
        uid,
        companyName: form.pharmacyName, // Mapping to companyName for consistent schema
        ...form,
        role: 'supplier',
        subtype: 'pharmacy',
        status: 'Pending', 
        createdAt: serverTimestamp(),
        documents: {
          pharmacyLicense: licenseUrl,
          pharmacistIdCard: idCardUrl,
          logo: logoUrl
        }
      });
      
      Alert.alert(
        'تم تسجيل الحساب',
        'تم إرسال طلبك بنجاح. سيقوم فريق الإدارة بمراجعة بيانات الصيدلية وتفعيل الحساب قريباً.',
        [{ text: 'تأكيد', onPress: () => router.replace('/(auth)/login') }]
      );

    } catch (error: any) {
      console.error("Registration Error:", error);
      Alert.alert('خطأ', error.message || 'فشل التسجيل');
    } finally {
      setUploading(false);
    }
  };

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="dark" />
      <ScrollView contentContainerClassName="p-6">
        <View className="items-center mt-6 mb-8">
          <BuildingStorefrontIcon size={48} color="#0d9488" />
          <Text className="text-2xl font-bold text-gray-800 mt-2">عضوية صيدلية</Text>
          <Text className="text-gray-500 mt-2 text-center">انضم إلينا كشريك لبيع الأدوية والمستلزمات</Text>
        </View>

        <View className="space-y-4">
            <View>
                <Text className="text-right font-bold text-gray-700 mb-2">اسم الصيدلية</Text>
                <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="صيدلية ..." onChangeText={t => setForm({...form, pharmacyName: t})} />
            </View>

            <View className="flex-row gap-2">
                <View className="flex-1">
                    <Text className="text-right font-bold text-gray-700 mb-2">رقم الهاتف</Text>
                    <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="01xxxxxxxxx" keyboardType="phone-pad" onChangeText={t => setForm({...form, phone: t})} />
                </View>
                <View className="flex-1">
                    <Text className="text-right font-bold text-gray-700 mb-2">البريد الإلكتروني</Text>
                    <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="info@pharmacy.com" keyboardType="email-address" onChangeText={t => setForm({...form, email: t})} />
                </View>
            </View>

            <View>
                <Text className="text-right font-bold text-gray-700 mb-2">كلمة المرور</Text>
                <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="********" secureTextEntry onChangeText={t => setForm({...form, password: t})} />
            </View>

            <View className="flex-row gap-2">
                 <View className="flex-1">
                    <Text className="text-right font-bold text-gray-700 mb-2">رقم الرخصة</Text>
                    <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="رقم الترخيص" onChangeText={t => setForm({...form, licenseNumber: t})} />
                 </View>
                  <View className="flex-1">
                    <Text className="text-right font-bold text-gray-700 mb-2">رقم كارنيه النقابة</Text>
                    <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="رقم التسجيل" onChangeText={t => setForm({...form, pharmacistId: t})} />
                 </View>
            </View>

            <View>
                <Text className="text-right font-bold text-gray-700 mb-2">العنوان بالتفصيل</Text>
                <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="المنطقة - الشارع - علامة مميزة" onChangeText={t => setForm({...form, address: t})} />
            </View>

            <Text className="text-right font-bold text-gray-700 mt-4 mb-2">المستندات الرسمية</Text>
            
            <TouchableOpacity onPress={() => pickImage('pharmacyLicense')} className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex-row items-center justify-between">
                <View className="flex-row items-center">
                    <DocumentIcon size={24} color="#0d9488" />
                    <Text className="text-gray-700 mr-3">صورة رخصة الصيدلية</Text>
                </View>
                {documents.pharmacyLicense && <Text className="text-teal-600 font-bold">✓</Text>}
            </TouchableOpacity>

             <TouchableOpacity onPress={() => pickImage('pharmacistIdCard')} className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex-row items-center justify-between">
                <View className="flex-row items-center">
                    <DocumentIcon size={24} color="#0d9488" />
                    <Text className="text-gray-700 mr-3">صورة كارنيه النقابة</Text>
                </View>
                {documents.pharmacistIdCard && <Text className="text-teal-600 font-bold">✓</Text>}
            </TouchableOpacity>

            <TouchableOpacity onPress={() => pickImage('logo')} className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex-row items-center justify-between">
                <View className="flex-row items-center">
                    <DocumentIcon size={24} color="#0d9488" />
                    <Text className="text-gray-700 mr-3">شعار الصيدلية (اختياري)</Text>
                </View>
                {documents.logo && <Text className="text-teal-600 font-bold">✓</Text>}
            </TouchableOpacity>

             <Button 
                title={uploading ? "جاري التسجيل..." : "تسجيل حساب صيدلية"}
                onPress={handleRegister}
                disabled={uploading}
                className="mt-6"
             />

             <TouchableOpacity className="mt-4 items-center mb-8" onPress={() => router.back()}>
                <Text className="text-gray-500">إلغاء</Text>
             </TouchableOpacity>

        </View>
      </ScrollView>
    </View>
  );
}
