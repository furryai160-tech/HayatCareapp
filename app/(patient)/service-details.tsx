import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, Alert, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { CalendarIcon, MapPinIcon, ClockIcon } from 'react-native-heroicons/outline';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db, auth } from '../../src/lib/firebase';
import { Button } from '../../src/components/ui/Button';

export default function ServiceDetails() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [selectedType, setSelectedType] = useState('');
  const [loading, setLoading] = useState(true);
  const [subServices, setSubServices] = useState<any[]>([]);
  const [userLocation, setUserLocation] = useState({ city: '', governorate: '' });
  
  useEffect(() => {
    fetchAvailableServices();
  }, []);

  const fetchAvailableServices = async () => {
    if (!auth.currentUser) return;

    try {
      // Fetch user's location
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (!userDoc.exists()) {
        setLoading(false);
        return;
      }

      const userData = userDoc.data();
      const city = userData.city || '';
      const governorate = userData.governorate || '';
      setUserLocation({ city, governorate });

      // Query all verified providers (we will filter by city client-side for better matching)
      const providersQuery = query(
        collection(db, 'providers'),
        where('status', '==', 'Verified')
      );

      const providersSnapshot = await getDocs(providersQuery);
      
      // Collect unique services from verified providers in the user's city (case-insensitive)
      const servicesMap = new Map();
      
      for (const providerDoc of providersSnapshot.docs) {
        const providerData = providerDoc.data();
        
        // strict-less city matching
        const providerCity = (providerData.city || '').toLowerCase().trim();
        const userCity = (city || '').toLowerCase().trim();
        
        // Skip if cities don't match
        if (providerCity !== userCity && userCity !== '') {
           continue;
        }

        const providerId = providerDoc.id;
        
        // Fetch services subcollection for each provider
        
        // Fetch services subcollection for each provider
        const servicesRef = collection(db, 'providers', providerId, 'services');
        const servicesSnapshot = await getDocs(servicesRef);
        
        servicesSnapshot.docs.forEach(serviceDoc => {
          const serviceData = serviceDoc.data();
          if (serviceData.isActive) {
            // Use service name as key to avoid duplicates, but keep lowest price
            const existingService = servicesMap.get(serviceData.name);
            if (!existingService || serviceData.price < existingService.price) {
              servicesMap.set(serviceData.name, {
                id: serviceDoc.id,
                name: serviceData.name,
                price: serviceData.price,
                description: serviceData.description || '',
                providerId: providerId,
                providerName: providerDoc.data().name,
                providerImage: providerDoc.data().image
              });
            }
          }
        });
      }

      const availableServices = Array.from(servicesMap.values());
      setSubServices(availableServices);
    } catch (error) {
      console.error('Error fetching services:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#0d9488" />
        <Text className="text-gray-500 mt-4">جاري تحميل الخدمات المتاحة...</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="pt-12 pb-4 px-6 border-b border-gray-100 flex-row items-center justify-between">
        <TouchableOpacity onPress={() => router.back()}>
          <Text className="text-teal-600 font-bold">عودة</Text>
        </TouchableOpacity>
        <Text className="text-lg font-bold text-gray-800">تفاصيل الخدمة</Text>
        <View className="w-8" /> 
      </View>

      <ScrollView className="flex-1 px-6">
        <View className="mt-6">
          <Text className="text-right text-gray-800 font-bold text-xl mb-4">اختر نوع الخدمة الفرعية</Text>
          
          {subServices.length === 0 ? (
            <View className="items-center justify-center py-10">
              <Text className="text-gray-400 text-center mb-2">لا توجد خدمات متاحة في منطقتك حالياً</Text>
              <Text className="text-gray-400 text-sm text-center">({userLocation.city || 'غير محدد'})</Text>
            </View>
          ) : (
            <View className="flex-row flex-wrap justify-end gap-3">
              {subServices.map((service) => (
                <TouchableOpacity
                  key={service.id}
                  onPress={() => setSelectedType(service.id)}
                  className={`w-[48%] p-4 rounded-xl border-2 mb-2 ${
                    selectedType === service.id 
                      ? 'border-teal-500 bg-teal-50' 
                      : 'border-gray-100 bg-white'
                  }`}
                >
                  <Text className={`text-right font-bold text-base mb-1 ${
                    selectedType === service.id ? 'text-teal-700' : 'text-gray-700'
                  }`}>
                    {service.name}
                  </Text>
                  <Text className="text-right text-gray-500 text-xs">
                    يبدأ من {service.price} ج.م
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {subServices.length > 0 && (
          <View className="mt-8 space-y-4">
            <Text className="text-right text-gray-800 font-bold text-xl">بيانات الزيارة</Text>
            
            <TouchableOpacity className="flex-row-reverse items-center bg-gray-50 p-4 rounded-xl border border-gray-100">
              <MapPinIcon color="#0d9488" size={24} />
              <View className="mr-3 flex-1">
                <Text className="text-right text-gray-400 text-xs">موقع الخدمة</Text>
                <Text className="text-right text-gray-800 font-medium">
                  {userLocation.city ? `${userLocation.city}, ${userLocation.governorate}` : 'العنوان المسجل'}
                </Text>
              </View>
              <Text className="text-teal-600 font-bold text-xs">تغيير</Text>
            </TouchableOpacity>

            <TouchableOpacity className="flex-row-reverse items-center bg-gray-50 p-4 rounded-xl border border-gray-100">
              <ClockIcon color="#0d9488" size={24} />
              <View className="mr-3 flex-1">
                <Text className="text-right text-gray-400 text-xs">وقت الزيارة</Text>
                <Text className="text-right text-gray-800 font-medium">طلب فوري (أقرب وقت)</Text>
              </View>
              <Text className="text-teal-600 font-bold text-xs">جدولة</Text>
            </TouchableOpacity>

            <View>
               <Text className="text-right text-gray-700 font-medium mb-2 mt-4">ملاحظات إضافية للممرض</Text>
               <TextInput 
                 className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right min-h-[100px] text-gray-700 align-top"
                 placeholder="مثال: المريض لا يستطيع الحركة، برجاء إحضار كرسي متحرك..."
                 multiline
               />
            </View>
          </View>
        )}
      </ScrollView>

      {subServices.length > 0 && (
        <View className="p-6 border-t border-gray-100 bg-white shadow-lg">
          <View className="flex-row-reverse justify-between items-center mb-4">
            <Text className="text-gray-500">الإجمالي التقديري</Text>
            <Text className="text-2xl font-bold text-teal-700">
              {selectedType ? subServices.find(s => s.id === selectedType)?.price || '---' : '---'} 
              <Text className="text-sm text-gray-500 font-normal"> ج.م</Text>
            </Text>
          </View>
          <Button 
            title="متابعة للدفع" 
            onPress={() => {
              if(!selectedType) {
                Alert.alert('تنبيه', 'يرجى اختيار نوع الخدمة أولاً');
                return;
              }
              const selectedService = subServices.find(s => s.id === selectedType);
              if(!selectedService) {
                  Alert.alert('تنبيه', 'يرجى اختيار نوع الخدمة أولاً');
                  return;
              }
              
              router.push({
                  pathname: '/(patient)/checkout',
                  params: {
                      serviceName: selectedService.name,
                      price: selectedService.price,
                      providerId: selectedService.providerId,
                      providerName: selectedService.providerName,
                      providerImage: selectedService.providerImage,
                  }
              });
            }} 
          />
        </View>
      )}
    </View>
  );
}
