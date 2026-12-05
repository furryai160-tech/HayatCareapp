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
// Removed FileSystem import as it is no longer needed for uploads

import { DocumentIcon, BuildingOffice2Icon } from 'react-native-heroicons/solid';

export default function RegisterSupplierScreen() {
  const router = useRouter();

  const [form, setForm] = useState({
    companyName: '',
    phone: '',
    email: '',
    password: '',
    taxId: '',
    commercialRegister: '',
    address: '',
    governorate: '',
    city: '',
  });

  const [documents, setDocuments] = useState({
    taxCard: null as string | null,
    commercialRegDoc: null as string | null,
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

  const uploadDocument = async (uri: string, path: string): Promise<string> => {
    const blob: Blob = await new Promise((resolve, reject) => {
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

    try {
      const storageRef = ref(storage, path);
      await uploadBytes(storageRef, blob);
      
      // Close blob to release memory
      // @ts-ignore
      if (blob.close) { blob.close(); }

      return await getDownloadURL(storageRef);
    } catch (error: any) {
       console.error("Upload error detailed:", error);
       if (error.code) console.error("Error Code:", error.code);
       if (error.message) console.error("Error Message:", error.message);
       if (error.serverResponse) console.error("Server Response:", error.serverResponse);
       throw error;
    }
  };

  const handleRegister = async () => {
    if (!form.companyName || !form.phone || !form.email || !form.password || !form.taxId || !form.commercialRegister || !form.address) {
      Alert.alert('تنبيه', 'يرجى ملء جميع البيانات المطلوبة');
      return;
    }

    if (!documents.taxCard || !documents.commercialRegDoc) {
      Alert.alert('تنبيه', 'يرجى رفع صور السجل التجاري والبطاقة الضريبية');
      return;
    }

    setUploading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, form.email, form.password);
      const uid = userCredential.user.uid;

      // Upload Documents
      const [taxCardUrl, commRegUrl, logoUrl] = await Promise.all([
        uploadDocument(documents.taxCard, `suppliers/${uid}/tax_card.jpg`),
        uploadDocument(documents.commercialRegDoc, `suppliers/${uid}/commercial_register.jpg`),
        documents.logo ? uploadDocument(documents.logo, `suppliers/${uid}/logo.jpg`) : Promise.resolve(null)
      ]);

      await setDoc(doc(db, 'providers', uid), { // Storing in providers collection but with role='supplier' for easier login management or separate 'suppliers' collection? 
        // Plan says 'suppliers' or 'users'. 
        // To simplify login logic that checks 'users' then 'providers', if we add a 3rd collection we need to update login. 
        // Let's store in 'providers' OR 'suppliers'. 
        // Decision: Store in 'suppliers' collection to keep business logic separate, and I'll update Login screen.
        uid,
        ...form,
        role: 'supplier',
        status: 'Pending', // Needs admin approval
        createdAt: serverTimestamp(),
        documents: {
          taxCard: taxCardUrl,
          commercialRegister: commRegUrl,
          logo: logoUrl
        }
      });
      
      Alert.alert(
        'تم تسجيل الحساب',
        'تم إرسال طلبك بنجاح. سيقوم فريق الإدارة بمراجعة بيانات الشركة وتفعيل الحساب قريباً.',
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
          <BuildingOffice2Icon size={48} color="#0d9488" />
          <Text className="text-2xl font-bold text-gray-800 mt-2">تسجيل شركة / مورد</Text>
          <Text className="text-gray-500 mt-2 text-center">انضم إلينا لبيع الأجهزة والمستلزمات الطبية</Text>
        </View>

        <View className="space-y-4">
            <View>
                <Text className="text-right font-bold text-gray-700 mb-2">اسم الشركة / المورد</Text>
                <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="اسم الشركة الرسمي" onChangeText={t => setForm({...form, companyName: t})} />
            </View>

            <View className="flex-row gap-2">
                <View className="flex-1">
                    <Text className="text-right font-bold text-gray-700 mb-2">رقم الهاتف</Text>
                    <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="01xxxxxxxxx" keyboardType="phone-pad" onChangeText={t => setForm({...form, phone: t})} />
                </View>
                <View className="flex-1">
                    <Text className="text-right font-bold text-gray-700 mb-2">البريد الإلكتروني</Text>
                    <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="info@company.com" keyboardType="email-address" onChangeText={t => setForm({...form, email: t})} />
                </View>
            </View>

            <View>
                <Text className="text-right font-bold text-gray-700 mb-2">كلمة المرور</Text>
                <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="********" secureTextEntry onChangeText={t => setForm({...form, password: t})} />
            </View>

            <View className="flex-row gap-2">
                 <View className="flex-1">
                    <Text className="text-right font-bold text-gray-700 mb-2">السجل التجاري</Text>
                    <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="رقم السجل" onChangeText={t => setForm({...form, commercialRegister: t})} />
                 </View>
                  <View className="flex-1">
                    <Text className="text-right font-bold text-gray-700 mb-2">الرقم الضريبي</Text>
                    <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="000-000-000" onChangeText={t => setForm({...form, taxId: t})} />
                 </View>
            </View>

            <View>
                <Text className="text-right font-bold text-gray-700 mb-2">العنوان الرئيسي</Text>
                <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="العنوان بالتفصيل" onChangeText={t => setForm({...form, address: t})} />
            </View>

            <Text className="text-right font-bold text-gray-700 mt-4 mb-2">المستندات الرسمية</Text>
            
            <TouchableOpacity onPress={() => pickImage('taxCard')} className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex-row items-center justify-between">
                <View className="flex-row items-center">
                    <DocumentIcon size={24} color="#0d9488" />
                    <Text className="text-gray-700 mr-3">صورة البطاقة الضريبية</Text>
                </View>
                {documents.taxCard && <Text className="text-teal-600 font-bold">✓</Text>}
            </TouchableOpacity>

             <TouchableOpacity onPress={() => pickImage('commercialRegDoc')} className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex-row items-center justify-between">
                <View className="flex-row items-center">
                    <DocumentIcon size={24} color="#0d9488" />
                    <Text className="text-gray-700 mr-3">صورة السجل التجاري</Text>
                </View>
                {documents.commercialRegDoc && <Text className="text-teal-600 font-bold">✓</Text>}
            </TouchableOpacity>

            <TouchableOpacity onPress={() => pickImage('logo')} className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex-row items-center justify-between">
                <View className="flex-row items-center">
                    <DocumentIcon size={24} color="#0d9488" />
                    <Text className="text-gray-700 mr-3">شعار الشركة (اختياري)</Text>
                </View>
                {documents.logo && <Text className="text-teal-600 font-bold">✓</Text>}
            </TouchableOpacity>

             <Button 
                title={uploading ? "جاري التسجيل..." : "تسجيل حساب شركة"}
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
