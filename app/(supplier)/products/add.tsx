import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Alert, Image, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ChevronRightIcon, PhotoIcon } from 'react-native-heroicons/outline';
import * as ImagePicker from 'expo-image-picker';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, db, storage } from '../../../src/lib/firebase';

export default function AddProductScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  
  const [form, setForm] = useState({
     name: '',
     price: '',
     description: '',
     stock: '',
     type: 'device', // device, supply
  });

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setImage(result.assets[0].uri);
      }
    } catch (error) {
       Alert.alert('خطأ', 'فشل اختيار الصورة');
    }
  };

  const handleAddProduct = async () => {
      if (!form.name || !form.price || !form.stock) {
          Alert.alert('تنبيه', 'يرجى إدخال اسم المنتج، السعر، والمخزون');
          return;
      }

      setLoading(true);
      try {
          let imageUrl = null;
          if (image) {
              const blob: any = await new Promise((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.onload = function () { resolve(xhr.response); };
                xhr.onerror = function (e) { reject(new TypeError("Network request failed")); };
                xhr.responseType = "blob";
                xhr.open("GET", image, true);
                xhr.send(null);
            });

            const storageRef = ref(storage, `products/${Date.now()}_${Math.random().toString(36).substr(2, 9)}.jpg`);
            await uploadBytes(storageRef, blob);
            imageUrl = await getDownloadURL(storageRef);
            blob.close();
          }

          await addDoc(collection(db, 'products'), {
              name: form.name,
              price: Number(form.price),
              description: form.description,
              stock: Number(form.stock),
              type: form.type, // 'device' or 'supply'
              imageUrl: imageUrl, 
              supplierId: auth.currentUser?.uid,
              supplierName: auth.currentUser?.displayName || 'مورد',
              isActive: true,
              createdAt: serverTimestamp(),
              subtype: 'other' // default for now, could add selector
          });

          Alert.alert('تم الإضافة', 'تم إضافة المنتج بنجاح', [
              { text: 'موافق', onPress: () => router.back() }
          ]);

      } catch (error) {
          console.error(error);
          Alert.alert('خطأ', 'حدث خطأ أثناء إضافة المنتج');
      } finally {
          setLoading(false);
      }
  };

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="px-6 pt-14 pb-4 border-b border-gray-100 flex-row justify-between items-center bg-white shadow-sm z-10">
         <TouchableOpacity onPress={() => router.back()} className="p-2 bg-gray-50 rounded-full">
            <ChevronRightIcon size={24} color="#374151" />
         </TouchableOpacity>
         <Text className="text-xl font-bold text-gray-800">إضافة منتج جديد</Text>
         <View className="w-10" /> 
      </View>

      <ScrollView className="flex-1 p-6">
        
        {/* Image Upload */}
        <TouchableOpacity 
            onPress={pickImage}
            className="w-full h-48 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-300 justify-center items-center mb-6 overflow-hidden"
        >
            {image ? (
                <Image source={{ uri: image }} className="w-full h-full" resizeMode="cover" />
            ) : (
                <View className="items-center">
                    <PhotoIcon size={48} color="#9ca3af" />
                    <Text className="text-gray-400 mt-2">اضغط لإضافة صورة المنتج</Text>
                </View>
            )}
        </TouchableOpacity>

        <View className="space-y-4">
            <View>
                <Text className="text-right font-bold text-gray-700 mb-2">اسم المنتج</Text>
                <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="مثال: جهاز قياس ضغط" onChangeText={t => setForm({...form, name: t})} />
            </View>

            <View className="flex-row gap-2">
                <View className="flex-1">
                    <Text className="text-right font-bold text-gray-700 mb-2">السعر (ج.م)</Text>
                    <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="0.00" keyboardType="numeric" onChangeText={t => setForm({...form, price: t})} />
                </View>
                 <View className="flex-1">
                    <Text className="text-right font-bold text-gray-700 mb-2">المخزون (الكمية)</Text>
                    <TextInput className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right" placeholder="0" keyboardType="numeric" onChangeText={t => setForm({...form, stock: t})} />
                </View>
            </View>

            <View>
                <Text className="text-right font-bold text-gray-700 mb-2">نوع المنتج</Text>
                <View className="flex-row gap-2">
                    <TouchableOpacity 
                        onPress={() => setForm({...form, type: 'device'})}
                        className={`flex-1 py-3 items-center rounded-xl border ${form.type === 'device' ? 'bg-teal-600 border-teal-600' : 'bg-white border-gray-200'}`}
                    >
                        <Text className={`font-bold ${form.type === 'device' ? 'text-white' : 'text-gray-600'}`}>جهاز طبي</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                         onPress={() => setForm({...form, type: 'supply'})}
                         className={`flex-1 py-3 items-center rounded-xl border ${form.type === 'supply' ? 'bg-teal-600 border-teal-600' : 'bg-white border-gray-200'}`}
                    >
                        <Text className={`font-bold ${form.type === 'supply' ? 'text-white' : 'text-gray-600'}`}>مستلزمات</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                         onPress={() => setForm({...form, type: 'medicine'})}
                         className={`flex-1 py-3 items-center rounded-xl border ${form.type === 'medicine' ? 'bg-teal-600 border-teal-600' : 'bg-white border-gray-200'}`}
                    >
                        <Text className={`font-bold ${form.type === 'medicine' ? 'text-white' : 'text-gray-600'}`}>دواء</Text>
                    </TouchableOpacity>
                </View>
            </View>

            <View>
                <Text className="text-right font-bold text-gray-700 mb-2">الوصف</Text>
                <TextInput 
                    className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right h-24" 
                    placeholder="وصف مواصفات المنتج..." 
                    multiline 
                    textAlignVertical="top"
                    onChangeText={t => setForm({...form, description: t})} 
                />
            </View>
        </View>

        <TouchableOpacity 
            onPress={handleAddProduct}
            disabled={loading}
            className={`mt-8 bg-teal-600 py-4 rounded-xl shadow-lg shadow-teal-200 items-center ${loading ? 'opacity-70' : ''}`}
        >
            {loading ? <ActivityIndicator color="white" /> : <Text className="text-white font-bold text-lg">نشر المنتج</Text>}
        </TouchableOpacity>
        
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
