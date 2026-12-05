import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, Modal, Alert, ActivityIndicator, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PlusIcon, PhotoIcon, TrashIcon } from 'react-native-heroicons/outline';
import { collection, getDocs, addDoc, deleteDoc, doc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, auth, storage } from '../../src/lib/firebase';
import * as ImagePicker from 'expo-image-picker';

interface PortfolioItem {
  id: string;
  title: string;
  description: string;
  images: string[];
  createdAt: any;
}

export default function PortfolioScreen() {
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  // Form state
  const [itemTitle, setItemTitle] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [selectedImages, setSelectedImages] = useState<string[]>([]);

  useEffect(() => {
    fetchPortfolio();
  }, []);

  const fetchPortfolio = async () => {
    try {
      const providerId = auth.currentUser?.uid;
      if (!providerId) return;

      const portfolioRef = collection(db, 'providers', providerId, 'portfolio');
      const snapshot = await getDocs(portfolioRef);
      
      const portfolioData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as PortfolioItem));

      setPortfolio(portfolioData.sort((a, b) => b.createdAt?.toMillis() - a.createdAt?.toMillis()));
      setLoading(false);
    } catch (error) {
      console.error('Error fetching portfolio:', error);
      setLoading(false);
    }
  };

  const pickImages = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (status !== 'granted') {
      Alert.alert('خطأ', 'نحتاج إلى إذن للوصول إلى الصور');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.8,
      selectionLimit: 5,
    });

    if (!result.canceled && result.assets) {
      const uris = result.assets.map(asset => asset.uri);
      setSelectedImages([...selectedImages, ...uris].slice(0, 5));
    }
  };

  const uploadImages = async (imageUris: string[]): Promise<string[]> => {
    const uploadedUrls: string[] = [];
    const providerId = auth.currentUser?.uid;
    if (!providerId) return [];

    for (const uri of imageUris) {
      try {
        const response = await fetch(uri);
        const blob = await response.blob();
        const filename = `portfolio/${providerId}/${Date.now()}_${Math.random().toString(36).substring(7)}.jpg`;
        const storageRef = ref(storage, filename);
        
        await uploadBytes(storageRef, blob);
        const downloadUrl = await getDownloadURL(storageRef);
        uploadedUrls.push(downloadUrl);
      } catch (error) {
        console.error('Error uploading image:', error);
      }
    }

    return uploadedUrls;
  };

  const handleAddItem = () => {
    setItemTitle('');
    setItemDescription('');
    setSelectedImages([]);
    setModalVisible(true);
  };

  const handleSaveItem = async () => {
    if (!itemTitle.trim()) {
      Alert.alert('خطأ', 'يرجى إدخال عنوان العمل');
      return;
    }

    if (selectedImages.length === 0) {
      Alert.alert('خطأ', 'يرجى اختيار صورة واحدة على الأقل');
      return;
    }

    try {
      setUploading(true);
      const providerId = auth.currentUser?.uid;
      if (!providerId) return;

      // Upload images to Firebase Storage
      const imageUrls = await uploadImages(selectedImages);

      // Save to Firestore
      const portfolioRef = collection(db, 'providers', providerId, 'portfolio');
      await addDoc(portfolioRef, {
        title: itemTitle.trim(),
        description: itemDescription.trim(),
        images: imageUrls,
        createdAt: new Date()
      });

      setModalVisible(false);
      setUploading(false);
      fetchPortfolio();
    } catch (error) {
      console.error('Error saving portfolio item:', error);
      Alert.alert('خطأ', 'حدث خطأ أثناء حفظ العمل');
      setUploading(false);
    }
  };

  const handleDeleteItem = (item: PortfolioItem) => {
    Alert.alert(
      'حذف العمل',
      `هل أنت متأكد من حذف "${item.title}"؟`,
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: async () => {
            try {
              const providerId = auth.currentUser?.uid;
              if (!providerId) return;

              // Delete from Firestore
              const itemRef = doc(db, 'providers', providerId, 'portfolio', item.id);
              await deleteDoc(itemRef);
              
              // Note: Optionally delete images from Storage here
              
              fetchPortfolio();
            } catch (error) {
              console.error('Error deleting portfolio item:', error);
              Alert.alert('خطأ', 'حدث خطأ أثناء حذف العمل');
            }
          }
        }
      ]
    );
  };

  const removeSelectedImage = (index: number) => {
    setSelectedImages(selectedImages.filter((_, i) => i !== index));
  };

  const renderPortfolioItem = ({ item }: { item: PortfolioItem }) => (
    <View className="bg-white mb-4 rounded-xl overflow-hidden border border-gray-100">
      {/* Images */}
      <View className="relative">
        <Image 
          source={{ uri: item.images[0] }} 
          className="w-full h-48"
          resizeMode="cover"
        />
        {item.images.length > 1 && (
          <View className="absolute bottom-2 right-2 bg-black/60 px-2 py-1 rounded-full">
            <Text className="text-white text-xs font-bold">+{item.images.length - 1}</Text>
          </View>
        )}
        <TouchableOpacity
          onPress={() => handleDeleteItem(item)}
          className="absolute top-2 left-2 bg-red-500 p-2 rounded-full"
        >
          <TrashIcon size={18} color="white" />
        </TouchableOpacity>
      </View>
      
      {/* Content */}
      <View className="p-4">
        <Text className="text-lg font-bold text-gray-900 text-right mb-2">{item.title}</Text>
        {item.description ? (
          <Text className="text-sm text-gray-600 text-right">{item.description}</Text>
        ) : null}
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50">
        <View className="flex-1 justify-center items-center">
          <ActivityIndicator size="large" color="#0d9488" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="bg-gradient-to-r from-teal-500 to-teal-600 px-6 py-4">
        <Text className="text-2xl font-bold text-white text-right">معرض الأعمال</Text>
        <Text className="text-teal-50 text-right mt-1">اعرض أعمالك وإنجازاتك</Text>
      </View>

      {/* Portfolio Grid */}
      <FlatList
        data={portfolio}
        renderItem={renderPortfolioItem}
        keyExtractor={item => item.id}
        contentContainerStyle={{ padding: 16 }}
        ListEmptyComponent={
          <View className="items-center justify-center mt-20">
            <PhotoIcon size={64} color="#d1d5db" />
            <Text className="text-gray-400 text-center mt-4">لا توجد أعمال في المعرض</Text>
            <Text className="text-gray-400 text-center mt-2">اضغط على + لإضافة عمل جديد</Text>
          </View>
        }
      />

      {/* Add Button */}
      <TouchableOpacity
        onPress={handleAddItem}
        className="absolute bottom-6 left-6 bg-teal-600 w-14 h-14 rounded-full items-center justify-center shadow-lg"
        style={{ elevation: 5 }}
      >
        <PlusIcon size={28} color="white" />
      </TouchableOpacity>

      {/* Add Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => !uploading && setModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white rounded-t-3xl p-6" style={{ minHeight: '70%' }}>
            <Text className="text-2xl font-bold text-gray-900 text-right mb-6">
              إضافة عمل جديد
            </Text>

            {/* Title */}
            <View className="mb-4">
              <Text className="text-gray-700 font-bold text-right mb-2">عنوان العمل *</Text>
              <TextInput
                value={itemTitle}
                onChangeText={setItemTitle}
                placeholder="مثال: حالة ناجحة - تمريض منزلي"
                className="bg-gray-50 p-4 rounded-xl text-right border border-gray-200"
                placeholderTextColor="#9ca3af"
                editable={!uploading}
              />
            </View>

            {/* Description */}
            <View className="mb-4">
              <Text className="text-gray-700 font-bold text-right mb-2">الوصف (اختياري)</Text>
              <TextInput
                value={itemDescription}
                onChangeText={setItemDescription}
                placeholder="وصف العمل والنتائج المحققة"
                multiline
                numberOfLines={3}
                className="bg-gray-50 p-4 rounded-xl text-right border border-gray-200"
                placeholderTextColor="#9ca3af"
                textAlignVertical="top"
                editable={!uploading}
              />
            </View>

            {/* Images */}
            <View className="mb-6">
              <Text className="text-gray-700 font-bold text-right mb-2">الصور * (حتى 5 صور)</Text>
              
              {/* Selected Images */}
              {selectedImages.length > 0 && (
                <View className="flex-row-reverse flex-wrap gap-2 mb-3">
                  {selectedImages.map((uri, index) => (
                    <View key={index} className="relative">
                      <Image source={{ uri }} className="w-20 h-20 rounded-lg" />
                      <TouchableOpacity
                        onPress={() => removeSelectedImage(index)}
                        className="absolute -top-2 -right-2 bg-red-500 w-6 h-6 rounded-full items-center justify-center"
                        disabled={uploading}
                      >
                        <Text className="text-white text-xs font-bold">×</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              <TouchableOpacity
                onPress={pickImages}
                className="bg-gray-50 border-2 border-dashed border-gray-300 p-6 rounded-xl items-center"
                disabled={uploading || selectedImages.length >= 5}
              >
                <PhotoIcon size={32} color="#9ca3af" />
                <Text className="text-gray-500 mt-2">اختر صور ({selectedImages.length}/5)</Text>
              </TouchableOpacity>
            </View>

            {/* Buttons */}
            <View className="flex-row-reverse gap-3">
              <TouchableOpacity
                onPress={handleSaveItem}
                className="flex-1 bg-teal-600 py-4 rounded-xl"
                disabled={uploading}
              >
                {uploading ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text className="text-white font-bold text-center text-lg">حفظ</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                className="flex-1 bg-gray-100 py-4 rounded-xl"
                disabled={uploading}
              >
                <Text className="text-gray-700 font-bold text-center text-lg">إلغاء</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
