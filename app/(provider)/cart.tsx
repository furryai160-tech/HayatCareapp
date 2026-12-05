import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { TrashIcon, ChevronRightIcon, ShoppingBagIcon } from 'react-native-heroicons/outline';
import { useCart } from '../../src/context/CartContext';

export default function ProviderCartScreen() {
  const router = useRouter();
  const { items, removeFromCart, clearCart, totalAmount } = useCart();

  const handleCheckout = () => {
    if (items.length === 0) {
        Alert.alert('السلة فارغة', 'أضف منتجات للسلة أولاً');
        return;
    }

    router.push({
        pathname: '/(provider)/checkout',
        params: {
            serviceName: 'مستلزمات طبية',
            price: totalAmount,
            items: JSON.stringify(items)
        }
    });
  };

  const handleClear = () => {
    Alert.alert('تفريغ السلة', 'هل أنت متأكد من حذف جميع العناصر؟', [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'حذف', onPress: clearCart, style: 'destructive' }
    ]);
  };

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="dark" />
      
      {/* HEADER */}
      <View className="px-6 pt-14 pb-4 border-b border-gray-100 flex-row justify-between items-center bg-white shadow-sm z-10">
         <TouchableOpacity onPress={() => router.back()} className="p-2 bg-gray-50 rounded-full">
            <ChevronRightIcon size={24} color="#374151" />
         </TouchableOpacity>
         <Text className="text-xl font-bold text-gray-800">سلة المشتريات</Text>
         <View className="w-10" /> 
      </View>

      <ScrollView className="flex-1 bg-gray-50 p-6">
        {items.length === 0 ? (
            <View className="items-center justify-center mt-20">
                <ShoppingBagIcon size={80} color="#e5e7eb" />
                <Text className="text-gray-400 mt-4 text-lg">السلة فارغة</Text>
                <TouchableOpacity onPress={() => router.back()} className="mt-6 bg-teal-600 px-6 py-3 rounded-xl">
                    <Text className="text-white font-bold">تصفح المنتجات</Text>
                </TouchableOpacity>
            </View>
        ) : (
            items.map((item) => (
                <View key={item.id} className="bg-white p-4 rounded-xl shadow-sm mb-4 flex-row-reverse items-center">
                    <Image 
                        source={{ uri: item.image || `https://ui-avatars.com/api/?name=${item.name}` }} 
                        className="w-16 h-16 rounded-lg ml-4 bg-gray-100" 
                    />
                    <View className="flex-1 items-end">
                        <Text className="text-right font-bold text-gray-800 text-base">{item.name}</Text>
                        <Text className="text-right text-teal-600 font-bold mt-1">{item.price} ج.م</Text>
                        <Text className="text-right text-gray-500 text-xs mt-1">الكمية: {item.quantity}</Text>
                    </View>
                    <TouchableOpacity 
                        onPress={() => removeFromCart(item.id)}
                        className="p-3 bg-red-50 rounded-full mr-4"
                    >
                        <TrashIcon size={20} color="#ef4444" />
                    </TouchableOpacity>
                </View>
            ))
        )}
      </ScrollView>

      {/* FOOTER */}
      {items.length > 0 && (
          <View className="p-6 bg-white border-t border-gray-100 shadow-lg">
              <View className="flex-row-reverse justify-between mb-4">
                  <Text className="text-gray-600 text-lg">الإجمالي</Text>
                  <Text className="text-teal-700 font-bold text-xl">{totalAmount} ج.م</Text>
              </View>

              <View className="flex-row gap-3">
                  <TouchableOpacity 
                    onPress={handleClear}
                    className="flex-1 bg-red-50 py-4 rounded-xl border border-red-100 justify-center items-center"
                  >
                      <Text className="text-red-600 font-bold">حذف الكل</Text>
                  </TouchableOpacity>

                  <TouchableOpacity 
                    onPress={handleCheckout}
                    className="flex-[2] bg-teal-600 py-4 rounded-xl shadow-lg shadow-teal-200 justify-center items-center"
                  >
                      <Text className="text-white font-bold text-lg">دفع وتأكيد</Text>
                  </TouchableOpacity>
              </View>
          </View>
      )}
    </View>
  );
}
