import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, TextInput, ScrollView, ActivityIndicator, Alert, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { UserIcon, PhoneIcon, MapPinIcon, PencilIcon, CheckIcon, XMarkIcon, IdentificationIcon } from 'react-native-heroicons/outline';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import * as ImagePicker from 'expo-image-picker';
import { auth, db, storage } from '../../../src/lib/firebase';
import { CameraIcon } from 'react-native-heroicons/solid';

export default function ProfileScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  
  // User data
  const [userData, setUserData] = useState<any>({
    name: '',
    phone: '',
    city: '',
    governorate: '',
    address: '',
    image: null,
    idCardImage: null
  });

  // Edit form data
  const [formData, setFormData] = useState({ ...userData });

  useEffect(() => {
    fetchUserData();
  }, []);

  const [uploadingImage, setUploadingImage] = useState(false);

  const fetchUserData = async () => {
    if (!auth.currentUser) return;
    
    try {
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        const userInfo = {
          name: data.name || '',
          phone: data.phone || '',
          city: data.city || '',
          governorate: data.governorate || '',
          address: data.address || '',
          image: data.image || null,
          idCardImage: data.idCardImage || null
        };
        setUserData(userInfo);
        setFormData(userInfo);
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleImagePick = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('عذراً', 'نحتاج إلى صلاحية الوصول للصور لتغيير الصورة الشخصية');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (!result.canceled && result.assets[0].uri && auth.currentUser) {
        setUploadingImage(true);
        const uri = result.assets[0].uri;
        
        // Upload to Firebase
        const response = await fetch(uri);
        const blob = await response.blob();
        const filename = `avatars/${auth.currentUser.uid}/${Date.now()}.jpg`;
        const storageRef = ref(storage, filename);
        
        await uploadBytes(storageRef, blob);
        const downloadUrl = await getDownloadURL(storageRef);

        // Update Firestore
        await updateDoc(doc(db, 'users', auth.currentUser.uid), {
          image: downloadUrl
        });

        // Update Local State
        setUserData(prev => ({ ...prev, image: downloadUrl }));
        setUploadingImage(false);
        Alert.alert('نجاح', 'تم تحديث الصورة الشخصية');
      }
    } catch (error) {
      console.error(error);
      Alert.alert('خطأ', 'حدث خطأ أثناء رفع الصورة');
      setUploadingImage(false);
    }
  };

  const handleIdCardPick = async () => {
    try {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('عذراً', 'نحتاج إلى صلاحية الوصول للصور لرفع صورة البطاقة');
            return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.8,
        });

        if (!result.canceled && result.assets[0].uri && auth.currentUser) {
            setSaving(true);
            const uri = result.assets[0].uri;
            
            // Upload to Firebase
            const response = await fetch(uri);
            const blob = await response.blob();
            const filename = `id_cards/${auth.currentUser.uid}/${Date.now()}.jpg`;
            const storageRef = ref(storage, filename);
            
            await uploadBytes(storageRef, blob);
            const downloadUrl = await getDownloadURL(storageRef);

            // Update Firestore
            await updateDoc(doc(db, 'users', auth.currentUser.uid), {
                idCardImage: downloadUrl
            });

            // Update Local State
            setUserData(prev => ({ ...prev, idCardImage: downloadUrl }));
            Alert.alert('نجاح', 'تم رفع صورة البطاقة بنجاح');
            setSaving(false);
        }
    } catch (error) {
        console.error(error);
        Alert.alert('خطأ', 'حدث خطأ أثناء رفع صورة البطاقة');
        setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!auth.currentUser) return;
    
    // Validation
    if (!formData.name.trim()) {
      Alert.alert('تنبيه', 'يرجى إدخال الاسم');
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        name: formData.name,
        phone: formData.phone,
        city: formData.city,
        governorate: formData.governorate,
        address: formData.address
      });
      
      setUserData(formData);
      setEditing(false);
      Alert.alert('نجح', 'تم تحديث البيانات بنجاح');
    } catch (error) {
      console.error('Error updating profile:', error);
      Alert.alert('خطأ', 'حدث خطأ أثناء التحديث');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setFormData(userData);
    setEditing(false);
  };

  const handleLogout = async () => {
    try {
      await auth.signOut();
      router.replace('/(auth)/login');
    } catch (error) {
      console.error(error);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#0d9488" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-50">
      <StatusBar style="dark" />
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View className="bg-gradient-to-b from-teal-600 to-teal-500 pt-16 pb-8 px-6 rounded-b-3xl">
          <View className="items-center">
            <View className="relative mb-4">
              <View className="w-24 h-24 bg-white rounded-full items-center justify-center shadow-lg overflow-hidden border-4 border-teal-100">
                {uploadingImage ? (
                   <ActivityIndicator color="#0d9488" />
                ) : userData.image ? (
                   <Image source={{ uri: userData.image }} className="w-full h-full" />
                ) : (
                   <Text className="text-4xl font-bold text-teal-600">
                     {userData.name ? userData.name[0].toUpperCase() : 'U'}
                   </Text>
                )}
              </View>
              <TouchableOpacity 
                onPress={handleImagePick}
                className="absolute bottom-0 right-0 bg-white p-2 rounded-full shadow-md"
              >
                <CameraIcon size={16} color="#0d9488" />
              </TouchableOpacity>
            </View>
            <Text className="text-white text-2xl font-bold mb-1">{userData.name || 'المستخدم'}</Text>
            <Text className="text-teal-100 text-sm">{auth.currentUser?.email}</Text>
          </View>
        </View>

        {/* Edit/Save Buttons */}
        <View className="px-6 mt-6">
          {!editing ? (
            <TouchableOpacity
              onPress={() => setEditing(true)}
              className="bg-teal-600 py-3 rounded-xl flex-row-reverse items-center justify-center shadow-sm"
            >
              <PencilIcon size={20} color="white" />
              <Text className="text-white font-bold mr-2">تعديل البيانات</Text>
            </TouchableOpacity>
          ) : (
            <View className="flex-row-reverse gap-3">
              <TouchableOpacity
                onPress={handleSave}
                disabled={saving}
                className="flex-1 bg-teal-600 py-3 rounded-xl flex-row-reverse items-center justify-center shadow-sm"
              >
                {saving ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <>
                    <CheckIcon size={20} color="white" />
                    <Text className="text-white font-bold mr-2">حفظ</Text>
                  </>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCancel}
                disabled={saving}
                className="flex-1 bg-gray-200 py-3 rounded-xl flex-row-reverse items-center justify-center"
              >
                <XMarkIcon size={20} color="#6b7280" />
                <Text className="text-gray-600 font-bold mr-2">إلغاء</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Profile Info */}
        <View className="px-6 mt-6 space-y-4">
          {/* Name */}
          <View className="bg-white p-4 rounded-2xl shadow-sm">
            <View className="flex-row-reverse items-center mb-2">
              <UserIcon size={20} color="#0d9488" />
              <Text className="text-gray-500 text-sm mr-2">الاسم الكامل</Text>
            </View>
            {editing ? (
              <TextInput
                value={formData.name}
                onChangeText={(text) => setFormData({ ...formData, name: text })}
                className="bg-gray-50 p-3 rounded-lg text-right text-gray-800"
                placeholder="أدخل الاسم"
              />
            ) : (
              <Text className="text-gray-800 font-bold text-right">{userData.name || 'غير محدد'}</Text>
            )}
          </View>

          {/* Phone */}
          <View className="bg-white p-4 rounded-2xl shadow-sm">
            <View className="flex-row-reverse items-center mb-2">
              <PhoneIcon size={20} color="#0d9488" />
              <Text className="text-gray-500 text-sm mr-2">رقم الهاتف</Text>
            </View>
            {editing ? (
              <TextInput
                value={formData.phone}
                onChangeText={(text) => setFormData({ ...formData, phone: text })}
                className="bg-gray-50 p-3 rounded-lg text-right text-gray-800"
                placeholder="أدخل رقم الهاتف"
                keyboardType="phone-pad"
              />
            ) : (
              <Text className="text-gray-800 font-bold text-right">{userData.phone || 'غير محدد'}</Text>
            )}
          </View>

          {/* City */}
          <View className="bg-white p-4 rounded-2xl shadow-sm">
            <View className="flex-row-reverse items-center mb-2">
              <MapPinIcon size={20} color="#0d9488" />
              <Text className="text-gray-500 text-sm mr-2">المدينة</Text>
            </View>
            {editing ? (
              <TextInput
                value={formData.city}
                onChangeText={(text) => setFormData({ ...formData, city: text })}
                className="bg-gray-50 p-3 rounded-lg text-right text-gray-800"
                placeholder="أدخل المدينة"
              />
            ) : (
              <Text className="text-gray-800 font-bold text-right">{userData.city || 'غير محدد'}</Text>
            )}
          </View>

          {/* Governorate */}
          <View className="bg-white p-4 rounded-2xl shadow-sm">
            <View className="flex-row-reverse items-center mb-2">
              <MapPinIcon size={20} color="#0d9488" />
              <Text className="text-gray-500 text-sm mr-2">المحافظة</Text>
            </View>
            {editing ? (
              <TextInput
                value={formData.governorate}
                onChangeText={(text) => setFormData({ ...formData, governorate: text })}
                className="bg-gray-50 p-3 rounded-lg text-right text-gray-800"
                placeholder="أدخل المحافظة"
              />
            ) : (
              <Text className="text-gray-800 font-bold text-right">{userData.governorate || 'غير محدد'}</Text>
            )}
          </View>

          {/* Address */}
          <View className="bg-white p-4 rounded-2xl shadow-sm">
            <View className="flex-row-reverse items-center mb-2">
              <MapPinIcon size={20} color="#0d9488" />
              <Text className="text-gray-500 text-sm mr-2">العنوان التفصيلي</Text>
            </View>
            {editing ? (
              <TextInput
                value={formData.address}
                onChangeText={(text) => setFormData({ ...formData, address: text })}
                className="bg-gray-50 p-3 rounded-lg text-right text-gray-800"
                placeholder="أدخل العنوان التفصيلي"
                multiline
                numberOfLines={3}
              />
            ) : (
              <Text className="text-gray-800 font-bold text-right">{userData.address || 'غير محدد'}</Text>
            )}
          </View>

          {/* ID Card Upload Section */}
          <View className="bg-white p-4 rounded-2xl shadow-sm">
             <View className="flex-row-reverse items-center mb-4">
                <IdentificationIcon size={20} color="#0d9488" />
                <Text className="text-gray-500 text-sm mr-2">صورة البطاقة الشخصية</Text>
             </View>
             
             {userData.idCardImage ? (
                <View className="items-center">
                    <Image 
                        source={{ uri: userData.idCardImage }} 
                        className="w-full h-48 rounded-xl mb-3"
                        resizeMode="cover"
                    />
                    <TouchableOpacity 
                        onPress={handleIdCardPick}
                        disabled={saving}
                        className="bg-gray-100 px-4 py-2 rounded-lg border border-gray-200"
                    >
                         <Text className="text-gray-600 font-bold">تغيير الصورة</Text>
                    </TouchableOpacity>
                </View>
             ) : (
                <TouchableOpacity 
                    onPress={handleIdCardPick}
                    disabled={saving}
                    className="border-2 border-dashed border-gray-300 rounded-xl p-8 items-center justify-center bg-gray-50"
                >
                    <IdentificationIcon size={40} color="#9ca3af" />
                    <Text className="text-gray-500 mt-2 font-medium">اضغط لرفع صورة البطاقة</Text>
                </TouchableOpacity>
             )}
          </View>
        </View>

        {/* Logout Button */}
        <View className="px-6 mt-8 mb-8">
          <TouchableOpacity
            onPress={handleLogout}
            className="bg-red-50 py-4 rounded-xl border border-red-200"
          >
            <Text className="text-red-600 font-bold text-center">تسجيل الخروج</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}
