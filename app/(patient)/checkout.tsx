import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, TextInput, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Button } from '../../src/components/ui/Button';
import { CheckCircleIcon, MapPinIcon } from 'react-native-heroicons/solid';
import { addDoc, collection, serverTimestamp, doc, updateDoc } from 'firebase/firestore';
import { db, auth } from '../../src/lib/firebase';
import * as Location from 'expo-location';

export default function CheckoutScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  
  // State
  const [paymentMethod, setPaymentMethod] = useState('cash'); // cash | card
  const [address, setAddress] = useState('');
  const [floor, setFloor] = useState('');
  const [apartment, setApartment] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationCoords, setLocationCoords] = useState<{latitude: number, longitude: number} | null>(null);

  // Service Calculations
  const serviceName = params.serviceName as string || 'خدمة طبية';
  const servicePrice = Number(params.price) || 0;
  const deliveryFee = 50;
  const tax = 30;
  const totalPrice = servicePrice + deliveryFee + tax;

  // Handle Payment Return
  useEffect(() => {
      if (params.paymentStatus === 'success' && params.orderId) {
          const finalizeOrder = async () => {
              try {
                  const orderId = params.orderId as string;
                  await updateDoc(doc(db, 'orders', orderId), {
                      paymentStatus: 'Paid',
                      status: 'accepted' // Or 'Pending' waiting for provider
                  });
                  
                  router.replace({ 
                    pathname: '/tracking', 
                    params: { 
                      orderId: orderId,
                      showSuccess: 'true'
                    } 
                  });
              } catch (error) {
                  console.error("Error finalizing order", error);
                  Alert.alert('خطأ', 'حدث خطأ أثناء تحديث حالة الطلب');
              }
          };
          finalizeOrder();
      }
  }, [params.paymentStatus, params.orderId]);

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
        
        // Save coordinates for provider navigation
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

    const fullAddress = `${address} \n(الدور: ${floor || '-'} - شقة: ${apartment || '-'}) \nرقم للتواصل: ${phoneNumber || auth.currentUser?.phoneNumber || 'غير محدد'}`;

    if (paymentMethod === 'card') {
        setLoading(true);
        try {
            // MOCK PAYMENT INITIALIZATION
            setTimeout(async () => {
                 const mockPaymentId = `pay_${Math.random().toString(36).substr(2, 9)}`;
                 
                 // Save pending order WITHOUT redirecting
                 const orderId = await saveOrder('Pending Payment', 'Unpaid', fullAddress, mockPaymentId, false);
                 
                 if (orderId) {
                     // Navigate to payment page
                     router.push({
                        pathname: '/payment',
                        params: { 
                            url: `https://accept.paymob.com/api/acceptance/iframes/123456?payment_token=dummy_token`, 
                            returnUrl: `/(patient)/checkout?orderId=${orderId}`, // Pass orderId back
                            paymentId: mockPaymentId
                        }
                    });
                 }
                 setLoading(false);
            }, 1000);

        } catch (error) {
            console.error('Payment error:', error);
            setLoading(false);
        }
        return;
    }

    // Cash Handling
    const initialStatus = params.providerId ? 'accepted' : 'Pending';
    saveOrder(initialStatus, 'Cash', fullAddress);
  };

  const saveOrder = async (status: string, payStatus: string, finalAddress?: string, paymentId?: string, shouldRedirect = true) => {
    const orderAddress = finalAddress || address;

    if (loading && shouldRedirect) return; // Allow double call if we are managing loading manually in caller
    // actually safer to just rely on caller for loading state if complex
    
    try {
      if (!auth.currentUser) return null;
      
      const docRef = await addDoc(collection(db, 'orders'), {
        userId: auth.currentUser.uid,
        userName: auth.currentUser.displayName || 'مريض',
        serviceName: serviceName,
        status: status, 
        address: orderAddress,
        locationCoords: locationCoords,
        paymentMethod: paymentMethod,
        paymentStatus: payStatus,
        paymentId: paymentId || null,
        price: totalPrice,
        servicePrice: servicePrice,
        createdAt: serverTimestamp(),
        providerId: params.providerId || null,
        providerName: params.providerName || null,
        providerImage: params.providerImage || null,
        items: params.items ? JSON.parse(params.items as string) : null,
        participants: [auth.currentUser.uid]
      });

        // Update chat message status if coming from chat
        if (params.messageId && params.chatRoomId) {
            try {
                const msgRef = doc(db, 'chats', params.chatRoomId as string, 'messages', params.messageId as string);
                await updateDoc(msgRef, {
                    'appointmentDetails.status': 'booked'
                });
            } catch (chatError) {
                console.error("Error updating chat status:", chatError);
            }
        }

      if (shouldRedirect) {
          router.replace({ 
            pathname: '/tracking', 
            params: { 
              orderId: docRef.id,
              showSuccess: payStatus === 'Paid' ? 'true' : 'false'
            } 
          });
      }
      
      return docRef.id;

    } catch (error) {
      console.error(error);
      Alert.alert('خطأ', 'حدث خطأ أثناء إرسال الطلب');
      return null;
    } finally {
      if (shouldRedirect) setLoading(false);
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
        <Text className="text-lg font-bold text-gray-800">تأكيد الطلب والدفع</Text>
        <View className="w-8" />
      </View>

      <ScrollView className="flex-1 px-6 pt-6">
        


        {/* Order Summary */}
        <View className="bg-white p-5 rounded-2xl shadow-sm mb-6">
          <Text className="text-right text-lg font-bold text-gray-800 mb-4 border-b border-gray-100 pb-2">ملخص الطلب</Text>
          



          
          <View className="flex-row-reverse justify-between mb-2">
            <Text className="text-gray-500">الخدمة</Text>
            <Text className="text-gray-800 font-medium">{serviceName}</Text>
          </View>
          <View className="flex-row-reverse justify-between mb-2">
            <Text className="text-gray-500">الوقت</Text>
            <Text className="text-gray-800 font-medium">
               {params.appointmentTime ? String(params.appointmentTime) : 'فوري (خلال 30-45 دقيقة)'}
            </Text>
          </View>
          <View className="flex-row-reverse justify-between mb-2 items-center">
            <Text className="text-gray-500 mb-2">الموقع</Text>
            {/* Locate Me Button */}
            <TouchableOpacity 
                onPress={getCurrentLocation}
                disabled={locationLoading}
                className="flex-row items-center bg-teal-50 px-3 py-1 rounded-full mb-2"
            >
                {locationLoading ? <ActivityIndicator size="small" color="#0d9488" /> : <MapPinIcon size={16} color="#0d9488" />}
                <Text className="text-teal-700 text-xs ml-1 font-bold">تحديد موقعي الحالي</Text>
            </TouchableOpacity>
          </View>
          
           {/* Address Input */}
           <TextInput 
              className="bg-gray-50 p-3 rounded-lg text-right border border-gray-200 mb-3"
              placeholder="اكتب العنوان بالتفصيل (المنطقة، الشارع، علامة مميزة)"
              value={address}
              onChangeText={setAddress}
              multiline
            />

            <View className="flex-row gap-3">
                <TextInput 
                    className="flex-1 bg-gray-50 p-3 rounded-lg text-right border border-gray-200"
                    placeholder="رقم الدور"
                    value={floor}
                    onChangeText={setFloor}
                    keyboardType="numeric"
                />
                <TextInput 
                    className="flex-1 bg-gray-50 p-3 rounded-lg text-right border border-gray-200"
                    placeholder="رقم الشقة"
                    value={apartment}
                    onChangeText={setApartment}
                    keyboardType="numeric"
                />
            </View>
            
            <TextInput 
                className="bg-gray-50 p-3 rounded-lg text-right border border-gray-200 mt-3"
                placeholder="رقم هاتف إضافي للتواصل (اختياري)"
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
              <Text className={`font-bold ${paymentMethod === 'cash' ? 'text-teal-700' : 'text-gray-700'}`}>دفع نقدي عند الوصول</Text>
            </View>
            {paymentMethod === 'cash' && <CheckCircleIcon color="#0d9488" size={24} />}
          </TouchableOpacity>

          <TouchableOpacity 
            onPress={() => setPaymentMethod('card')}
            className={`bg-white p-4 rounded-xl flex-row-reverse items-center justify-between border ${paymentMethod === 'card' ? 'border-teal-500 bg-teal-50' : 'border-gray-200'}`}
          >
            <View className="flex-row-reverse items-center">
              <Text className="text-2xl ml-3">💳</Text>
              <Text className={`font-bold ${paymentMethod === 'card' ? 'text-teal-700' : 'text-gray-700'}`}>بطاقة بنكية / فيزا</Text>
            </View>
            {paymentMethod === 'card' && <CheckCircleIcon color="#0d9488" size={24} />}
          </TouchableOpacity>


        </View>

        {/* Breakdown */}
        <View className="bg-white p-5 rounded-2xl shadow-sm mb-6">
          <View className="flex-row-reverse justify-between mb-2">
            <Text className="text-gray-500">سعر الخدمة</Text>
            <Text className="text-gray-800">{servicePrice.toFixed(2)} ج.م</Text>
          </View>
          <View className="flex-row-reverse justify-between mb-2">
            <Text className="text-gray-500">رسوم توصيل (انتقالات)</Text>
            <Text className="text-gray-800">{deliveryFee.toFixed(2)} ج.م</Text>
          </View>
          <View className="flex-row-reverse justify-between mb-2">
            <Text className="text-gray-500">ضريبة ق.م</Text>
            <Text className="text-gray-800">{tax.toFixed(2)} ج.م</Text>
          </View>
          <View className="h-[1px] bg-gray-100 my-2" />
          <View className="flex-row-reverse justify-between">
            <Text className="text-gray-900 font-bold text-lg">الإجمالي الكلي</Text>
            <Text className="text-teal-600 font-bold text-lg">{totalPrice.toFixed(2)} ج.م</Text>
          </View>
        </View>

      </ScrollView>

      <View className="p-6 bg-white shadow-lg border-t border-gray-100">
        {loading ? (
          <ActivityIndicator size="large" color="#0d9488" />
        ) : (
          <View>
              <Button 
                title={paymentMethod === 'card' ? "الدفع الإلكتروني وتأكيد الطلب" : "تأكيد وطلب الممرض"}
                onPress={handleOrderPlacement} 
              />
          </View>
        )}
        <Text className="text-center text-gray-400 text-xs mt-3">بالضغط على تأكيد أنت توافق على شروط الخدمة</Text>
      </View>

    </View>
  );
}
