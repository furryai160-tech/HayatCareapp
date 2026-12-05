import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, TextInput, ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Image, ImageBackground } from 'react-native';
import { useRouter } from 'expo-router';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, auth, storage } from '../../../src/lib/firebase';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import { 
  CameraIcon, 
  UserIcon, 
  BriefcaseIcon, 
  CurrencyDollarIcon, 
  StarIcon,
  ChevronLeftIcon,
  ArrowRightOnRectangleIcon,
  PencilSquareIcon,
  PhotoIcon
} from 'react-native-heroicons/outline';
import { StarIcon as StarSolid } from 'react-native-heroicons/solid';

export default function ProviderProfile() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState<any>(null);
  
  // Form State
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [price, setPrice] = useState('');
  const [experience, setExperience] = useState('');
  const [city, setCity] = useState('');
  const [governorate, setGovernorate] = useState('');
  
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      if (auth.currentUser) {
        try {
            const docRef = doc(db, 'providers', auth.currentUser.uid);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
              const data = docSnap.data();
              setUserData(data);
              // Initialize form
              setName(data.name || '');
              setBio(data.bio || '');
              setSpecialty(data.specialty || '');
              setPrice(data.price ? data.price.toString() : '');
              setExperience(data.experience ? data.experience.toString() : '');
              setCity(data.city || '');
              setGovernorate(data.governorate || '');
            }
        } catch (error) {
            console.error("Error fetching profile:", error);
        }
      }
      setLoading(false);
    };
    fetchProfile();
  }, []);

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
        await updateDoc(doc(db, 'providers', auth.currentUser.uid), {
          profileImage: downloadUrl
        });

        // Update Local State
        setUserData({ ...userData, profileImage: downloadUrl });
        setUploadingImage(false);
      }
    } catch (error) {
      console.error(error);
      Alert.alert('خطأ', 'حدث خطأ أثناء رفع الصورة');
      setUploadingImage(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('خطأ', 'يرجى إدخال الاسم');
      return;
    }

    setSaving(true);
    try {
        if (auth.currentUser) {
            await updateDoc(doc(db, 'providers', auth.currentUser.uid), {
                name: name.trim(),
                bio: bio.trim(),
                specialty: specialty.trim(),
                price: price.trim(),
                experience: experience.trim(),
                city: city.trim(),
                governorate: governorate.trim(),
                updatedAt: new Date()
            });
            Alert.alert('نجاح', 'تم تحديث الملف الشخصي بنجاح');
        }
    } catch (error) {
        console.error(error);
        Alert.alert('خطأ', 'حدث خطأ أثناء حفظ البيانات');
    } finally {
        setSaving(false);
    }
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
          <View className="flex-1 justify-center items-center bg-white">
              <ActivityIndicator size="large" color="#0d9488" />
          </View>
      );
  }

  return (
    <KeyboardAvoidingView 
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1 bg-gray-50"
    >
        <StatusBar style="light" />
        <ScrollView 
            contentContainerStyle={{flexGrow: 1, paddingBottom: 40}}
            showsVerticalScrollIndicator={false}
            bounces={false}
        >
            {/* Header / Cover Area */}
         

            {/* Profile Content Container (overlapping header) */}
            <View className="px-25-mt-19 z-10">
                
                {/* Avatar Section */}
                <View className="items-center mb-6">
                    <View className="relative">
                        <View className="w-32 h-32 rounded-full border-4 border-white shadow-md bg-gray-200 overflow-hidden">
                             {uploadingImage ? (
                                <View className="flex-1 items-center justify-center bg-gray-100">
                                    <ActivityIndicator color="#0d9488" />
                                </View>
                             ) : userData?.profileImage ? (
                                <Image source={{ uri: userData.profileImage }} className="w-full h-full" />
                             ) : (
                                <View className="flex-1 items-center justify-center bg-gray-100">
                                    <UserIcon size={64} color="#9ca3af" />
                                </View>
                             )}
                        </View>
                        <TouchableOpacity 
                            onPress={handleImagePick}
                            className="absolute bottom-0 right-0 bg-teal-500 p-2 rounded-full border-2 border-white shadow-sm"
                        >
                            <CameraIcon size={20} color="white" />
                        </TouchableOpacity>
                    </View>
                    <Text className="text-xl font-bold text-gray-800 mt-3">{userData?.name || 'مقدم خدمة'}</Text>
                    <Text className="text-teal-600 font-medium">{userData?.specialty || 'تمريض'}</Text>
                    
                    {/* Rating Badge */}
                    <View className="flex-row items-center bg-yellow-50 px-3 py-1 rounded-full mt-2 border border-yellow-100">
                        <StarSolid size={14} color="#eab308" />
                        <Text className="text-xs font-bold text-yellow-700 ml-1 mt-1">{userData?.rating || '5.0'} (24 تقييم)</Text>
                    </View>
                </View>


                {/* Stats Dashboard */}
                <View className="flex-row-reverse justify-between mb-8">
                    <View className="bg-white p-4 rounded-2xl shadow-sm flex-1 ml-2 items-center border border-gray-100">
                        <Text className="text-gray-400 text-xs mb-1">الخبرة</Text>
                        <Text className="text-teal-700 font-bold text-lg">{userData?.experience || '0'} <Text className="text-xs font-normal">سنوات</Text></Text>
                    </View>
                    <View className="bg-white p-4 rounded-2xl shadow-sm flex-1 mx-2 items-center border border-gray-100">
                        <Text className="text-gray-400 text-xs mb-1">الطلبات</Text>
                        <Text className="text-teal-700 font-bold text-lg">{userData?.completedJobs || '0'}</Text>
                    </View>
                    <View className="bg-white p-4 rounded-2xl shadow-sm flex-1 mr-2 items-center border border-gray-100">
                        <Text className="text-gray-400 text-xs mb-1">الساعة</Text>
                        <Text className="text-teal-700 font-bold text-lg">{userData?.price || '0'} <Text className="text-xs font-normal">ج.م</Text></Text>
                    </View>
                </View>


                {/* Quick Actions */}
                <TouchableOpacity 
                    onPress={() => router.push('/(provider)/portfolio')}
                    className="flex-row-reverse items-center justify-between bg-white p-4 rounded-2xl shadow-sm mb-8 border border-gray-100"
                >
                    <View className="flex-row-reverse items-center gap-3">
                        <View className="bg-teal-50 p-2 rounded-xl">
                            <PhotoIcon size={24} color="#0d9488" />
                        </View>
                        <View>
                            <Text className="text-right font-bold text-gray-800 text-base">معرض الأعمال</Text>
                            <Text className="text-right text-gray-500 text-xs">أضف صور لعملك السابق</Text>
                        </View>
                    </View>
                    <ChevronLeftIcon size={20} color="#9ca3af" />
                </TouchableOpacity>

                {/* Editable Details Form */}
                <Text className="text-right font-bold text-gray-800 text-lg mb-4 px-1">تعديل البيانات</Text>
                
                <View className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 mb-8">
                    
                    {/* Name */}
                    <View className="mb-4">
                        <Text className="text-right text-gray-500 text-xs mb-2 font-bold">الاسم الكامل</Text>
                        <View className="bg-gray-50 rounded-xl px-4 py-3 flex-row-reverse items-center border border-gray-200">
                            <UserIcon size={20} color="#9ca3af" />
                            <TextInput 
                                placeholder="الاسم"
                                value={name}
                                onChangeText={setName}
                                className="flex-1 text-right mr-3 text-gray-700 font-medium"
                                placeholderTextColor="#d1d5db"
                            />
                        </View>
                    </View>

                    {/* Bio */}
                    <View className="mb-4">
                        <Text className="text-right text-gray-500 text-xs mb-2 font-bold">نبذة عني</Text>
                        <View className="bg-gray-50 rounded-xl px-4 py-3 flex-row-reverse items-start border border-gray-200">
                            <PencilSquareIcon size={20} color="#9ca3af" style={{marginTop: 4}} />
                            <TextInput 
                                placeholder="اكتب نبذة مختصرة عن خبراتك..."
                                value={bio}
                                onChangeText={setBio}
                                multiline
                                numberOfLines={3}
                                className="flex-1 text-right mr-3 text-gray-700 leading-5 pt-1"
                                placeholderTextColor="#d1d5db"
                                textAlignVertical="top"
                            />
                        </View>
                    </View>

                     {/* Stats Edit Row */}
                     <View className="flex-row gap-3">
                        {/* Specialty */}
                        <View className="flex-1 mb-4">
                            <Text className="text-right text-gray-500 text-xs mb-2 font-bold">التخصص</Text>
                            <View className="bg-gray-50 rounded-xl px-3 py-3 flex-row-reverse items-center border border-gray-200">
                                <BriefcaseIcon size={18} color="#9ca3af" />
                                <TextInput 
                                    placeholder="تمريض"
                                    value={specialty}
                                    onChangeText={setSpecialty}
                                    className="flex-1 text-right mr-2 text-gray-700 text-sm font-medium"
                                    placeholderTextColor="#d1d5db"
                                />
                            </View>
                        </View>

                         {/* Experience */}
                         <View className="flex-1 mb-4">
                            <Text className="text-right text-gray-500 text-xs mb-2 font-bold">الخبرة (سنة)</Text>
                            <View className="bg-gray-50 rounded-xl px-3 py-3 flex-row-reverse items-center border border-gray-200">
                                <StarIcon size={18} color="#9ca3af" />
                                <TextInput 
                                    placeholder="0"
                                    value={experience}
                                    onChangeText={setExperience}
                                    keyboardType="numeric"
                                    className="flex-1 text-right mr-2 text-gray-700 text-sm font-medium"
                                    placeholderTextColor="#d1d5db"
                                />
                            </View>
                        </View>
                     </View>

                    {/* Price */}
                    <View className="mb-2">
                        <Text className="text-right text-gray-500 text-xs mb-2 font-bold">سعر الساعة</Text>
                        <View className="bg-gray-50 rounded-xl px-4 py-3 flex-row-reverse items-center border border-gray-200">
                            <CurrencyDollarIcon size={20} color="#9ca3af" />
                            <TextInput 
                                placeholder="00"
                                value={price}
                                onChangeText={setPrice}
                                keyboardType="numeric"
                                className="flex-1 text-right mr-3 text-gray-700 font-bold text-lg"
                                placeholderTextColor="#d1d5db"
                            />
                            <Text className="text-gray-400 text-xs font-bold">ج.م</Text>
                        </View>
                    </View>

                    {/* Location */}
                    <View className="flex-row gap-3 mb-4 mt-2">
                         <View className="flex-1">
                            <Text className="text-right text-gray-500 text-xs mb-2 font-bold">المدينة</Text>
                            <View className="bg-gray-50 rounded-xl px-4 py-3 border border-gray-200">
                                <TextInput 
                                    placeholder="مدينة نصر"
                                    value={city}
                                    onChangeText={setCity}
                                    className="text-right text-gray-700 font-medium"
                                    placeholderTextColor="#d1d5db"
                                />
                            </View>
                        </View> 
                        <View className="flex-1">
                            <Text className="text-right text-gray-500 text-xs mb-2 font-bold">المحافظة</Text>
                            <View className="bg-gray-50 rounded-xl px-4 py-3 border border-gray-200">
                                <TextInput 
                                    placeholder="القاهرة"
                                    value={governorate}
                                    onChangeText={setGovernorate}
                                    className="text-right text-gray-700 font-medium"
                                    placeholderTextColor="#d1d5db"
                                />
                            </View>
                        </View>
                    </View> 

                </View>

                {/* Save Button */}
                <TouchableOpacity 
                    onPress={handleSave}
                    disabled={saving}
                    className={`rounded-xl py-4 flex-row items-center justify-center shadow-md shadow-teal-200 mb-4 ${saving ? 'bg-teal-400' : 'bg-teal-600'}`}
                >
                    {saving ? <ActivityIndicator color="white" /> : (
                        <Text className="text-white font-bold text-lg">حفظ التعديلات</Text>
                    )}
                </TouchableOpacity>

                {/* Logout */}
                <TouchableOpacity 
                    onPress={handleLogout}
                    className="flex-row items-center justify-center py-4 mb-8"
                >
                    <ArrowRightOnRectangleIcon size={20} color="#ef4444" />
                    <Text className="text-red-500 font-bold ml-2">تسجيل الخروج</Text>
                </TouchableOpacity>

            </View>
        </ScrollView>
    </KeyboardAvoidingView>
  );
}
