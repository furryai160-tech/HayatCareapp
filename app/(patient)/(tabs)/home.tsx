import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, TextInput, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { MagnifyingGlassIcon, MapPinIcon } from 'react-native-heroicons/outline';
import { collection, query, where, onSnapshot, limit, doc, getDoc } from 'firebase/firestore';
import { db, auth } from '../../../src/lib/firebase';

const CATEGORIES = [
  { id: 'medical', name: 'رعاية طبية', icon: '🩺', color: 'bg-blue-100', route: null },
  { id: 'nursing', name: 'تمريض منزلي', icon: '💉', color: 'bg-teal-100', route: null },
  { id: 'supplies', name: 'مستلزمات طبية', icon: '💊', color: 'bg-orange-100', route: '/(patient)/supplies' },
  { id: 'other', name: 'خدمات أخرى', icon: '➕', color: 'bg-purple-100', route: null },
];

export default function PatientHomeScreen() {
  const router = useRouter();
  const [providers, setProviders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState<any>(null);

  // Fetch User Data
  useEffect(() => {
    const fetchUser = async () => {
      if (auth.currentUser) {
        const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
        if (userDoc.exists()) {
          setUserData(userDoc.data());
        }
      }
    };
    fetchUser();
  }, []);

  const [searchQuery, setSearchQuery] = useState('');

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Filter Logic inside existing useEffect or a new approach.
  // Ideally, we keep the useEffect fetching data, and filter in render or in a separate useEffect if dataset is large.
  // Given the structure, we can just filter `providers` in the render or derived state, but since we set `providers` state, we should probably do it effectively.
  // Actually, the previous `onSnapshot` updates `providers` state. Let's filter there or derive.
  // Let's refine the onSnapshot to handle category filtering too.

  // Fetch Providers (Filtered by Location, Search, and Category)
  useEffect(() => {
    let q = query(
      collection(db, 'providers'), 
      where('status', '==', 'Verified')
      // Removed limit to ensure we find local providers
    );

    // Apply location filter if user has location set (optional strict mode)
    // if (userData?.city) ...

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const allProviders = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      
      let filtered = allProviders;

      // 1. Filter by City (Strict "Same Center" rule)
      if (userData?.city) {
           const userCity = (userData.city || '').toLowerCase().trim();
           filtered = filtered.filter((p: any) => (p.city || '').toLowerCase().trim() === userCity);
      }

      // 2. Filter by Category
      // 2. Filter by Category
      if (selectedCategory) {
          if (selectedCategory === 'medical') {
             filtered = filtered.filter((p: any) => p.role === 'doctor' || p.specialty === 'Doctor');
          } else if (selectedCategory === 'nursing') {
             filtered = filtered.filter((p: any) => p.role === 'nurse' || p.specialty === 'Nurse' || p.specialty === 'تمريض منزلي');
          } else if (selectedCategory === 'other') {
             filtered = filtered.filter((p: any) => !['doctor', 'nurse'].includes(p.role || '') && p.specialty !== 'تمريض منزلي');
          } else {
             filtered = filtered.filter((p: any) => p.specialty === selectedCategory || p.type === selectedCategory);
          }
      }

      // 3. Filter by Search Query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        filtered = filtered.filter((p: any) => {
           // Search in name
           if (p.name?.toLowerCase().includes(query)) return true;
           // Search in keywords (services)
           if (p.searchKeywords && Array.isArray(p.searchKeywords)) {
               p.matchedService = p.searchKeywords.find((k: string) => k.toLowerCase().includes(query));
               return !!p.matchedService;
           }
           return false;
        });
      }

      setProviders(filtered);
      setLoading(false);
    });
    
    return () => unsubscribe();
  }, [userData, searchQuery, selectedCategory]); 


  return (
    <View className="flex-1 bg-gray-50">
      <StatusBar style="dark" />
      
      {/* HEADER */}
      <View className="bg-white px-6 pt-14 pb-4 rounded-b-3xl shadow-sm z-10">
        <View className="flex-row justify-between items-center mb-4">
          <View className="bg-gray-100 p-2 rounded-full">
            <Image 
              source={{ uri: `https://ui-avatars.com/api/?name=${userData?.name || 'User'}&background=0d9488&color=fff` }} 
              className="w-10 h-10 rounded-full"
            />
          </View>
          <View className="items-end">
            <Text className="text-gray-500 text-xs">مرحباً بك 👋</Text>
            <Text className="text-gray-800 font-bold text-lg">{userData?.name || 'زائر'}</Text>
          </View>
        </View>

        <TouchableOpacity className="flex-row items-center bg-teal-50 px-4 py-2 rounded-xl self-end">
          <Text className="text-teal-700 font-medium mr-2 text-xs">
            {userData?.city ? `${userData.city} - ${userData.governorate}` : 'جاري تحديد الموقع...'}
          </Text>
          <MapPinIcon size={16} color="#0f766e" />
        </TouchableOpacity>

        <View className="mt-4 flex-row items-center bg-gray-100 rounded-xl px-4 py-3">
          <TextInput 
            className="flex-1 text-right text-gray-700 mr-2"
            placeholder="ابحث عن خدمة أو مختص..."
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          <MagnifyingGlassIcon size={20} color="#9ca3af" />
        </View>
      </View>

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {/* BANNER */}


        {/* SERVICES GRID */}
        <View className="px-6 mt-8">
          <View className="flex-row justify-between items-center mb-4">
             <Text className="text-right text-xl font-bold text-gray-800">الخدمات المتاحة</Text>
          </View>
          <View className="flex-direction-row flex-wrap flex-row-reverse justify-between">
            {CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat.id} 
                className={`w-[23%] mb-6 items-center`}
                onPress={() => {
                  if (cat.route) {
                    router.push(cat.route as any);
                  } else {
                    setSelectedCategory(selectedCategory === cat.id ? null : cat.id);
                  }
                }}
              >
                <View className={`${cat.color} w-16 h-16 rounded-2xl items-center justify-center mb-2 shadow-sm ${selectedCategory === cat.id ? 'border-2 border-teal-600' : ''}`}>
                  <Text className="text-2xl">{cat.icon}</Text>
                </View>
                <Text className={`text-center text-xs font-medium ${selectedCategory === cat.id ? 'text-teal-700 font-bold' : 'text-gray-700'}`}>
                    {cat.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* RECENT PROVIDERS / NEARBY */}
        <View className="px-6 mt-4 mb-20">
          <View className="flex-row justify-between items-center mb-4">
             <TouchableOpacity>
                <Text className="text-teal-600 text-sm">عرض الكل</Text>
             </TouchableOpacity>
             <Text className="text-right text-xl font-bold text-gray-800">
                {userData?.city ? `المتاحين في ${userData.city}` : 'الأعلى تقييماً'}
             </Text>
          </View>

          {loading ? (
             <ActivityIndicator size="large" color="#0d9488" />
          ) : providers.length === 0 ? (
             <Text className="text-center text-gray-500 mt-4">لا يوجد مقدمي خدمة متاحين في منطقتك حالياً</Text>
          ) : (
            providers.map((provider) => (
              <TouchableOpacity 
                key={provider.id} 
                className="bg-white p-4 rounded-2xl shadow-sm flex-row-reverse items-center mb-4 border border-gray-100"
                onPress={() => router.push(`/provider/${provider.id}`)}
              >
                 <Image 
                   source={{ uri: provider.image || `https://ui-avatars.com/api/?name=${provider.name}&background=0d9488&color=fff` }}  
                   className="w-16 h-16 rounded-xl ml-4"
                 />
                 <View className="flex-1 items-end mr-4">
                    <Text className="font-bold text-gray-800 text-base">{provider.name}</Text>
                    <Text className="text-teal-600 text-xs mt-1 bg-teal-50 px-2 py-1 rounded-md">{provider.specialty}</Text>
                    {provider.rating ? (
                       <View className="flex-row mt-2 items-center">
                          <Text className="text-yellow-500 text-xs font-bold">⭐ {provider.rating}</Text>
                          <Text className="text-xs text-gray-400 mr-1"> ({provider.reviewsCount || 0})</Text>
                       </View>
                    ) : (
                       <Text className="text-xs text-gray-400 mt-2">(عضو جديد)</Text>
                    )}
                     {provider.city && (
                       <Text className="text-gray-400 text-[10px] mt-1">{provider.city}</Text>
                     )}
                     {provider.matchedService && (
                       <View className="bg-teal-50 px-2 py-1 rounded-md mt-1 self-end">
                           <Text className="text-teal-700 text-[10px] font-bold">يقدم: {provider.matchedService}</Text>
                       </View>
                     )}
                 </View>
                 <View className="items-center">
                    <Text className="text-gray-400 text-xs mb-1">يبدأ من</Text>
                    <Text className="font-bold text-teal-700 text-lg">{provider.price || '200'}</Text>
                    <Text className="text-gray-400 text-[10px]">جنية/ساعة</Text>
                    
                    <TouchableOpacity 
                        className="bg-teal-600 px-3 py-1 rounded-full mt-2"
                        onPress={() => router.push(`/provider/${provider.id}`)}
                    >
                        <Text className="text-white text-[10px] font-bold">طلب الخدمة</Text>
                    </TouchableOpacity>
                 </View>
              </TouchableOpacity>
            ))
          )}
        </View>

      </ScrollView>
    </View>
  );
}
