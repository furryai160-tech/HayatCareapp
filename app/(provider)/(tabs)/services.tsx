import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, Modal, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PlusIcon, PencilIcon, TrashIcon } from 'react-native-heroicons/outline';
import { collection, query, where, getDocs, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db, auth } from '../../../src/lib/firebase';

interface Service {
  id: string;
  name: string;
  price: number;
  description: string;
  isActive: boolean;
  createdAt: any;
}

export default function ServicesScreen() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  
  // Form state
  const [serviceName, setServiceName] = useState('');
  const [servicePrice, setServicePrice] = useState('');
  const [serviceDescription, setServiceDescription] = useState('');

  useEffect(() => {
    fetchServices();
  }, []);

  const fetchServices = async () => {
    try {
      const providerId = auth.currentUser?.uid;
      if (!providerId) return;

      const servicesRef = collection(db, 'providers', providerId, 'services');
      const snapshot = await getDocs(servicesRef);
      
      const servicesData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Service));

      setServices(servicesData.sort((a, b) => b.createdAt?.toMillis() - a.createdAt?.toMillis()));
      setLoading(false);
    } catch (error) {
      console.error('Error fetching services:', error);
      setLoading(false);
    }
  };

  const handleAddService = () => {
    setEditingService(null);
    setServiceName('');
    setServicePrice('');
    setServiceDescription('');
    setModalVisible(true);
  };

  const handleEditService = (service: Service) => {
    setEditingService(service);
    setServiceName(service.name);
    setServicePrice(service.price.toString());
    setServiceDescription(service.description);
    setModalVisible(true);
  };

  const handleSaveService = async () => {
    if (!serviceName.trim() || !servicePrice.trim()) {
      Alert.alert('خطأ', 'يرجى إدخال اسم الخدمة والسعر');
      return;
    }

    const price = parseFloat(servicePrice);
    if (isNaN(price) || price <= 0) {
      Alert.alert('خطأ', 'يرجى إدخال سعر صحيح');
      return;
    }

    try {
      const providerId = auth.currentUser?.uid;
      if (!providerId) return;

      const serviceData = {
        name: serviceName.trim(),
        price: price,
        description: serviceDescription.trim(),
        isActive: true,
        createdAt: new Date()
      };

      if (editingService) {
        // Update existing service
        const serviceRef = doc(db, 'providers', providerId, 'services', editingService.id);
        await updateDoc(serviceRef, serviceData);
      } else {
        // Add new service
        const servicesRef = collection(db, 'providers', providerId, 'services');
        await addDoc(servicesRef, serviceData);
      }

      await updateSearchKeywords(providerId);

      setModalVisible(false);
      fetchServices();
    } catch (error) {
      console.error('Error saving service:', error);
      Alert.alert('خطأ', 'حدث خطأ أثناء حفظ الخدمة');
    }
  };

  const updateSearchKeywords = async (providerId: string) => {
    try {
        const servicesRef = collection(db, 'providers', providerId, 'services');
        const snapshot = await getDocs(servicesRef);
        const keywords = new Set<string>();

        snapshot.docs.forEach(doc => {
            const data = doc.data();
            if (data.isActive && data.name) {
                // Add exact name
                keywords.add(data.name.toLowerCase().trim());
                // Add individual words for better search (optional)
                data.name.toLowerCase().trim().split(' ').forEach((word: string) => {
                    if(word.length > 2) keywords.add(word);
                });
            }
        });

        // Update provider document
        await updateDoc(doc(db, 'providers', providerId), {
            searchKeywords: Array.from(keywords)
        });
    } catch (e) {
        console.error("Error updating keywords:", e);
    }
  };

  const handleDeleteService = (service: Service) => {
    Alert.alert(
      'حذف الخدمة',
      `هل أنت متأكد من حذف "${service.name}"؟`,
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: async () => {
            try {
              const providerId = auth.currentUser?.uid;
              if (!providerId) return;

              const serviceRef = doc(db, 'providers', providerId, 'services', service.id);
              await deleteDoc(serviceRef);
              await updateSearchKeywords(providerId);
              fetchServices();
            } catch (error) {
              console.error('Error deleting service:', error);
              Alert.alert('خطأ', 'حدث خطأ أثناء حذف الخدمة');
            }
          }
        }
      ]
    );
  };

  const renderService = ({ item }: { item: Service }) => (
    <View className="bg-white p-4 mb-3 rounded-xl border border-gray-100">
      <View className="flex-row-reverse justify-between items-start mb-2">
        <View className="flex-1 ml-3">
          <Text className="text-lg font-bold text-gray-900 text-right">{item.name}</Text>
          {item.description ? (
            <Text className="text-sm text-gray-500 text-right mt-1">{item.description}</Text>
          ) : null}
        </View>
        <View className="flex-row-reverse gap-2">
          <TouchableOpacity
            onPress={() => handleEditService(item)}
            className="bg-teal-50 p-2 rounded-lg"
          >
            <PencilIcon size={18} color="#0d9488" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => handleDeleteService(item)}
            className="bg-red-50 p-2 rounded-lg"
          >
            <TrashIcon size={18} color="#ef4444" />
          </TouchableOpacity>
        </View>
      </View>
      <View className="flex-row-reverse justify-between items-center mt-2 pt-2 border-t border-gray-100">
        <Text className="text-xl font-bold text-teal-600">{item.price} ج.م</Text>
        <View className={`px-3 py-1 rounded-full ${item.isActive ? 'bg-green-50' : 'bg-gray-100'}`}>
          <Text className={`text-xs font-bold ${item.isActive ? 'text-green-600' : 'text-gray-500'}`}>
            {item.isActive ? 'نشط' : 'غير نشط'}
          </Text>
        </View>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f9fafb' }}>
        <ActivityIndicator size="large" color="#0d9488" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#f9fafb' }}>
      {/* Header */}
      <View className="bg-gradient-to-r from-teal-500 to-teal-600 px-6 py-4">
        <Text className="text-2xl font-bold text-white text-right">خدماتي</Text>
        <Text className="text-teal-50 text-right mt-1">إدارة الخدمات التي تقدمها</Text>
      </View>

      {/* Services List */}
      <FlatList
        data={services}
        renderItem={renderService}
        keyExtractor={item => item.id}
        contentContainerStyle={{ padding: 16 }}
        ListEmptyComponent={
          <View className="items-center justify-center mt-20">
            <Text className="text-gray-400 text-center">لا توجد خدمات مضافة</Text>
            <Text className="text-gray-400 text-center mt-2">اضغط على + لإضافة خدمة جديدة</Text>
          </View>
        }
      />

      {/* Add Button */}
      <TouchableOpacity
        onPress={handleAddService}
        className="absolute bottom-6 left-6 bg-teal-600 w-14 h-14 rounded-full items-center justify-center shadow-lg"
        style={{ elevation: 5 }}
      >
        <PlusIcon size={28} color="white" />
      </TouchableOpacity>

      {/* Add/Edit Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white rounded-t-3xl p-6" style={{ minHeight: '60%' }}>
            <Text className="text-2xl font-bold text-gray-900 text-right mb-6">
              {editingService ? 'تعديل الخدمة' : 'إضافة خدمة جديدة'}
            </Text>

            {/* Service Name */}
            <View className="mb-4">
              <Text className="text-gray-700 font-bold text-right mb-2">اسم الخدمة *</Text>
              <TextInput
                value={serviceName}
                onChangeText={setServiceName}
                placeholder="مثال: حقن عضل"
                className="bg-gray-50 p-4 rounded-xl text-right border border-gray-200"
                placeholderTextColor="#9ca3af"
              />
            </View>

            {/* Service Price */}
            <View className="mb-4">
              <Text className="text-gray-700 font-bold text-right mb-2">السعر (ج.م) *</Text>
              <TextInput
                value={servicePrice}
                onChangeText={setServicePrice}
                placeholder="150"
                keyboardType="numeric"
                className="bg-gray-50 p-4 rounded-xl text-right border border-gray-200"
                placeholderTextColor="#9ca3af"
              />
            </View>

            {/* Service Description */}
            <View className="mb-6">
              <Text className="text-gray-700 font-bold text-right mb-2">الوصف (اختياري)</Text>
              <TextInput
                value={serviceDescription}
                onChangeText={setServiceDescription}
                placeholder="تفاصيل إضافية عن الخدمة"
                multiline
                numberOfLines={3}
                className="bg-gray-50 p-4 rounded-xl text-right border border-gray-200"
                placeholderTextColor="#9ca3af"
                textAlignVertical="top"
              />
            </View>

            {/* Buttons */}
            <View className="flex-row-reverse gap-3">
              <TouchableOpacity
                onPress={handleSaveService}
                className="flex-1 bg-teal-600 py-4 rounded-xl"
              >
                <Text className="text-white font-bold text-center text-lg">حفظ</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                className="flex-1 bg-gray-100 py-4 rounded-xl"
              >
                <Text className="text-gray-700 font-bold text-center text-lg">إلغاء</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
