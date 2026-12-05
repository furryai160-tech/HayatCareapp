import React, { useState, useEffect } from "react";
import { View, Text, FlatList, TouchableOpacity, Image, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db, auth } from "../../../src/lib/firebase";
import { StatusBar } from "expo-status-bar";

export default function ProviderChatList() {
  const router = useRouter();
  const [chats, setChats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth.currentUser) return;

    // Listen to chats where the current user (provider) is a participant
    // Note: You need to ensure your chat creation logic adds the provider's UID to a 'participants' array field in the 'chats' doc.
    // For this demo, we can just list ALL providers chats if the ID structure is user_provider
    // But better to use a query. We will use a simple collection group query or assuming chat ID contains provider ID for simplicity if we can't do complex queries yet.
    
    // STRATEGY: We will fetch all chats, and client-side filter for now to avoid index issues, 
    // OR better, we assume a 'participants' array was added. 
    // Let's assume we update Chat logic to include 'participants' [uid1, uid2]
    
    const q = query(
      collection(db, "chats"), 
      where("participants", "array-contains", auth.currentUser.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const chatList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setChats(chatList);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-white">
        <ActivityIndicator size="large" color="#0d9488" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="dark" />
      <View className="p-6 pt-12 border-b border-gray-100">
         <Text className="text-2xl font-bold text-gray-800 text-right">المحادثات</Text>
      </View>

      {chats.length === 0 ? (
        <View className="flex-1 justify-center items-center">
          <Text className="text-gray-400">لا توجد محادثات نشطة</Text>
        </View>
      ) : (
        <FlatList
          data={chats}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => {
            // Logic to determine the OTHER user ID dynamically
            const targetId = item.participants?.find((uid: string) => uid !== auth.currentUser?.uid) || item.otherUserId;
            
            return (
            <TouchableOpacity 
              className="flex-row-reverse p-4 border-b border-gray-50 items-center"
              onPress={() => router.push({ pathname: `/chat/${targetId}`, params: { role: 'provider' } })} 
            >
              <Image 
                source={{ uri: `https://ui-avatars.com/api/?name=${item.otherUserName || 'User'}&background=random` }} 
                className="w-14 h-14 rounded-full ml-4"
              />
              <View className="flex-1 items-end">
                <Text className="font-bold text-gray-800 text-lg">{item.otherUserName || 'مريض'}</Text>
                <Text className="text-gray-500 text-sm" numberOfLines={1}>{item.lastMessage || '...'}</Text>
              </View>
              <Text className="text-xs text-gray-400">{item.updatedAt ? new Date(item.updatedAt.toDate()).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : ''}</Text>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}
