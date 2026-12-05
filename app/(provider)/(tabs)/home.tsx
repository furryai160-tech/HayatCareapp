import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Switch, Alert, Modal, Image } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MapPinIcon, ClockIcon, BanknotesIcon } from 'react-native-heroicons/outline';
import { useRouter } from 'expo-router';
import { collection, query, where, onSnapshot, updateDoc, doc, getDoc } from 'firebase/firestore';
import { db, auth } from '../../../src/lib/firebase';

export default function ProviderHomeScreen() {
  const router = useRouter();
  const [isOnline, setIsOnline] = useState(false);
  const [incomingRequest, setIncomingRequest] = useState<any>(null);
  const [providerName, setProviderName] = useState('شريكنا');

  // Fetch Provider Profile
  useEffect(() => {
    const fetchProfile = async () => {
      if (auth.currentUser) {
        const docRef = doc(db, 'providers', auth.currentUser.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setProviderName(docSnap.data().name);
        }
      }
    };
    fetchProfile();
  }, []);

  // Real Incoming Request Listener
  useEffect(() => {
    if (!isOnline) {
      setIncomingRequest(null);
      return;
    }

    // Listen for orders with status 'Pending'
    // In a real app, you might filter by location or provider specific assignment
    const q = query(
      collection(db, 'orders'), 
      where('status', '==', 'Pending')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      // Just pick the first pending order for demo purposes
      if (!snapshot.empty) {
        setIncomingRequest({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() });
      } else {
        setIncomingRequest(null);
      }
    });

    return () => unsubscribe();
  }, [isOnline]);

  const handleAccept = async () => {
    if (!incomingRequest) return;

    try {
      // Update order status to 'Accepted' and assign current provider
      await updateDoc(doc(db, 'orders', incomingRequest.id), {
        status: 'Accepted',
        providerId: auth.currentUser?.uid,
        providerName: providerName // Use real provider name
      });

      Alert.alert("تم القبول", "توجه إلى موقع العميل الآن");
      setIncomingRequest(null);
      router.push('/(provider)/tasks'); 
    } catch (error) {
      console.error(error);
      Alert.alert("خطأ", "حدث خطأ أثناء قبول الطلب");
    }
  };

  return (
    <View className="flex-1 bg-gray-50">
      <StatusBar style="dark" />
      
      {/* HEADER with Online Toggle */}
      <View className="bg-white px-6 pt-14 pb-6 rounded-b-3xl shadow-sm">
        <View className="flex-row justify-between items-center mb-6">
          <View className="flex-row items-center gap-2">
            <Switch 
              value={isOnline}
              onValueChange={setIsOnline}
              trackColor={{ false: '#d1d5db', true: '#0d9488' }}
              thumbColor={'#ffffff'}
            />
            <Text className={`font-bold ${isOnline ? 'text-teal-700' : 'text-gray-400'}`}>
              {isOnline ? 'متاح لاستقبال الطلبات' : 'غير متاح حالياً'}
            </Text>
          </View>
          <View className="items-end">
             <Text className="text-gray-800 font-bold text-lg">أهلاً، {providerName}</Text>
             {/* <Text className="text-gray-500 text-xs">Rating: ⭐ 5.0</Text> */}
          </View>
        </View>

        {/* Status Card */}
        <View className={`p-6 rounded-2xl items-center justify-center border-2 border-dashed ${isOnline ? 'bg-teal-50 border-teal-200' : 'bg-gray-100 border-gray-300'}`}>
           <Text className={`text-4xl mb-2 ${isOnline ? 'opacity-100' : 'opacity-40'}`}>📡</Text>
           <Text className={`font-medium ${isOnline ? 'text-teal-800' : 'text-gray-500'}`}>
             {isOnline ? 'جاري البحث عن طلبات قريبة...' : 'قم بتفعيل الحالة لاستقبال طلبات'}
           </Text>
        </View>
      </View>



      {/* INCOMING REQUEST MODAL */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={!!incomingRequest}
        onRequestClose={() => setIncomingRequest(null)}
      >
        <View className="flex-1 bg-black/60 justify-end">
          <View className="bg-white rounded-t-3xl p-6 min-h-[400px]">
            <View className="items-center mb-6">
               <View className="w-16 h-1 bg-gray-300 rounded-full mb-4" />
               <Text className="text-teal-600 font-bold text-lg animate-pulse">طلب جديد!</Text>
               <Text className="text-gray-500 text-sm">أمامك 30 ثانية للقبول</Text>
            </View>

            <View className="bg-teal-50 p-6 rounded-2xl mb-6">
               <View className="flex-row-reverse justify-between items-start mb-4">
                  <View className="items-end">
                     <Text className="font-bold text-gray-800 text-lg">{incomingRequest?.serviceName || 'خدمة طبية'}</Text>
                     <Text className="text-gray-600">{incomingRequest?.customerName || 'مريض'}</Text>
                  </View>
                  <View className="bg-white px-3 py-1 rounded-lg">
                     <Text className="text-teal-700 font-bold">{incomingRequest?.price || '200'} ج.م</Text>
                  </View>
               </View>

               <View className="space-y-3">
                 <View className="flex-row-reverse items-center">
                    <MapPinIcon size={20} color="#4b5563" />
                    <Text className="mr-2 text-gray-600 font-medium">موقع العميل: {incomingRequest?.location || 'غير محدد'}</Text>
                 </View>
                 <View className="flex-row-reverse items-center">
                    <ClockIcon size={20} color="#4b5563" />
                    <Text className="mr-2 text-gray-600 font-medium">الوقت: فوري</Text>
                 </View>
                 <View className="flex-row-reverse items-center">
                    <BanknotesIcon size={20} color="#4b5563" />
                    <Text className="mr-2 text-gray-600 font-medium">الدفع: نقدي</Text>
                 </View>
               </View>
            </View>

            <View className="flex-row gap-4 mb-4">
               <TouchableOpacity 
                 onPress={() => setIncomingRequest(null)}
                 className="flex-1 bg-red-50 h-14 rounded-xl items-center justify-center border border-red-100"
               >
                 <Text className="text-red-600 font-bold">تجاهل</Text>
               </TouchableOpacity>
               
               <TouchableOpacity 
                 onPress={handleAccept}
                 className="flex-[2] bg-teal-600 h-14 rounded-xl items-center justify-center shadow-lg shadow-teal-200"
               >
                 <Text className="text-white font-bold text-lg">قبول الطلب</Text>
               </TouchableOpacity>
            </View>

          </View>
        </View>
      </Modal>

    </View>
  );
}
