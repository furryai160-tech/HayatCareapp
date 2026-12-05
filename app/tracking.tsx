import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, Image, Alert, ActivityIndicator, StyleSheet, Dimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PhoneIcon, ChatBubbleLeftRightIcon, XMarkIcon, CheckCircleIcon } from 'react-native-heroicons/solid';
import { doc, onSnapshot, getDoc, updateDoc, increment, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../src/lib/firebase';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';

const { width, height } = Dimensions.get('window');

// Default location (Cairo) if none provided
const DEFAULT_REGION = {
    latitude: 30.0444,
    longitude: 31.2357,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
};

export default function TrackingScreen() {
  const router = useRouter();
  const { orderId, showSuccess } = useLocalSearchParams();
  const [order, setOrder] = useState<any>(null);
  const [provider, setProvider] = useState<any>(null);
  const [providerLocation, setProviderLocation] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const mapRef = useRef<MapView>(null);
  
  const [showSuccessOverlay, setShowSuccessOverlay] = useState(showSuccess === 'true');
  const [previousStatus, setPreviousStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) return;

    // Listen to Order Status Updates
    const unsubscribe = onSnapshot(doc(db, 'orders', orderId as string), async (snapshot) => {
      if (snapshot.exists()) {
        const orderData = snapshot.data();
        setOrder(orderData);
        
        // If providerLocation is in order (synced from provider app)
        if (orderData.providerLocation) {
             setProviderLocation(orderData.providerLocation);
        }

        const currentStatus = orderData.status;

        // Fetch Provider Details if providerId exists and not loaded
        if (orderData.providerId && (!provider || provider.id !== orderData.providerId)) {
          // Listen to provider doc for real-time location if not in order
          const providerUnsub = onSnapshot(doc(db, 'providers', orderData.providerId), (pSnap) => {
              if (pSnap.exists()) {
                  const pData = pSnap.data();
                  setProvider({ id: pSnap.id, ...pData });
                  // If provider has location field
                  if (pData.location) {
                      setProviderLocation(pData.location);
                  }
              }
          });
        }

        if (currentStatus?.toLowerCase() === 'accepted' && !showSuccessOverlay) {
             Alert.alert(
                 'تم قبول الطلب',
                 'وافق الطبيب على الطلب وهو في الطريق إليك.',
                 [
                     { text: 'حسناً', onPress: () => {} }
                 ]
             );
        }

        setPreviousStatus(currentStatus);

      } else {
        Alert.alert('خطأ', 'الطلب غير موجود');
        router.back();
      }
      setLoading(false);
    });
    
    return () => unsubscribe();
  }, [orderId, showSuccessOverlay]);

  // Focus Map on Updates
  useEffect(() => {
      if (mapRef.current && (order?.location || providerLocation)) {
          const coordinates = [];
          if (order?.location) coordinates.push(order.location);
          if (providerLocation) coordinates.push(providerLocation);
          
          if (coordinates.length > 1) {
              mapRef.current.fitToCoordinates(coordinates, {
                  edgePadding: { top: 100, right: 50, bottom: 350, left: 50 },
                  animated: true,
              });
          } else if (coordinates.length === 1) {
              mapRef.current.animateToRegion({
                  ...coordinates[0],
                  latitudeDelta: 0.01,
                  longitudeDelta: 0.01,
              });
          }
      }
  }, [order, providerLocation]);

  const handleCancel = async () => {
    // Check cancellation count logic
    const userId = auth.currentUser?.uid;
    if (!userId) return;

    const userDocRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userDocRef);
    const userData = userSnap.data();
    
    const currentCount = userData?.cancellationCount || 0;
    
    let warningMsg = 'هل أنت متأكد من إلغاء الطلب؟';
    if (currentCount >= 2) {
        warningMsg = 'تحذير: لقد قمت بإلغاء عدة طلبات. الإلغاء المتكرر قد يؤدي إلى فرض غرامات أو حظر الحساب. هل ترغب بالاستمرار؟';
    }

    Alert.alert('إلغاء الطلب', warningMsg, [
      { text: 'تراجع', style: 'cancel' },
      { 
        text: 'نعم، إلغاء', 
        style: 'destructive', 
        onPress: async () => {
          try {
            await updateDoc(doc(db, 'orders', orderId as string), { status: 'cancelled' });
            
            // Penalty Increment
            await updateDoc(userDocRef, { 
                cancellationCount: increment(1),
                lastCancellationTime: serverTimestamp()
            });
            
            router.replace('/(patient)/home');
          } catch (e) {
            Alert.alert('خطأ', 'فشل الإلغاء');
          }
        } 
      }
    ]);
  };

  const status = order?.status || 'Pending';

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-100">
        <ActivityIndicator size="large" color="#0d9488" />
        <Text className="mt-4 text-gray-500">جاري تحميل بيانات الطلب...</Text>
      </View>
    );
  }

  // Success Overlay Component
  if (showSuccessOverlay) {
      return (
          <View className="flex-1 bg-teal-600 justify-center items-center px-6">
              <StatusBar style="light" />
              <View className="bg-white p-8 rounded-3xl items-center w-full shadow-2xl">
                  <CheckCircleIcon size={80} color="#0d9488" />
                  <Text className="text-2xl font-bold text-gray-800 mt-4 mb-2">تم الدفع بنجاح!</Text>
                  <Text className="text-gray-500 text-center mb-6">تم تأكيد طلبك بنجاح وجاري الآن البحث عن أقرب ممرض متاح لك.</Text>
                  
                  <View className="w-full bg-gray-50 p-4 rounded-xl mb-6">
                      <View className="flex-row justify-between mb-2">
                          <Text className="font-bold text-gray-800">رقم الطلب</Text>
                          <Text className="text-gray-600">#{String(orderId).slice(0, 6).toUpperCase()}</Text>
                      </View>
                      <View className="flex-row justify-between">
                          <Text className="font-bold text-gray-800">حالة الدفع</Text>
                          <Text className="text-green-600 font-bold">مدفوع (Visa)</Text>
                      </View>
                  </View>

                  <TouchableOpacity 
                      className="bg-teal-600 w-full py-4 rounded-xl shadow-lg shadow-teal-200"
                      onPress={() => setShowSuccessOverlay(false)}
                  >
                      <Text className="text-white text-center font-bold text-lg">تتبع حالة الطلب</Text>
                  </TouchableOpacity>
              </View>
          </View>
      );
  }

  return (
    <View className="flex-1 bg-gray-100 relative">
      <StatusBar style="dark" />
      
      {/* MAP VIEW */}
      <View className="flex-1 bg-gray-200">
        <MapView
            ref={mapRef}
            style={StyleSheet.absoluteFill}
            initialRegion={order?.location ? { ...order.location, latitudeDelta: 0.01, longitudeDelta: 0.01 } : DEFAULT_REGION}
            // provider={PROVIDER_GOOGLE} // Remove if not configured
        >
            {/* Patient Location */}
            {order?.location && (
                <Marker coordinate={order.location} title="موقعك">
                    <View className="bg-blue-500 p-2 rounded-full border-2 border-white shadow-sm">
                        <View className="w-2 h-2 bg-white rounded-full" />
                    </View>
                </Marker>
            )}

            {/* Provider Location */}
            {providerLocation && (
                <Marker coordinate={providerLocation} title={provider?.name || "المختص"}>
                    <Image 
                        source={{ uri: provider?.image || `https://ui-avatars.com/api/?name=${provider?.name || 'Dr'}&background=0d9488&color=fff` }} 
                        className="w-10 h-10 rounded-full border-2 border-teal-600"
                    />
                </Marker>
            )}

            {/* Path (Line) */}
            {order?.location && providerLocation && (
                <Polyline 
                    coordinates={[order.location, providerLocation]}
                    strokeColor="#0d9488"
                    strokeWidth={4}
                    lineDashPattern={[5, 5]}
                />
            )}
        </MapView>
      </View>

      {/* FLOATING STATUS CARD */}
      <View className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-2xl p-6 min-h-[280px]">
        
        {/* Drag Indicator */}
        <View className="items-center mb-6">
          <View className="w-12 h-1 bg-gray-300 rounded-full mb-4" />
          
          {status === 'Pending' && (
             <View className="items-center">
               <Text className="text-xl font-bold text-gray-800 animate-pulse">جاري البحث عن مقدم خدمة...</Text>
               <Text className="text-gray-500 text-sm mt-1">يتم الآن إشعار أقرب المختصين</Text>
             </View>
          )}

          {(status === 'accepted' || status === 'assigned') && (
             <View className="items-center">
               <Text className="text-xl font-bold text-teal-700">المختص في الطريق إليك</Text>
               <Text className="text-gray-500 text-sm mt-1">المختص يتحرك نحو موقعك الآن</Text>
             </View>
          )}

           {status === 'arrived' && (
             <View className="items-center">
               <Text className="text-xl font-bold text-blue-600">المختص وصل للموقع</Text>
               <Text className="text-gray-500 text-sm mt-1">يرجى استقباله</Text>
             </View>
          )}

             {status === 'started' && (
             <View className="items-center">
               <Text className="text-xl font-bold text-green-600">الجلسة قيد التنفيذ</Text>
             </View>
          )}
        </View>

        {/* Provider Details (Only if Accepted/Arrived/Started) */}
        {provider && (
          <View className="bg-gray-50 p-4 rounded-2xl flex-row-reverse items-center mb-6 border border-gray-100">
            <Image 
              source={{ uri: provider.image || `https://ui-avatars.com/api/?name=${provider.name}&background=0d9488&color=fff` }} 
              className="w-14 h-14 rounded-full ml-4"
            />
            <View className="flex-1 items-end mr-4">
               <Text className="font-bold text-gray-900 text-lg">{provider.name}</Text>
               <Text className="text-gray-500 text-sm">{provider.specialty}</Text>
               <View className="flex-row items-center mt-1">
                   {/* Star Rating can go here */}
                   <Text className="text-xs text-yellow-500 font-bold">⭐ 4.9</Text>
               </View>
            </View>
            <View className="flex-row gap-3">
               <TouchableOpacity className="bg-green-100 p-3 rounded-full">
                 <PhoneIcon color="#16a34a" size={20} />
               </TouchableOpacity>
               <TouchableOpacity className="bg-blue-100 p-3 rounded-full" onPress={() => router.push(`/chat/${provider.id}`)}>
                 <ChatBubbleLeftRightIcon color="#2563eb" size={20} />
               </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Action Buttons */}
        <View>
          {(status === 'Pending' || status === 'accepted') && (
            <TouchableOpacity 
               className="bg-red-50 h-14 rounded-xl flex-row items-center justify-center border border-red-100"
               onPress={handleCancel}
            >
               <XMarkIcon color="#ef4444" size={20} />
               <Text className="text-red-600 font-bold text-lg ml-2">إلغاء الطلب</Text>
            </TouchableOpacity>
          )}
        </View>

      </View>
    </View>
  );
}
