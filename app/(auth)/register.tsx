import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '../../src/components/ui/Button';
import { StatusBar } from 'expo-status-bar';

export default function RegisterTypeScreen() {
  const router = useRouter();

  return (
    <View className="flex-1 bg-white px-6 justify-center">
      <StatusBar style="dark" />
      <View className="items-center mb-10">
        <Text className="text-2xl font-bold text-gray-800 mb-2">كيف تريد الانضمام إلينا؟</Text>
        <Text className="text-gray-500 text-center">اختر نوع الحساب الذي ترغب في إنشائه</Text>
      </View>

      <View className="space-y-4">
        <TouchableOpacity 
          className="bg-white border-2 border-teal-500 rounded-2xl p-6 flex-row-reverse items-center justify-between shadow-sm active:bg-teal-50"
          onPress={() => router.push('/(auth)/register-patient')}
        >
          <View className="items-end flex-1 ml-4">
            <Text className="text-xl font-bold text-teal-700 mb-1">مريض / مستفيد</Text>
            <Text className="text-gray-500 text-right">أبحث عن رعاية طبية لنفسي أو لشخص عزيز</Text>
          </View>
          <View className="w-12 h-12 bg-teal-100 rounded-full items-center justify-center">
             <Text className="text-teal-600 text-2xl">👤</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity 
          className="bg-white border-2 border-gray-200 rounded-2xl p-6 flex-row-reverse items-center justify-between shadow-sm active:bg-gray-50"
          onPress={() => router.push({ pathname: '/(auth)/register-provider', params: { type: 'student' } })}
        >
          <View className="items-end flex-1 ml-4">
            <Text className="text-xl font-bold text-gray-800 mb-1">مقدم خدمة / ممرض</Text>
            <Text className="text-gray-500 text-right">أنا ممارس صحي مرخص وأريد تقديم خدماتي</Text>
          </View>
          <View className="w-12 h-12 bg-gray-100 rounded-full items-center justify-center">
             <Text className="text-gray-600 text-2xl">🩺</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity 
          className="bg-white border-2 border-blue-200 rounded-2xl p-6 flex-row-reverse items-center justify-between shadow-sm active:bg-blue-50"
          onPress={() => router.push({ pathname: '/(auth)/register-provider', params: { type: 'student' } })}
        >
          <View className="items-end flex-1 ml-4">
            <Text className="text-xl font-bold text-blue-700 mb-1">طالب تمريض / رعاية</Text>
            <Text className="text-gray-500 text-right">أنا طالب في كلية طبية وأريد تقديم خدمات رعاية</Text>
          </View>
          <View className="w-12 h-12 bg-blue-100 rounded-full items-center justify-center">
             <Text className="text-blue-600 text-2xl">🎓</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity 
          className="bg-white border-2 border-orange-200 rounded-2xl p-6 flex-row-reverse items-center justify-between shadow-sm active:bg-orange-50"
          onPress={() => router.push('/(auth)/register-supplier')}
        >
          <View className="items-end flex-1 ml-4">
            <Text className="text-xl font-bold text-orange-700 mb-1">شركة / مورد أجهزة</Text>
            <Text className="text-gray-500 text-right">شركة مستلزمات طبية وأريد بيع منتجاتي</Text>
          </View>
          <View className="w-12 h-12 bg-orange-100 rounded-full items-center justify-center">
             <Text className="text-orange-600 text-2xl">🏢</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity 
          className="bg-white border-2 border-green-200 rounded-2xl p-6 flex-row-reverse items-center justify-between shadow-sm active:bg-green-50"
          onPress={() => router.push('/(auth)/register-pharmacy')}
        >
          <View className="items-end flex-1 ml-4">
            <Text className="text-xl font-bold text-green-700 mb-1">صيدلية</Text>
            <Text className="text-gray-500 text-right">صيدلية مرخصة وأريد بيع الأدوية والمستلزمات</Text>
          </View>
          <View className="w-12 h-12 bg-green-100 rounded-full items-center justify-center">
             <Text className="text-green-600 text-2xl">💊</Text>
          </View>
        </TouchableOpacity>
      </View>

      <TouchableOpacity 
        className="mt-10 items-center"
        onPress={() => router.back()}
      >
        <Text className="text-gray-500 font-medium">العودة لتسجيل الدخول</Text>
      </TouchableOpacity>
    </View>
  );
}
