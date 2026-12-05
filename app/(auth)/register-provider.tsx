import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Alert, Image, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Button } from '../../src/components/ui/Button';
import { StatusBar } from 'expo-status-bar';
import { collection, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { db, auth, storage } from '../../src/lib/firebase';
import * as ImagePicker from 'expo-image-picker';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { CameraIcon, DocumentIcon } from 'react-native-heroicons/solid';

export default function RegisterProviderScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const isStudent = params.type === 'student';

  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    password: '',
    specialty: isStudent ? 'طالب تمريض / رعاية' : '',
    licenseNumber: '',
    governorate: '',
    city: '',
  });

  const [documents, setDocuments] = useState({
    idFront: null as string | null,
    idBack: null as string | null,
    criminalRecord: null as string | null,
    professionalLicense: null as string | null,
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
    } catch (error) {
       console.error("Upload error:", error);
       throw error;
    }
  };

  const handleRegister = async () => {
    // Validate all fields including licenseNumber
    if (!form.name || !form.phone || !form.specialty || !form.email || !form.password || !form.governorate || !form.city || !form.licenseNumber) {
      Alert.alert('تنبيه', 'يرجى ملء جميع الحقول المطلوبة بما في ذلك رقم الترخيص');
      return;
    }

    // Validate documents
    if (!documents.idFront || !documents.idBack || !documents.criminalRecord || !documents.professionalLicense) {
      Alert.alert('تنبيه', 'يرجى رفع جميع المستندات المطلوبة');
      return;
    }

    setUploading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, form.email, form.password);
      const uid = userCredential.user.uid;

      // Upload Documents to Storage
      const [idFrontUrl, idBackUrl, criminalRecordUrl, professionalLicenseUrl] = await Promise.all([
        uploadDocument(documents.idFront!, `providers/${uid}/id_front.jpg`),
        uploadDocument(documents.idBack!, `providers/${uid}/id_back.jpg`),
        uploadDocument(documents.criminalRecord!, `providers/${uid}/criminal_record.jpg`),
        uploadDocument(documents.professionalLicense!, `providers/${uid}/professional_license.jpg`),
      ]);

      await setDoc(doc(db, 'providers', uid), {
        ...form,
        city: form.city.trim(),
        governorate: form.governorate.trim(),
        uid,
        role: 'provider',
        status: 'pending',
        createdAt: serverTimestamp(),
        type: form.specialty,
        // Store URLs instead of Base64
        documents: {
            idFront: idFrontUrl,
            idBack: idBackUrl,
            criminalRecord: criminalRecordUrl,
            professionalLicense: professionalLicenseUrl
        }
      });
      
      // Navigate to Face Verification (Pass URLs or Local URIs? Local for now as verify screen might upload again or just use camera)
      // Actually Face Verification usually needs just the Selfie.
      // We'll pass the UID.
      Alert.alert(
        'تم تسجيل البيانات',
        'يرجى إتمام خطوة التحقق من الهوية (صورة الوجه) لتفعيل حسابك.',
        [
            { 
                text: 'متابعة', 
                onPress: () => router.replace({
                    pathname: '/(auth)/face-verification',
                    params: { 
                        uid, 
                        specialty: form.specialty,
                        // Pass URLs so next screen knows they are uploaded?
                        idFrontUrl 
                    }
                })
            }
        ]
      );
    } catch (error: any) {
      console.error("Registration Error:", error);
      
      let errorMessage = 'حدث خطأ غير متوقع';
      if (error.code === 'auth/email-already-in-use') {
        errorMessage = 'البريد الإلكتروني مستخدم بالفعل';
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = 'البريد الإلكتروني غير صحيح';
      } else if (error.code === 'auth/weak-password') {
        errorMessage = 'كلمة المرور ضعيفة (يجب أن تكون 6 أحرف على الأقل)';
      } else if (error.code === 'auth/operation-not-allowed') {
        errorMessage = 'التسجيل غير مفعل. يرجى تفعيل Email/Password في Firebase Console.';
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      Alert.alert('فشل التسجيل', errorMessage);
    } finally {
      setUploading(false);
    }
  };

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="dark" />
      <ScrollView contentContainerClassName="p-6">
        <View className="items-center mt-6 mb-8">
          <Text className="text-2xl font-bold text-gray-800">انضم كشريك رعاية</Text>
          <Text className="text-gray-500 mt-2 text-center">سجل بياناتك وابدأ في تقديم الرعاية</Text>
        </View>

        <View className="space-y-4">
          <View>
            <Text className="text-right font-bold text-gray-700 mb-2">الاسم ثلاثي</Text>
            <TextInput 
              className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right"
              placeholder="الاسم كما في الهوية"
              onChangeText={t => setForm({...form, name: t})}
            />
          </View>
          
          <View>
            <Text className="text-right font-bold text-gray-700 mb-2">رقـم الـهاتف</Text>
            <TextInput 
              className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right"
              placeholder="01xxxxxxxxx"
              keyboardType="phone-pad"
              onChangeText={t => setForm({...form, phone: t})}
            />
          </View>

          <View className="flex-row gap-2">
            <View className="flex-1">
              <Text className="text-right font-bold text-gray-700 mb-2">المديـنـة / المركز</Text>
              <TextInput 
                className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right"
                placeholder="مثال: مدينة نصر"
                onChangeText={t => setForm({...form, city: t})}
              />
            </View>
            <View className="flex-1">
              <Text className="text-right font-bold text-gray-700 mb-2">المحافظة</Text>
              <TextInput 
                className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right"
                placeholder="مثال: القاهرة"
                onChangeText={t => setForm({...form, governorate: t})}
              />
            </View>
          </View>

          <View>
            <Text className="text-right font-bold text-gray-700 mb-2">البريد الإلكتروني</Text>
            <TextInput 
              className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right"
              placeholder="example@email.com"
              keyboardType="email-address"
              autoCapitalize="none"
              onChangeText={t => setForm({...form, email: t})}
            />
          </View>

          <View>
            <Text className="text-right font-bold text-gray-700 mb-2">كلمة المرور</Text>
            <TextInput 
              className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right"
              placeholder="********"
              secureTextEntry
              onChangeText={t => setForm({...form, password: t})}
            />
          </View>

          <View>
            <Text className="text-right font-bold text-gray-700 mb-2">التخصص</Text>
            <TextInput 
              className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right"
              placeholder="ممرض، طبيب، علاج طبيعي..."
              onChangeText={t => setForm({...form, specialty: t})}
            />
          </View>

          <View>
            <Text className="text-right font-bold text-gray-700 mb-2">رقم ترخيص المزاولة</Text>
            <TextInput 
              className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right"
              placeholder="رقم البطاقة المهنية"
              onChangeText={t => setForm({...form, licenseNumber: t})}
            />
          </View>

          <View className="space-y-3 mt-4">
            <Text className="text-right font-bold text-gray-700 mb-2">المستندات المطلوبة</Text>
            
            {/* ID Front */}
            <TouchableOpacity 
              onPress={() => pickImage('idFront')}
              className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex-row items-center justify-between"
            >
              <View className="flex-row items-center">
                <DocumentIcon size={24} color="#0d9488" />
                <Text className="text-gray-700 mr-3">البطاقة الشخصية (الوجه الأمامي)</Text>
              </View>
              {documents.idFront && <Text className="text-teal-600 font-bold">✓</Text>}
            </TouchableOpacity>

            {/* ID Back */}
            <TouchableOpacity 
              onPress={() => pickImage('idBack')}
              className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex-row items-center justify-between"
            >
              <View className="flex-row items-center">
                <DocumentIcon size={24} color="#0d9488" />
                <Text className="text-gray-700 mr-3">البطاقة الشخصية (الوجه الخلفي)</Text>
              </View>
              {documents.idBack && <Text className="text-teal-600 font-bold">✓</Text>}
            </TouchableOpacity>

            {/* Criminal Record */}
            <TouchableOpacity 
              onPress={() => pickImage('criminalRecord')}
              className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex-row items-center justify-between"
            >
              <View className="flex-row items-center">
                <DocumentIcon size={24} color="#0d9488" />
                <Text className="text-gray-700 mr-3">فيش وتشبيه</Text>
              </View>
              {documents.criminalRecord && <Text className="text-teal-600 font-bold">✓</Text>}
            </TouchableOpacity>

            {/* Professional License */}
            <TouchableOpacity 
              onPress={() => pickImage('professionalLicense')}
              className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex-row items-center justify-between"
            >
              <View className="flex-row items-center">
                <DocumentIcon size={24} color="#0d9488" />
                <Text className="text-gray-700 mr-3">كارنيه المهنة / الترخيص</Text>
              </View>
              {documents.professionalLicense && <Text className="text-teal-600 font-bold">✓</Text>}
            </TouchableOpacity>
          </View>

          {uploading && (
            <View className="mt-4 items-center">
              <ActivityIndicator size="large" color="#0d9488" />
              <Text className="text-teal-600 mt-2">جاري رفع المستندات...</Text>
            </View>
          )}

          <Button 
            title={uploading ? "جاري الرفع..." : "إرسال طلب الانضمام"}
            onPress={handleRegister} 
            className="mt-6"
            disabled={uploading}
          />
        </View>

        <TouchableOpacity 
          className="mt-6 items-center pb-8"
          onPress={() => router.back()}
        >
          <Text className="text-gray-400">إلغاء والعودة</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}
