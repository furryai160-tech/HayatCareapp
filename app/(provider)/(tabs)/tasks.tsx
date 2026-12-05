import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, Alert, ActivityIndicator, Linking, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MapPinIcon, ClockIcon, CheckCircleIcon, ArrowTopRightOnSquareIcon } from 'react-native-heroicons/outline';
import { collection, query, where, onSnapshot, updateDoc, doc, orderBy, increment, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../../../src/lib/firebase';
import { TextInput, Modal } from 'react-native'; // Ensure Modal/TextInput if custom UI needed, but using Alert.prompt for simplicity if supported on iOS, otherwise custom modal. Since Alert.prompt is iOS only, we need a custom modal or simple Alert for reason?
// User asked to send reason. Alert.prompt is iOS only. We'll use a simple Modal for cross-platform reason input.

export default function ProviderTasks() {
  const [filter, setFilter] = useState('active');
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Cancel Modal State
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [selectedTaskToCancel, setSelectedTaskToCancel] = useState<any>(null);
  const [cancelReason, setCancelReason] = useState('');

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, 'orders'),
      where('providerId', '==', auth.currentUser.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedTasks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      fetchedTasks.sort((a: any, b: any) => {
         const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
         const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
         return timeB - timeA;
      });
      setTasks(fetchedTasks);
      setLoading(false);
    }, (error) => {
      console.error("Tasks Snapshot Error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const completeTask = async (item: any) => {
    try {
      const commissionRate = 0.25;
      const price = Number(item.price) || 0;
      const commission = price * commissionRate;
      const earnings = price - commission;

      await updateDoc(doc(db, 'orders', item.id), {
        status: 'Completed',
        completedAt: new Date()
      });

      const providerRef = doc(db, 'providers', auth.currentUser!.uid);
      
      if (item.paymentMethod === 'cash') {
          await updateDoc(providerRef, {
              debtAmount: increment(commission)
          });
      } else {
          await updateDoc(providerRef, {
              walletBalance: increment(earnings)
          });
      }
      
      Alert.alert('نجاح', 'تم إنهاء المهمة بنجاح.');
    } catch (error) {
      console.error(error);
      Alert.alert('خطأ', 'حدث خطأ أثناء تحديث حالة الطلب');
    }
  };

  const initiateCancel = (item: any) => {
      setSelectedTaskToCancel(item);
      setCancelModalVisible(true);
  };

  const confirmCancel = async () => {
      if (!selectedTaskToCancel) return;
      if (!cancelReason.trim()) {
          Alert.alert('تنبيه', 'يرجى كتابة سبب الإلغاء');
          return;
      }

      try {
          // 1. Update Order Status
          await updateDoc(doc(db, 'orders', selectedTaskToCancel.id), {
              status: 'Cancelled',
              cancellationReason: cancelReason,
              cancelledBy: 'provider',
              cancelledAt: serverTimestamp()
          });

          // 2. Send Message to Patient
          const patientId = selectedTaskToCancel.userId; // Assuming userId is patient
          const providerId = auth.currentUser!.uid;
          const ids = [providerId, patientId].sort();
          const chatRoomId = ids.join('_');

          // Ensure chat exists or write to it
          // We assume chat flows already created room, if not this might fail if rules strict, 
          // but usually we can write if we are participant.
          
          await addDoc(collection(db, 'chats', chatRoomId, 'messages'), {
              _id: Math.random().toString(36).substring(7),
              text: `⚠️ تم إلغاء المهمة من قبل المختص.\nالسبب: ${cancelReason}`,
              createdAt: serverTimestamp(),
              senderId: providerId,
              user: { _id: providerId },
              type: 'text'
          });

          await updateDoc(doc(db, 'chats', chatRoomId), {
              lastMessage: `⚠️ تم إلغاء المهمة: ${cancelReason}`,
              updatedAt: serverTimestamp()
          });

          Alert.alert('تم الإلغاء', 'تم إلغاء المهمة وإبلاغ المريض.');
          setCancelModalVisible(false);
          setCancelReason('');
          setSelectedTaskToCancel(null);

      } catch (error) {
          console.error(error);
          Alert.alert('خطأ', 'فشل إلغاء المهمة');
      }
  };

  const openLocation = (locationCoords: any) => {
      if (!locationCoords || !locationCoords.latitude || !locationCoords.longitude) {
          Alert.alert('تنبيه', 'الموقع الجغرافي غير متوفر لهذا الطلب');
          return;
      }
      const { latitude, longitude } = locationCoords;
      const label = 'Patient Location';
      const url = Platform.select({
        ios: `maps:0,0?q=${label}@${latitude},${longitude}`,
        android: `geo:0,0?q=${latitude},${longitude}(${label})`
      });
      const universalUrl = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;

      Linking.canOpenURL(url!).then(supported => {
          if (supported) {
              Linking.openURL(url!);
          } else {
              Linking.openURL(universalUrl);
          }
      }).catch(() => Linking.openURL(universalUrl)); 
  };

  const renderItem = ({ item }: { item: any }) => (
    <View className="bg-white p-5 rounded-2xl mb-4 shadow-sm border border-gray-100">
      <View className="flex-row-reverse justify-between items-start mb-2">
         <Text className="font-bold text-lg text-gray-800">{item.serviceName || 'خدمة طبية'}</Text>
         <View className={`px-2 py-1 rounded-md ${['accepted', 'booked', 'started', 'arrived'].includes(item.status?.toLowerCase()) ? 'bg-green-100' : 'bg-gray-100'}`}>
           <Text className={`text-xs font-bold ${['accepted', 'booked', 'started', 'arrived'].includes(item.status?.toLowerCase()) ? 'text-green-700' : 'text-gray-500'}`}>
             {['accepted', 'booked'].includes(item.status?.toLowerCase()) ? 'جاري التنفيذ' : 
              item.status?.toLowerCase() === 'completed' ? 'مكتملة' : item.status}
           </Text>
         </View>
      </View>

      <View className="space-y-2 mb-4">
        <View className="flex-row-reverse items-center justify-between">
            <View className="flex-row-reverse items-center flex-1 ml-2">
                <MapPinIcon size={18} color="#6b7280" />
                <Text className="mr-2 text-gray-600 text-sm flex-1 text-right" numberOfLines={2}>
                    {item.address || 'الموقع غير محدد'}
                </Text>
            </View>
        </View>
        
        {item.locationCoords && (
            <TouchableOpacity 
                onPress={() => openLocation(item.locationCoords)}
                className="flex-row-reverse items-center bg-blue-50 self-start px-3 py-1 rounded-lg border border-blue-100"
            >
                <ArrowTopRightOnSquareIcon size={16} color="#2563eb" />
                <Text className="mr-2 text-blue-700 font-bold text-xs">توجيه عبر الخريطة (GPS)</Text>
            </TouchableOpacity>
        )}

        <View className="flex-row-reverse items-center mt-2">
          <ClockIcon size={18} color="#6b7280" />
          <Text className="mr-2 text-gray-600 text-sm">
            {item.createdAt?.toDate ? new Date(item.createdAt.toDate()).toLocaleTimeString('ar-EG') : 'الآن'}
          </Text>
        </View>
      </View>

      <View className="flex-row justify-between items-center pt-3 border-t border-gray-100">
         <Text className="font-bold text-teal-700 text-base">{item.price} ج.م</Text>
         {['accepted', 'booked', 'started', 'arrived'].includes(item.status?.toLowerCase()) ? (
           <View className="flex-row gap-2">
               <TouchableOpacity 
                 onPress={() => initiateCancel(item)}
                 className="bg-red-50 px-3 py-2 rounded-lg flex-row items-center border border-red-100"
               >
                 <Text className="text-red-600 font-bold text-sm ml-1">إلغاء</Text>
               </TouchableOpacity>
               <TouchableOpacity 
                 onPress={() => completeTask(item)}
                 className="bg-teal-600 px-4 py-2 rounded-lg flex-row items-center"
               >
                 <Text className="text-white font-bold text-sm ml-1">إنهاء المهمة</Text>
                 <CheckCircleIcon size={16} color="white" />
               </TouchableOpacity>
           </View>
         ) : (
           <Text className="text-gray-400 text-xs">
             {item.status?.toLowerCase() === 'completed' ? 'تم الدفع' : item.status}
           </Text>
         )}
      </View>
    </View>
  );

  return (
    <View className="flex-1 bg-gray-50 pt-12 px-4">
      <StatusBar style="dark" />
      <Text className="text-right text-2xl font-bold text-gray-800 mb-6 px-2">المهام</Text>
      
      <View className="flex-row-reverse mb-6 bg-white p-1 rounded-xl shadow-sm">
        <TouchableOpacity 
          onPress={() => setFilter('active')} 
          className={`flex-1 py-2 rounded-lg items-center ${filter === 'active' ? 'bg-teal-600' : 'transparent'}`}
        >
          <Text className={`font-bold ${filter === 'active' ? 'text-white' : 'text-gray-500'}`}>الحالية</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          onPress={() => setFilter('completed')} 
          className={`flex-1 py-2 rounded-lg items-center ${filter === 'completed' ? 'bg-teal-600' : 'transparent'}`}
        >
          <Text className={`font-bold ${filter === 'completed' ? 'text-white' : 'text-gray-500'}`}>السجل</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#0d9488" className="mt-10" />
      ) : (
        <FlatList 
          data={tasks.filter(t => {
              const s = t.status ? t.status.toLowerCase() : '';
              if (filter === 'active') return ['accepted', 'booked', 'arrived', 'started'].includes(s);
              return s === 'completed';
          })}
          renderItem={renderItem}
          keyExtractor={item => item.id}
          ListEmptyComponent={
            <View className="items-center py-10">
              <Text className="text-gray-400">لا توجد مهام في هذه القائمة</Text>
            </View>
          }
        />
      )}
      {/* Cancel Reason Modal */}
      <Modal
        visible={cancelModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setCancelModalVisible(false)}
      >
        <View className="flex-1 justify-center items-center bg-black/60 p-6">
            <View className="bg-white rounded-2xl p-6 w-full shadow-xl">
                <Text className="text-xl font-bold text-gray-800 mb-4 text-right">سبب الإلغاء</Text>
                <Text className="text-gray-500 mb-4 text-right text-sm">سيتم إرسال هذا السبب للمريض</Text>
                
                <TextInput 
                    className="bg-gray-50 p-4 rounded-xl text-right border border-gray-200 mb-6 h-32"
                    placeholder="اكتب سبب الإلغاء هنا..."
                    value={cancelReason}
                    onChangeText={setCancelReason}
                    multiline
                    textAlignVertical="top"
                />

                <View className="flex-row gap-3">
                    <TouchableOpacity 
                        className="flex-1 bg-gray-100 p-4 rounded-xl items-center"
                        onPress={() => setCancelModalVisible(false)}
                    >
                        <Text className="font-bold text-gray-600">تراجع</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                        className="flex-1 bg-red-600 p-4 rounded-xl items-center"
                        onPress={confirmCancel}
                    >
                        <Text className="font-bold text-white">تأكيد الإلغاء</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
      </Modal>
    </View>
  );
}
