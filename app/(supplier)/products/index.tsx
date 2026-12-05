import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PlusIcon, ArchiveBoxIcon, TrashIcon } from 'react-native-heroicons/outline'; // Added TrashIcon just in case
import { collection, query, where, getDocs } from 'firebase/firestore';
import { auth, db } from '../../../src/lib/firebase'; // Updated Import Path

export default function SupplierProductsScreen() {
  const router = useRouter();
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMyProducts();
  }, []);

  const fetchMyProducts = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    try {
        const q = query(
            collection(db, 'products'),
            where('supplierId', '==', auth.currentUser.uid)
        );
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setProducts(data);
    } catch (error) {
        console.error(error);
    } finally {
        setLoading(false);
    }
  };

  return (
    <View className="flex-1 bg-gray-50">
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="bg-white px-6 pt-14 pb-4 shadow-sm flex-row justify-between items-center z-10">
         <TouchableOpacity 
            onPress={() => router.push('/(supplier)/products/add')}
            className="p-2 bg-teal-50 rounded-full"
         >
            <PlusIcon size={24} color="#0d9488" />
         </TouchableOpacity>
         <Text className="text-xl font-bold text-gray-800">منتجاتي</Text>
         <View className="w-10" />
      </View>

      {loading ? (
        <View className="flex-1 justify-center items-center">
            <ActivityIndicator size="large" color="#0d9488" />
        </View>
      ) : products.length === 0 ? (
        <View className="flex-1 justify-center items-center p-6">
            <ArchiveBoxIcon size={64} color="#d1d5db" />
            <Text className="text-gray-400 mt-4 text-center">لا توجد منتجات مضافة بعد.{'\n'}أضف أول منتج لك لتبدأ البيع.</Text>
            <TouchableOpacity 
                onPress={() => router.push('/(supplier)/products/add')}
                className="mt-6 bg-teal-600 px-6 py-3 rounded-xl"
            >
                <Text className="text-white font-bold">إضافة منتج جديد</Text>
            </TouchableOpacity>
        </View>
      ) : (
        <FlatList
            data={products}
            keyExtractor={item => item.id}
            contentContainerClassName="p-6"
            renderItem={({ item }) => (
                <View className="bg-white p-4 rounded-xl shadow-sm mb-4 flex-row-reverse">
                    <Image 
                        source={{ uri: item.imageUrl || `https://ui-avatars.com/api/?name=${item.name}` }} 
                        className="w-20 h-20 rounded-lg bg-gray-100 ml-4"
                    />
                    <View className="flex-1 justify-center">
                        <Text className="text-right font-bold text-gray-800 text-base">{item.name}</Text>
                        <Text className="text-right text-teal-600 font-bold mt-1">{item.price} ج.م</Text>
                        <Text className="text-right text-gray-500 text-xs mt-1">المخزون: {item.stock || 0}</Text>
                        <Text className={`text-right text-xs mt-2 ${item.isActive ? 'text-green-600' : 'text-red-500'}`}>
                            {item.isActive ? '• نشط' : '• غير نشط'}
                        </Text>
                    </View>
                </View>
            )}
        />
      )}
    </View>
  );
}
