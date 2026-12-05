import React, { useState } from 'react';
import { View, ActivityIndicator, Text, SafeAreaView, Alert, TouchableOpacity, ScrollView, Image, TextInput } from 'react-native';
import { WebView } from 'react-native-webview';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { XMarkIcon, CreditCardIcon, CalendarDaysIcon, LockClosedIcon } from 'react-native-heroicons/outline';

export default function PaymentScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const paymentUrl = params.url as string;
  const returnUrl = params.returnUrl as string || '/'; // Where to go on success
  
  const [loading, setLoading] = useState(true);

  if (!paymentUrl) {
      Alert.alert('خطأ', 'رابط الدفع غير صحيح');
      router.back();
      return null;
  }

  const isMock = paymentUrl.includes('dummy_token');



  const handleNavigationStateChange = (navState: any) => {
    const { url } = navState;

    // Check for Paymob callbacks or Success indicators
    if (url.includes('success=true') || url.includes('approved') || url.includes('callback?success=true')) {
        router.replace({ pathname: returnUrl, params: { paymentStatus: 'success' } });
        return;
    }

    if (url.includes('success=false') || url.includes('declined') || url.includes('callback?success=false')) {
        Alert.alert('فشل الدفع', 'تم رفض العملية أو إلغاؤها');
        router.back();
        return;
    }
  };

  // Card State
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [name, setName] = useState('');

  // Validation Helpers
  const formatCardNumber = (text: string) => {
    const cleaned = text.replace(/\D/g, '');
    const matches = cleaned.match(/.{1,4}/g);
    return matches ? matches.join(' ') : cleaned;
  };

  const formatExpiry = (text: string) => {
    const cleaned = text.replace(/\D/g, '');
    if (cleaned.length >= 2) {
      return `${cleaned.slice(0, 2)}/${cleaned.slice(2, 4)}`;
    }
    return cleaned;
  };

  const validateLuhn = (number: string) => {
    const sanitized = number.replace(/\D/g, '');
    let sum = 0;
    let shouldDouble = false;
    for (let i = sanitized.length - 1; i >= 0; i--) {
      let digit = parseInt(sanitized.charAt(i));
      if (shouldDouble) {
        if ((digit *= 2) > 9) digit -= 9;
      }
      sum += digit;
      shouldDouble = !shouldDouble;
    }
    return (sum % 10) === 0;
  };

  const validateExpiry = (date: string) => {
     if (date.length !== 5) return false;
     const [month, year] = date.split('/');
     const numMonth = parseInt(month, 10);
     const numYear = parseInt('20' + year, 10);
     const now = new Date();
     const currentYear = now.getFullYear();
     const currentMonth = now.getMonth() + 1;

     if (numMonth < 1 || numMonth > 12) return false;
     if (numYear < currentYear) return false;
     if (numYear === currentYear && numMonth < currentMonth) return false;
     return true;
  };

  if (isMock) {
    return (
      <View className="flex-1 bg-gray-50">
        <StatusBar style="dark" />
        <SafeAreaView className="flex-1">
          {/* Header */}
          <View className="flex-row justify-between items-center p-4 bg-white shadow-sm z-10">
            <Text className="text-lg font-bold text-gray-800">الدفع الآمن</Text>
            <TouchableOpacity onPress={() => router.back()} className="p-2 bg-gray-50 rounded-full">
               <XMarkIcon size={24} color="#374151" />
            </TouchableOpacity>
          </View>

          <ScrollView className="flex-1 p-6">
            
            {/* Card Visualization */}
            <View className="bg-teal-600 h-48 rounded-2xl p-6 shadow-xl mb-8 justify-between">
               <View className="flex-row justify-between items-start">
                  <Image 
                    source={{ uri: 'https://upload.wikimedia.org/wikipedia/commons/4/41/Visa_Logo.png' }} 
                    className="w-16 h-8" 
                    resizeMode="contain"
                  />
                  <Text className="text-white font-bold text-lg italic">Bank Misr</Text>
               </View>
               <View>
                  <Text className="text-teal-100 text-xl font-mono tracking-widest mb-2">
                    {cardNumber || '0000 0000 0000 0000'}
                  </Text>
                  <View className="flex-row justify-between">
                     <Text className="text-teal-50 text-xs">CARD HOLDER</Text>
                     <Text className="text-teal-50 text-xs">EXPIRES</Text>
                  </View>
                  <View className="flex-row justify-between items-end">
                     <Text className="text-white font-bold uppercase">{name || 'YOUR NAME'}</Text>
                     <Text className="text-white font-bold">{expiry || 'MM/YY'}</Text>
                  </View>
               </View>
            </View>

            {/* Form Inputs */}
            <View className="bg-white p-6 rounded-2xl shadow-sm space-y-4">
               <View>
                  <Text className="text-gray-700 font-bold mb-2 text-right">رقم البطاقة</Text>
                  <View className="bg-gray-50 border border-gray-200 rounded-xl p-3 flex-row items-center">
                     <CreditCardIcon size={24} color="#9ca3af" />
                     <TextInput 
                        placeholder="0000 0000 0000 0000"
                        className="flex-1 text-right ml-3 font-bold text-gray-700"
                        keyboardType="numeric"
                        value={cardNumber}
                        onChangeText={(t) => setCardNumber(formatCardNumber(t))}
                        maxLength={19}
                     />
                  </View>
               </View>

               <View className="flex-row gap-4">
                  <View className="flex-1">
                     <Text className="text-gray-700 font-bold mb-2 text-right">CVC</Text>
                     <View className="bg-gray-50 border border-gray-200 rounded-xl p-3 flex-row items-center">
                        <LockClosedIcon size={20} color="#9ca3af" />
                        <TextInput 
                            placeholder="123"
                            className="flex-1 text-right ml-3 font-bold text-gray-700"
                            keyboardType="numeric"
                            value={cvc}
                            onChangeText={(t) => setCvc(t.replace(/\D/g, ''))}
                            maxLength={3}
                        />
                     </View>
                  </View>
                  <View className="flex-1">
                     <Text className="text-gray-700 font-bold mb-2 text-right">تاريخ الانتهاء</Text>
                     <View className="bg-gray-50 border border-gray-200 rounded-xl p-3 flex-row items-center">
                        <CalendarDaysIcon size={20} color="#9ca3af" />
                        <TextInput 
                            placeholder="MM/YY"
                            className="flex-1 text-right ml-3 font-bold text-gray-700"
                            value={expiry}
                            onChangeText={(t) => setExpiry(formatExpiry(t))}
                            maxLength={5}
                            keyboardType="numeric"
                        />
                     </View>
                  </View>
               </View>

               <View>
                  <Text className="text-gray-700 font-bold mb-2 text-right">الاسم على البطاقة</Text>
                  <TextInput 
                      className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-right font-bold text-gray-700"
                      placeholder="Name on Card"
                      value={name}
                      onChangeText={setName}
                  />
               </View>
            </View>

            <View className="mt-8">
               <TouchableOpacity 
                 className="bg-teal-600 p-4 rounded-xl shadow-lg shadow-teal-200 mb-4"
                 onPress={() => {
                    if (!validateLuhn(cardNumber)) {
                        Alert.alert('خطأ', 'رقم البطاقة غير صحيح (Luhn Check Failed)');
                        return;
                    }
                    if (!validateExpiry(expiry)) {
                         Alert.alert('خطأ', 'تاريخ الانتهاء غير صحيح أو منتهي');
                         return;
                    }
                    if (cvc.length < 3) {
                         Alert.alert('خطأ', 'رمز CVC يجب أن يكون 3 أرقام');
                         return;
                    }
                    if (name.length < 3) {
                         Alert.alert('خطأ', 'يرجى كتابة الاسم الموجود على البطاقة');
                         return;
                    }

                    setLoading(true);
                    setTimeout(() => {
                        router.replace({ pathname: returnUrl, params: { paymentStatus: 'success' } });
                    }, 2000);
                 }}
               >
                  {loading ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text className="text-white text-center font-bold text-lg">تأكيد الدفع 🚀</Text>
                  )}
               </TouchableOpacity>

               <TouchableOpacity 
                 onPress={() => router.back()}
                 className="p-4"
               >
                  <Text className="text-red-500 text-center font-bold">إلغاء العملية</Text>
               </TouchableOpacity>
            </View>

          </ScrollView>
        </SafeAreaView>
      </View>
    );
  }

  // Real Webview Render for !isMock
  return (
    <View className="flex-1 bg-white">
      <StatusBar style="dark" />
      <SafeAreaView className="flex-1">
        
        {/* Header */}
        <View className="flex-row justify-between items-center p-4 border-b border-gray-100 bg-white z-10">
          <Text className="text-lg font-bold text-gray-800">بوابة الدفع الإلكتروني</Text>
          <TouchableOpacity onPress={() => router.back()} className="p-2 bg-gray-50 rounded-full">
            <XMarkIcon size={24} color="#374151" />
          </TouchableOpacity>
        </View>

        {loading && (
            <View className="absolute inset-0 justify-center items-center bg-white z-20 mt-20">
                <ActivityIndicator size="large" color="#0d9488" />
            </View>
        )}

        <WebView
            source={{ uri: paymentUrl }}
            onLoadEnd={() => setLoading(false)}
            onNavigationStateChange={handleNavigationStateChange}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            startInLoadingState={true}
            renderLoading={() => <View />}
            className="flex-1"
        />
      </SafeAreaView>
    </View>
  );
}
