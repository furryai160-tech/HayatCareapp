import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { auth } from '../../src/lib/firebase';
import { useRouter } from 'expo-router';

export default function ProfileScreen() {
    const router = useRouter();
    const handleLogout = async () => {
        await auth.signOut();
        router.replace('/(auth)/login');
    };
    return (
        <View className="flex-1 justify-center items-center">
            <Text className="text-lg font-bold mb-4">الملف الشخصي</Text>
            <TouchableOpacity onPress={handleLogout} className="bg-red-500 px-6 py-2 rounded-lg">
                <Text className="text-white">تسجيل خروج</Text>
            </TouchableOpacity>
        </View>
    );
}
