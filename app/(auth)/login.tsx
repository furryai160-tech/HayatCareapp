import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, Image, ScrollView, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '../../src/components/ui/Button';
import { StatusBar } from 'expo-status-bar';
import { auth, db } from '../../src/lib/firebase';
import { signInWithEmailAndPassword, onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // Check if user is already logged in
  useEffect(() => {
    const currentUser = auth.currentUser;
    if (currentUser) {
      checkUserRole(currentUser.uid);
    }

    const unsubscribe = auth.onAuthStateChanged((user: User | null) => {
      if (user) {
        checkUserRole(user.uid);
      }
    });

    return () => unsubscribe();
  }, []);

  const checkUserRole = async (uid: string) => {
    try {
        // Check Patient
        const patientDoc = await getDoc(doc(db, 'users', uid));
        if (patientDoc.exists()) {
            router.replace('/(patient)/home');
            return;
        }

        // Check Provider
        const providerDoc = await getDoc(doc(db, 'providers', uid));
        if (providerDoc.exists()) {
            const providerData = providerDoc.data();
            if (providerData?.role === 'supplier') {
                router.replace('/(supplier)/home');
            } else {
                router.replace('/(provider)/home');
            }
            return;
        }

        // Check Supplier
        const supplierDoc = await getDoc(doc(db, 'suppliers', uid));
        if (supplierDoc.exists()) {
             router.replace('/(supplier)/home');
             return;
        }

    } catch (e) {
        console.error("Role check failed:", e);
    }
  };

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('خطأ', 'يرجى إدخال البريد الإلكتروني أو رقم الهاتف وكلمة المرور');
      return;
    }
    
    setLoading(true);
    try {
      let loginEmail = email.trim();

      // Check if input is a phone number (simple check: contains digits and maybe +)
      const isPhoneNumber = /^[0-9+]+$/.test(loginEmail);

      if (isPhoneNumber) {
          // It's a phone number, search for email in tables
          let foundEmail: string | null = null;

          // 1. Search Users
          const usersQuery = query(collection(db, 'users'), where('phone', '==', loginEmail));
          const usersSnapshot = await getDocs(usersQuery);
          if (!usersSnapshot.empty) {
            foundEmail = usersSnapshot.docs[0].data().email;
          }

          // 2. Search Providers
          if (!foundEmail) {
             const providersQuery = query(collection(db, 'providers'), where('phone', '==', loginEmail));
             const providersSnapshot = await getDocs(providersQuery);
             if (!providersSnapshot.empty) {
               foundEmail = providersSnapshot.docs[0].data().email;
             }
          }

          // 3. Search Suppliers
          if (!foundEmail) {
             const suppliersQuery = query(collection(db, 'suppliers'), where('phone', '==', loginEmail));
             const suppliersSnapshot = await getDocs(suppliersQuery);
             if (!suppliersSnapshot.empty) {
               foundEmail = suppliersSnapshot.docs[0].data().email;
             }
          }

          if (foundEmail) {
              loginEmail = foundEmail;
          } else {
              Alert.alert('خطأ', 'رقم الهاتف غير مسجل');
              setLoading(false);
              return;
          }
      }

      await signInWithEmailAndPassword(auth, loginEmail, password);
      // onAuthStateChanged will handle redirect
    } catch (error: unknown) {
      console.error(error);
      const errorMessage = error instanceof Error ? error.message : 'فشل تسجيل الدخول';
      Alert.alert('خطأ', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="dark" />
      <ScrollView contentContainerClassName="flex-grow justify-center px-6 py-10">
        
        {/* LOGO AREA */}
        <View className="items-center mb-10">
          <Image 
            source={require('../../assets/icon.png')} 
            className="rounded-full mb-6"
            style={{ width: 300, height: 300 }}
            resizeMode="cover"
          />
          <Text className="text-3xl font-bold text-gray-800">حياة كير</Text>
          <Text className="text-gray-500 mt-2 text-center text-base">رعاية صحية موثوقة في منزلك</Text>
        </View>

        {/* FORM AREA */}
        <View className="space-y-4 w-full">
          <View>
            <Text className="text-right text-gray-700 font-bold mb-2 text-base">رقم الهاتف / البريد</Text>
            <TextInput
              className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-right text-lg focus:border-teal-500"
              placeholder="أدخل رقم الهاتف أو البريد"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholderTextColor="#9ca3af"
            />
          </View>

          <View>
            <Text className="text-right text-gray-700 font-bold mb-2 text-base">كلمة المرور</Text>
            <TextInput
              className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-right text-lg focus:border-teal-500"
              placeholder="********"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholderTextColor="#9ca3af"
            />
          </View>

          <TouchableOpacity className="items-end py-1">
             <Text className="text-teal-600 font-medium">نسيت كلمة المرور؟</Text>
          </TouchableOpacity>

          <Button 
            title="تسجيل الدخول" 
            onPress={handleLogin} 
            loading={loading}
            className="mt-4"
          />

          <View className="flex-row justify-center items-center mt-6 gap-1">
            <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
              <Text className="text-teal-700 font-bold text-base">أنشئ حساباً جديداً</Text>
            </TouchableOpacity>
            <Text className="text-gray-500 text-base">ليس لديك حساب؟</Text>
          </View>
        </View>

      </ScrollView>
    </View>
  );
}
