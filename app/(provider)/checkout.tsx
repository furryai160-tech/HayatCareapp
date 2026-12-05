import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, TextInput, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Button } from '../../src/components/ui/Button';
import { CheckCircleIcon, MapPinIcon } from 'react-native-heroicons/solid';
import { addDoc, collection, serverTimestamp, doc, updateDoc } from 'firebase/firestore';
import { db, auth } from '../../src/lib/firebase';
import * as Location from 'expo-location';

export default function ProviderCheckoutScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  
  // State
  const [paymentMethod, setPaymentMethod] = useState('cash'); // cash | card
  const [address, setAddress] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationCoords, setLocationCoords] = useState<{latitude: number, longitude: number} | null>(null);

  // Service Calculations
  const serviceName = params.serviceName as string || 'مستلزمات طبية';
  const servicePrice = Number(params.price) || 0;
  const deliveryFee = 50;
  const tax = 30;
  const totalPrice = servicePrice + deliveryFee + tax;

  const getCurrentLocation = async () => {
      setLocationLoading(true);
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('إذن الموقع مرفوض', 'يرجى تفعيل خدمات الموقع للسماح بتحديد مكانك.');
          setLocationLoading(false);
          return;
        }

        let location = await Location.getCurrentPositionAsync({});
        const coordsStr = `${location.coords.latitude}, ${location.coords.longitude}`;
        
        setLocationCoords({
            latitude: location.coords.latitude,
            longitude: location.coords.longitude
        });

        let addressResponse = await Location.reverseGeocodeAsync({
            latitude: location.coords.latitude,
            longitude: location.coords.longitude
        });

        if (addressResponse.length > 0) {
            const addr = addressResponse[0];
            const fullAddress = `${addr.street || ''} ${addr.city || ''} ${addr.region || ''}`;
            setAddress(fullAddress.trim() || coordsStr);
        } else {
            setAddress(coordsStr);
        }

      } catch (error) {
         Alert.alert('خطأ', 'فشل تحديد الموقع. يرجى كتابة العنوان يدوياً.');
      } finally {
         setLocationLoading(false);
      }
  };

  const handleOrderPlacement = async () => {
    if (!address.trim()) {
       Alert.alert('تنبيه', 'يرجى إدخال العنوان بالتفصيل أو استخدام تحديد الموقع');
       return;
    }

    if (!auth.currentUser) {
         Alert.alert('خطأ', 'يجب تسجيل الدخول أولاً');
         return;
    }

    setLoading(true);
    try {
        await addDoc(collection(db, 'orders'), {
        userId: auth.currentUser.uid,
        userName: auth.currentUser.displayName || 'طبيب/مقدم خدمة',
        serviceName: serviceName,
        status: 'new', // Provider buying items is a 'new' order for the supplier
        address: address,
        locationCoords: locationCoords,
        paymentMethod: paymentMethod,
        paymentStatus: paymentMethod === 'cash' ? 'Pending' : 'Paid', // Simplified
        price: totalPrice,
        servicePrice: servicePrice,
        createdAt: serverTimestamp(),
        items: params.items ? JSON.parse(params.items as string) : null,
        role: 'provider_purchase' // Mark as B2B or Provider Purchase
        });

        Alert.alert('تم الطلب', 'تم إرسال طلبك بنجاح', [
            { text: 'موافق', onPress: () => router.replace('/(provider)/home') } // Redirect to home
        ]);

    } catch (error) {
        console.error(error);
        Alert.alert('خطأ', 'حدث خطأ أثناء إرسال الطلب');
    } finally {
        setLoading(false);
    }
  };

  return (
    <View className="flex-1 bg-gray-50">
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="pt-12 pb-4 px-6 bg-white border-b border-gray-100 flex-row items-center justify-between">
        <TouchableOpacity onPress={() => router.back()}>
          <Text className="text-teal-600 font-bold">عودة</Text>
        </TouchableOpacity>
        <Text className="text-lg font-bold text-gray-800">تأكيد الشراء (طبيب)</Text>
        <View className="w-8" />
      </View>

      <ScrollView className="flex-1 px-6 pt-6">
        
        {/* Order Summary */}
        <View className="bg-white p-5 rounded-2xl shadow-sm mb-6">
          <Text className="text-right text-lg font-bold text-gray-800 mb-4 border-b border-gray-100 pb-2">تفاصيل الطلب</Text>
          
          <View className="flex-row-reverse justify-between mb-2">
            <Text className="text-gray-500">إجمالي المنتجات</Text>
            <Text className="text-gray-800 font-medium">{servicePrice.toFixed(2)} ج.م</Text>
          </View>
          
          <View className="flex-row-reverse justify-between mb-2 items-center">
            <Text className="text-gray-500 mb-2">عنوان التوصيل</Text>
            <TouchableOpacity 
                onPress={getCurrentLocation}
                disabled={locationLoading}
                className="flex-row items-center bg-teal-50 px-3 py-1 rounded-full mb-2"
            >
                {locationLoading ? <ActivityIndicator size="small" color="#0d9488" /> : <MapPinIcon size={16} color="#0d9488" />}
                <Text className="text-teal-700 text-xs ml-1 font-bold">تحديد موقعي</Text>
            </TouchableOpacity>
          </View>
          
           <TextInput 
              className="bg-gray-50 p-3 rounded-lg text-right border border-gray-200 mb-3"
              placeholder="اكتب عنوان العيادة أو المنزل..."
              value={address}
              onChangeText={setAddress}
              multiline
            />
            
            <TextInput 
                className="bg-gray-50 p-3 rounded-lg text-right border border-gray-200 mt-3"
                placeholder="رقم هاتف للتواصل"
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                keyboardType="phone-pad"
            />
        </View>

        {/* Payment Methods */}
        <Text className="text-right text-lg font-bold text-gray-800 mb-4">طريقة الدفع</Text>
        <View className="space-y-3 mb-8">
          <TouchableOpacity 
            onPress={() => setPaymentMethod('cash')}
            className={`bg-white p-4 rounded-xl flex-row-reverse items-center justify-between border ${paymentMethod === 'cash' ? 'border-teal-500 bg-teal-50' : 'border-gray-200'}`}
          >
            <View className="flex-row-reverse items-center">
              <Text className="text-2xl ml-3">💵</Text>
              <Text className={`font-bold ${paymentMethod === 'cash' ? 'text-teal-700' : 'text-gray-700'}`}>دفع نقدي عند الاستلام</Text>
            </View>
            {paymentMethod === 'cash' && <CheckCircleIcon color="#0d9488" size={24} />}
          </TouchableOpacity>
        </View>

        {/* Breakdown */}
        <View className="bg-white p-5 rounded-2xl shadow-sm mb-6">
          <View className="flex-row-reverse justify-between mb-2">
            <Text className="text-gray-500">سعر المنتجات</Text>
            <Text className="text-gray-800">{servicePrice.toFixed(2)} ج.م</Text>
          </View>
          <View className="flex-row-reverse justify-between mb-2">
            <Text className="text-gray-500">رسوم توصيل</Text>
            <Text className="text-gray-800">{deliveryFee.toFixed(2)} ج.م</Text>
          </View>
          <View className="flex-row-reverse justify-between mb-2">
            <Text className="text-gray-500">الضريبة</Text>
            <Text className="text-gray-800">{tax.toFixed(2)} ج.م</Text>
          </View>
          <View className="h-[1px] bg-gray-100 my-2" />
          <View className="flex-row-reverse justify-between">
            <Text className="text-gray-900 font-bold text-lg">الإجمالي</Text>
            <Text className="text-teal-600 font-bold text-lg">{totalPrice.toFixed(2)} ج.م</Text>
          </View>
        </View>

      </ScrollView>

      <View className="p-6 bg-white shadow-lg border-t border-gray-100">
        {loading ? (
          <ActivityIndicator size="large" color="#0d9488" />
        ) : (
          <Button 
            title="تأكيد الطلب"
            onPress={handleOrderPlacement} 
          />
        )}
      </View>

    </View>
  );
}
