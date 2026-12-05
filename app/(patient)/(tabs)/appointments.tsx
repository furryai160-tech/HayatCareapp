import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, Image, ActivityIndicator, RefreshControl } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { CalendarIcon, ClockIcon, MapPinIcon } from 'react-native-heroicons/outline';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { db, auth } from '../../../src/lib/firebase';

export default function AppointmentsScreen() {
  const [filter, setFilter] = useState('upcoming'); // upcoming | completed | cancelled
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, 'orders'),
      where('userId', '==', auth.currentUser.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setAppointments(data);
      setLoading(false);
    }, (error) => {
      console.error("Appointments Error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    // The onSnapshot listener will automatically update the data
    // Just simulate a brief refresh delay for UX
    setTimeout(() => setRefreshing(false), 1000);
  };

  const filteredAppointments = appointments.filter(item => {
    // Map Firestore status to local filter
    // 'Pending', 'Accepted', 'Arrived', 'Started' -> 'upcoming'
    // 'Completed' -> 'completed'
    // 'Cancelled', 'Rejected' -> 'cancelled'
    
    const status = item.status || 'Pending';
    const lowerStatus = status.toLowerCase();

    if (filter === 'upcoming') {
        return ['pending', 'accepted', 'arrived', 'started', 'booked'].includes(lowerStatus);
    } else if (filter === 'completed') {
        return lowerStatus === 'completed';
    } else if (filter === 'cancelled') {
        return ['cancelled', 'rejected'].includes(lowerStatus);
    }
    return false;
  });

  const renderItem = ({ item }: { item: any }) => (
    <TouchableOpacity className="bg-white p-4 rounded-2xl mb-4 shadow-sm border border-gray-100">
      <View className="flex-row-reverse justify-between items-start mb-3">
        <View className="flex-row-reverse items-center gap-3">
          <Image 
            source={{ uri: item.providerImage || `https://ui-avatars.com/api/?name=${item.providerName || 'Provider'}&background=0d9488&color=fff` }} 
            className="w-12 h-12 rounded-full" 
          />
          <View>
            <Text className="text-right font-bold text-gray-800 text-base">{item.providerName || 'جاري التعيين...'}</Text>
            <Text className="text-right text-teal-600 text-xs">{item.serviceName || 'خدمة طبية'}</Text>
          </View>
        </View>
        <StatusBadge status={item.status} />
      </View>

      <View className="bg-gray-50 p-3 rounded-xl space-y-2">
        <View className="flex-row-reverse items-center">
           <CalendarIcon size={16} color="#6b7280" />
           <Text className="mr-2 text-gray-500 text-xs">
             {item.createdAt?.toDate ? new Date(item.createdAt.toDate()).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' }) : 'الآن'}
           </Text>
        </View>
        {item.time && (
            <View className="flex-row-reverse items-center">
            <ClockIcon size={16} color="#6b7280" />
            <Text className="mr-2 text-gray-500 text-xs">{item.time}</Text>
            </View>
        )}
        <View className="flex-row-reverse items-center">
           <MapPinIcon size={16} color="#6b7280" />
           <Text className="mr-2 text-gray-500 text-xs" numberOfLines={1}>{item.address || 'العنوان المسجل'}</Text>
        </View>
      </View>

      <View className="mt-4 flex-row justify-between items-center border-t border-gray-100 pt-3">
        <Text className="font-bold text-gray-900">{item.price || '---'} ج.م</Text>
        {['Pending', 'Accepted', 'Booked', 'Arrived'].includes(item.status) && (
          <TouchableOpacity className="bg-teal-50 px-4 py-2 rounded-lg">
            <Text className="text-teal-700 font-bold text-xs">تتبع الطلب</Text>
          </TouchableOpacity>
        )}
        {item.status === 'Completed' && (
          <TouchableOpacity className="bg-gray-100 px-4 py-2 rounded-lg">
             <Text className="text-gray-600 font-bold text-xs">إعادة حجز</Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );

  return (
    <View className="flex-1 bg-gray-50 pt-12 px-4">
      <StatusBar style="dark" />
      <Text className="text-right text-2xl font-bold text-gray-800 mb-6 px-2">مواعيدي</Text>
      
      {/* Filter Tabs */}
      <View className="flex-row-reverse mb-6 bg-white p-1 rounded-xl shadow-sm">
        <TabButton title="قادمة" active={filter === 'upcoming'} onPress={() => setFilter('upcoming')} />
        <TabButton title="مكتملة" active={filter === 'completed'} onPress={() => setFilter('completed')} />
        <TabButton title="ملغاة" active={filter === 'cancelled'} onPress={() => setFilter('cancelled')} />
      </View>

      {loading ? (
          <ActivityIndicator size="large" color="#0d9488" className="mt-10" />
      ) : (
          <FlatList 
            data={filteredAppointments}
            renderItem={renderItem}
            keyExtractor={item => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 20 }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={['#0d9488']}
                tintColor="#0d9488"
              />
            }
            ListEmptyComponent={
                <View className="items-center justify-center mt-20">
                    <Text className="text-gray-400">لا توجد مواعيد في هذه القائمة</Text>
                </View>
            }
          />
      )}
    </View>
  );
}

function TabButton({ title, active, onPress }: any) {
  return (
    <TouchableOpacity 
      onPress={onPress} 
      className={`flex-1 py-2 rounded-lg items-center ${active ? 'bg-teal-600' : 'transparent'}`}
    >
      <Text className={`font-bold ${active ? 'text-white' : 'text-gray-500'}`}>{title}</Text>
    </TouchableOpacity>
  );
}

function StatusBadge({ status }: { status: string }) {
  const s = status ? status.toLowerCase() : 'pending';
  let styles = { bg: 'bg-gray-100', text: 'text-gray-600', label: status };

  if (['pending', 'waiting'].includes(s)) styles = { bg: 'bg-yellow-50', text: 'text-yellow-700', label: 'قيد الانتظار' };
  else if (['accepted', 'booked'].includes(s)) styles = { bg: 'bg-blue-50', text: 'text-blue-700', label: 'تم القبول' };
  else if (['arrived', 'started'].includes(s)) styles = { bg: 'bg-purple-50', text: 'text-purple-700', label: 'جاري التنفيذ' };
  else if (s === 'completed') styles = { bg: 'bg-green-50', text: 'text-green-700', label: 'مكتملة' };
  else if (['cancelled', 'rejected'].includes(s)) styles = { bg: 'bg-red-50', text: 'text-red-700', label: 'ملغاة' };

  return (
    <View className={`${styles.bg} px-2 py-1 rounded-md`}>
      <Text className={`${styles.text} text-[10px] font-bold`}>{styles.label}</Text>
    </View>
  );
}
