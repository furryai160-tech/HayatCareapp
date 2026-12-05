import React from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArchiveBoxIcon, PlusCircleIcon, ShoppingBagIcon, CloudArrowUpIcon } from 'react-native-heroicons/outline';
import { auth } from '../../src/lib/firebase';

export default function SupplierDashboard() {
  const router = useRouter();
  const userName = auth.currentUser?.displayName || 'المورد';

  return (
    <View className="flex-1 bg-gray-50">
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="bg-teal-600 px-6 pt-16 pb-8 rounded-b-3xl">
        <Text className="text-white text-right text-lg">مرحباً بك،</Text>
        <Text className="text-white text-right text-3xl font-bold mt-1">{userName}</Text>
        <Text className="text-teal-100 text-right mt-2">لوحة تحكم الموردين</Text>
      </View>

      <ScrollView className="flex-1 p-6">
        
        {/* Quick Actions */}
        <View className="flex-row-reverse flex-wrap justify-between">
            <TouchableOpacity 
                onPress={() => router.push('/(supplier)/products')}
                className="w-[48%] bg-white p-6 rounded-2xl shadow-sm mb-4 items-center"
            >
                <View className="w-12 h-12 bg-blue-100 rounded-full items-center justify-center mb-3">
                    <ArchiveBoxIcon size={24} color="#2563eb" />
                </View>
                <Text className="font-bold text-gray-800">منتجاتي</Text>
                <Text className="text-gray-500 text-xs mt-1">إدارة المخزون</Text>
            </TouchableOpacity>

            <TouchableOpacity 
                onPress={() => router.push('/(supplier)/products/add')}
                className="w-[48%] bg-white p-6 rounded-2xl shadow-sm mb-4 items-center border-2 border-dashed border-teal-200"
            >
                <View className="w-12 h-12 bg-teal-100 rounded-full items-center justify-center mb-3">
                    <PlusCircleIcon size={24} color="#0d9488" />
                </View>
                <Text className="font-bold text-teal-700">منتج جديد</Text>
                <Text className="text-gray-500 text-xs mt-1">إضافة للسوق</Text>
            </TouchableOpacity>

            <TouchableOpacity 
                onPress={() => router.push('/(supplier)/products/bulk-upload')}
                className="w-full bg-white p-6 rounded-2xl shadow-sm mb-4 items-center flex-row-reverse justify-center border border-purple-100"
            >
                <View className="ml-3">
                   <Text className="font-bold text-purple-700 text-right">استيراد بالذكاء الاصطناعي</Text>
                   <Text className="text-gray-500 text-xs mt-1 text-right">رفع شيت Excel وجلب صور الأدوية تلقائياً</Text>
                </View>
                <View className="w-12 h-12 bg-purple-100 rounded-full items-center justify-center">
                    <CloudArrowUpIcon size={24} color="#7e22ce" />
                </View>
            </TouchableOpacity>

            <TouchableOpacity 
                onPress={() => router.push('/(supplier)/orders')}
                className="w-[100%] bg-white p-6 rounded-2xl shadow-sm mb-4 flex-row-reverse items-center justify-between"
            >
                <View className="flex-row-reverse items-center">
                    <View className="w-12 h-12 bg-orange-100 rounded-full items-center justify-center ml-4">
                        <ShoppingBagIcon size={24} color="#c2410c" />
                    </View>
                    <View>
                        <Text className="font-bold text-gray-800 text-right">الطلبات الواردة</Text>
                        <Text className="text-gray-500 text-xs mt-1 text-right">متابعة المبيعات والشحن</Text>
                    </View>
                </View>
                <Text className="text-2xl font-bold text-gray-800">0</Text>
            </TouchableOpacity>
        </View>

      </ScrollView>
    </View>
  );
}
