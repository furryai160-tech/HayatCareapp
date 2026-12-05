import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, Image, TextInput, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MagnifyingGlassIcon } from 'react-native-heroicons/outline';
import { useRouter } from 'expo-router';
import { collection, query, where, onSnapshot, orderBy, doc, getDoc } from 'firebase/firestore';
import { db, auth } from '../../../src/lib/firebase';

export default function ChatsScreen() {
  const router = useRouter();
  const [chats, setChats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [providerDetails, setProviderDetails] = useState<Record<string, any>>({});

  useEffect(() => {
    if (!auth.currentUser) return;

    // Query chats where current user is a participant
    const q = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', auth.currentUser.uid),
      orderBy('updatedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setChats(data);
      
      // Fetch provider details for each chat
      const currentUserUid = auth.currentUser?.uid;
      if (!currentUserUid) {
        setLoading(false);
        return;
      }
      
      const details: Record<string, any> = {};
      for (const chat of data) {
        const chatData = chat as any;
        const participants = chatData.participants;
        if (!participants || !Array.isArray(participants)) continue;
        
        const otherId = participants.find((uid: string) => uid !== currentUserUid);
        
        if (otherId && !details[otherId]) {
          try {
            // Try to fetch from providers collection first
            const providerDoc = await getDoc(doc(db, 'providers', otherId));
            if (providerDoc.exists()) {
              const providerData = providerDoc.data();
              details[otherId] = {
                name: providerData.name || 'مقدم خدمة',
                type: providerData.type || 'ممرض',
                image: providerData.image
              };
            } else {
              // Fallback to users collection
              const userDoc = await getDoc(doc(db, 'users', otherId));
              if (userDoc.exists()) {
                const userData = userDoc.data();
                details[otherId] = {
                  name: userData.name || 'مستخدم',
                  type: 'مستخدم',
                  image: userData.image
                };
              }
            }
          } catch (error) {
            console.error('Error fetching user details:', error);
          }
        }
      }
      
      setProviderDetails(details);
      setLoading(false);
    }, (error) => {
        console.log("Chat fetch error:", error);
        // Fallback for simple query if compound index issues
        const currentUid = auth.currentUser?.uid;
        if (!currentUid) {
          setLoading(false);
          return;
        }
        
        const qSimple = query(
             collection(db, 'chats'),
             where('participants', 'array-contains', currentUid)
        );
        onSnapshot(qSimple, (snap) => {
            const d = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setChats(d); 
            setLoading(false);
        });
    });

    return () => unsubscribe();
  }, []);

  const renderItem = ({ item }: { item: any }) => {
    const currentUserUid = auth.currentUser?.uid;
    const participants = item.participants;
    if (!participants || !Array.isArray(participants)) return null;
    
    const otherId = participants.find((uid: string) => uid !== currentUserUid);
    if (!otherId) return null;
    
    // Get provider details from state
    const details = otherId ? providerDetails[otherId] : null;
    
    // Fallback logic: 1. State Details (Fetched) -> 2. Chat Metadata (Persisted) -> 3. Generic
    const otherName = details?.name || item[`userName_${otherId}`] || item.providerName || 'مستخدم';
    const otherType = details?.type || '';
    const otherImage = details?.image || item[`userImage_${otherId}`] || item.providerImage;

    return (
        <TouchableOpacity 
          className="bg-white p-4 flex-row-reverse items-center border-b border-gray-100 active:bg-gray-50"
          onPress={() => router.push(`/chat/${otherId}`)}
        >
          <View className="relative">
            <Image 
                source={{ uri: otherImage || `https://ui-avatars.com/api/?name=${otherName}&background=0d9488&color=fff` }} 
                className="w-14 h-14 rounded-full ml-4" 
            />
          </View>
          
          <View className="flex-1 items-end mr-2">
            <View className="flex-row-reverse w-full justify-between items-center mb-1">
              <View className="flex-row-reverse items-center">
                <Text className="font-bold text-gray-900 text-base">{otherName}</Text>
                {otherType && otherType !== 'مستخدم' && (
                  <Text className="text-xs text-teal-600 bg-teal-50 px-2 py-0.5 rounded-md mr-2">{otherType}</Text>
                )}
              </View>
              <Text className="text-xs text-gray-400">
                {item.updatedAt?.toDate ? new Date(item.updatedAt.toDate()).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : ''}
              </Text>
            </View>
            <View className="flex-row-reverse w-full justify-between items-center">
              <Text className="text-gray-500 text-right text-sm flex-1 ml-4" numberOfLines={1}>
                {item.lastMessage || 'بدء المحادثة...'}
              </Text>
            </View>
          </View>
        </TouchableOpacity>
    );
  };

  return (
    <View className="flex-1 bg-white pt-12">
      <StatusBar style="dark" />
      <View className="px-6 mb-4">
        <Text className="text-right text-2xl font-bold text-gray-800 mb-4">المحادثات</Text>
        
        <View className="flex-row items-center bg-gray-100 rounded-xl px-4 py-3">
          <TextInput 
            className="flex-1 text-right text-gray-700 mr-2"
            placeholder="ابحث في المحادثات..."
          />
          <MagnifyingGlassIcon size={20} color="#9ca3af" />
        </View>
      </View>

      {loading ? (
          <ActivityIndicator size="large" color="#0d9488" className="mt-10" />
      ) : (
          <FlatList 
            data={chats}
            renderItem={renderItem}
            keyExtractor={item => item.id}
            ListEmptyComponent={
                <View className="items-center justify-center mt-20">
                    <Text className="text-gray-400">لا توجد محادثات نشطة</Text>
                </View>
            }
          />
      )}
    </View>
  );
}
