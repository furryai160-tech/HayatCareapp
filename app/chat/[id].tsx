import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView, Platform, Image, Modal, Alert, ImageBackground, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { PaperAirplaneIcon, CalendarDaysIcon, XMarkIcon, PhoneIcon, EllipsisVerticalIcon, PlayIcon, PauseIcon, StopIcon, ArrowLeftIcon, PhotoIcon } from 'react-native-heroicons/solid';
import { collection, addDoc, query, orderBy, onSnapshot, serverTimestamp, doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { Audio } from 'expo-av';
import * as ImagePicker from 'expo-image-picker';
import { db, auth, storage } from '../../src/lib/firebase';
import * as NavigationBar from 'expo-navigation-bar';

export default function ChatScreen() {
  const { id, role } = useLocalSearchParams(); // id = other user ID
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState('');
  const [otherUser, setOtherUser] = useState<any>(null);
  const [showAppointmentModal, setShowAppointmentModal] = useState(false);
  const [showMenuModal, setShowMenuModal] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  
  // Audio Recording State
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  // Appointment Form
  const [apptTime, setApptTime] = useState('');
  const [apptPrice, setApptPrice] = useState('');
  const [apptService, setApptService] = useState('');

  const isProvider = role === 'provider';
  const currentUserId = auth.currentUser?.uid;

  const [isBlocked, setIsBlocked] = useState(false);
  const [blockedBy, setBlockedBy] = useState<string | null>(null);
  const [otherUserTyping, setOtherUserTyping] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!currentUserId || !id) return;
    
    // 1. Fetch Other User
    const fetchOtherUser = async () => {
      const collectionName = isProvider ? 'users' : 'providers';
      const docSnap = await getDoc(doc(db, collectionName, id as string));
      let userName = 'Unknown';
      let userImage: string | null = null;
      
      if (docSnap.exists()) {
        const data = docSnap.data();
        setOtherUser(data);
        userName = data.name || 'Unknown';
        userImage = data.image || null;
      }

      // Sync Chat Metadata
      const ids = [currentUserId, id].sort(); 
      const chatRoomId = ids.join('_');

      await setDoc(doc(db, 'chats', chatRoomId), {
        participants: ids,
        updatedAt: serverTimestamp(),
        // We persist both names for easier listing later
        [`userName_${id}`]: userName,
        [`userImage_${id}`]: userImage || null
      }, { merge: true });
    };
    
    fetchOtherUser();

    // 2. Listen for Messages
    const ids = [currentUserId, id].sort(); 
    const chatRoomId = ids.join('_');

    const q = query(
      collection(db, 'chats', chatRoomId, 'messages'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setMessages(
        snapshot.docs.map(doc => ({
          ...doc.data(),
          _id: doc.id,
        }))
      );
    });

    // 3. Listen for Chat Room Updates (Blocked & Typing)
    const unsubscribeChat = onSnapshot(doc(db, 'chats', chatRoomId), (doc) => {
        if (doc.exists()) {
            const data = doc.data();
            setIsBlocked(data.blocked === true);
            setBlockedBy(data.blockedBy || null);
            
            // Check typing status of the OTHER user
            if (data.typing && data.typing[id as string]) {
                setOtherUserTyping(true);
            } else {
                setOtherUserTyping(false);
            }
        }
    });

    // 4. Mark Unread Messages as Read (Blue Ticks)
    const markMessagesAsRead = () => {
        // Query unread messages where sender is NOT current user
        // Note: Firestore indices required for complex queries. 
        // Simple approach: Filter in client or simplistic query
        // For efficiency, we'll iterate loaded messages or use a separate effect
    };

    // Correct way: Real-time listener handles incoming messages. 
    // We can trigger an update for unread messages here.
    const markReadBatch = async (docsToUpdate: any[]) => {
        if (docsToUpdate.length === 0) return;
        // Batch update
        // batch logic...
        // For simplicity in this demo, we'll update one by one or finding a smarter way.
        // Actually, let's do it inside the 'setMessages' part or a separate effect to avoid infinite loops.
    };

    // 4. Immersive Mode & Cleanup
    const configureImmersiveMode = async () => {
        if (Platform.OS === 'android') {
            await NavigationBar.setVisibilityAsync("hidden");
            await NavigationBar.setBehaviorAsync('overlay-swipe');
        }
    };
    configureImmersiveMode();

    return () => {
        unsubscribe();
        unsubscribeChat();
        if (sound) {
            sound.unloadAsync();
        }
    }
  }, [id, isProvider, currentUserId]);

  // Separate Effect for Marking Read
  useEffect(() => {
    if (!messages.length || !id) return;

    const unreadMessages = messages.filter(m => !m.read && m.senderId === id);
    if (unreadMessages.length > 0) {
        const idsToUpdate = unreadMessages.map(m => m._id);
        const chatRoomId = [currentUserId, id].sort().join('_');
        
        // Batch update is better, but for now simple loop
        idsToUpdate.forEach(async (msgId) => {
            const msgRef = doc(db, 'chats', chatRoomId, 'messages', msgId);
            await updateDoc(msgRef, { read: true });
        });
    }
  }, [messages, id, currentUserId]);

  // --- AUDIO LOGIC ---
  const startRecording = async () => {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (permission.status === 'granted') {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
        });

        const { recording } = await Audio.Recording.createAsync(
            Audio.RecordingOptionsPresets.HIGH_QUALITY
        );
        setRecording(recording);
        setIsRecording(true);
      } else {
        Alert.alert("Permission to access microphone is required!");
      }
    } catch (err) {
      console.error('Failed to start recording', err);
    }
  };

  const stopRecording = async () => {
    if (!recording) return;

    setRecording(null);
    setIsRecording(false);
    await recording.stopAndUnloadAsync();
    const uri = recording.getURI();
    
    if (uri) {
        uploadFile(uri, 'audio');
    }
  };

  const uploadAudio = async (uri: string) => {
    setIsUploading(true);
    try {
        const response = await fetch(uri);
        const blob = await response.blob();
        
        const filename = `audio/${currentUserId}/${Date.now()}.m4a`;
        const storageRef = ref(storage, filename);
        
        await uploadBytes(storageRef, blob);
        const downloadURL = await getDownloadURL(storageRef);
        
        sendMessage('audio', downloadURL);
    } catch (e) {
        console.error(e);
        Alert.alert('Upload failed', 'Could not upload audio message.');
    } finally {
        setIsUploading(false);
    }
  };

  const pickImage = async () => {
    try {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('Permission needed', 'Please allow access to your photos');
            return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.7,
        });

        if (!result.canceled && result.assets[0].uri) {
            uploadFile(result.assets[0].uri, 'image');
        }
    } catch (error) {
        console.error(error);
    }
  };

  const uploadFile = async (uri: string, type: 'audio' | 'image') => {
    setIsUploading(true);
    try {
        const response = await fetch(uri);
        const blob = await response.blob();
        
        const ext = type === 'image' ? 'jpg' : 'm4a';
        const folder = type === 'image' ? 'chat_images' : 'audio';
        const filename = `${folder}/${currentUserId}/${Date.now()}.${ext}`;
        const storageRef = ref(storage, filename);
        
        await uploadBytes(storageRef, blob);
        const downloadURL = await getDownloadURL(storageRef);
        
        sendMessage(type, downloadURL);
    } catch (e) {
        console.error(e);
        Alert.alert('Upload failed', 'Could not upload file.');
    } finally {
        setIsUploading(false);
    }
  };

  const playSound = async (uri: string, messageId: string) => {
    try {
        if (sound && isPlaying && playingAudioId === messageId) {
            await sound.pauseAsync();
            setIsPlaying(false);
            return;
        }

        if (sound) {
            await sound.unloadAsync();
        }

        const { sound: newSound } = await Audio.Sound.createAsync({ uri });
        setSound(newSound);
        setPlayingAudioId(messageId);
        setIsPlaying(true);
        await newSound.playAsync();

        newSound.setOnPlaybackStatusUpdate((status) => {
            if (status.isLoaded && status.didJustFinish) {
                setIsPlaying(false);
                setPlayingAudioId(null);
            }
        });

    } catch (error) {
        console.error('Cant play sound', error);
    }
  };

  const handleBlockUser = async () => {
    try {
        const ids = [currentUserId, id].sort();
        const chatRoomId = ids.join('_');
        
        if (isBlocked) {
            // Only the blocker can unblock
            if (blockedBy === currentUserId) {
                await updateDoc(doc(db, 'chats', chatRoomId), {
                    blocked: false,
                    blockedBy: null,
                    updatedAt: serverTimestamp()
                });
                Alert.alert('تم إلغاء الحظر', 'يمكنك الآن إرسال الرسائل.');
            } else {
                 Alert.alert('تنبيه', 'لا يمكنك إلغاء الحظر، قام الطرف الآخر بحظرك.');
                 setShowMenuModal(false);
                 return;
            }
        } else {
            // Block
            await updateDoc(doc(db, 'chats', chatRoomId), {
                blocked: true,
                blockedBy: currentUserId,
                updatedAt: serverTimestamp()
            });
            Alert.alert('تم الحظر', 'تم حظر المستخدم ولن تستقبل رسائل جديدة منه.');
        }

        setShowMenuModal(false);
    } catch (error) {
        console.error(error);
        Alert.alert('خطأ', 'حدث خطأ أثناء تحديث الحظر');
    }
  };

  const handleDeleteChat = async () => {
    Alert.alert(
        'حذف المحادثة',
        'هل أنت متأكد من حذف هذه المحادثة؟ لا يمكن التراجع عن هذا الإجراء.',
        [
            { text: 'إلغاء', style: 'cancel' },
            { 
                text: 'حذف', 
                style: 'destructive',
                onPress: async () => {
                    try {
                        const ids = [currentUserId, id].sort();
                        const chatRoomId = ids.join('_');
                        
                        // Note: This only deletes the chat document, not subcollection messages (Firestore limitation)
                        // But app logic will hide it if doc missing from queries or we can set a deleted flag
                        // For now we delete the doc. A better query approach is needed for "hiding" but deleting doc works for basic cleanup.
                        await deleteDoc(doc(db, 'chats', chatRoomId));
                        
                        setShowMenuModal(false);
                        router.back();
                    } catch (error) {
                        console.error(error);
                        Alert.alert('خطأ', 'فشل حذف المحادثة');
                    }
                }
            }
        ]
    );
  };

  const sendMessage = async (type = 'text', content = '') => {
    if (isBlocked) {
        Alert.alert('تنبيه', 'لا يمكنك إرسال رسائل في هذه المحادثة لأنها محظورة');
        return;
    }
    const textMsg = content || inputText.trim();
    if (!textMsg && type === 'text') return;

    // OPTIMISTIC UPDATE: Clear input immediately
    setInputText('');
    setShowAppointmentModal(false);

    const ids = [currentUserId, id].sort();
    const chatRoomId = ids.join('_');

    try {
      await addDoc(collection(db, 'chats', chatRoomId, 'messages'), {
        _id: Math.random().toString(36).substring(7),
        text: type === 'text' ? textMsg : '',
        audio: type === 'audio' ? content : null,
        image: type === 'image' ? content : null,
        createdAt: serverTimestamp(),
        senderId: currentUserId,
        user: { _id: currentUserId },
        type: type, 
        appointmentDetails: type === 'appointment_proposal' ? {
             time: apptTime,
             price: apptPrice,
             service: apptService || 'زيارة منزلية',
             status: 'pending' 
        } : null
      });

      await setDoc(doc(db, 'chats', chatRoomId), {
        lastMessage: type === 'appointment_proposal' ? '📅 عرض موعد جديد' : type === 'audio' ? '🎤 رسالة صوتية' : textMsg,
        updatedAt: serverTimestamp(),
      }, { merge: true });

    } catch (error) {
      console.error(error);
      Alert.alert('خطأ', 'فشل إرسال الرسالة');
    }
  };

  const handleCreateAppointment = () => {
      if (!apptTime || !apptPrice) {
          Alert.alert('خطأ', 'يرجى إدخال الوقت والسعر');
          return;
      }
      sendMessage('appointment_proposal', 'عرض موعد');
  };

  const handleAcceptAppointment = async (messageId: string, details: any) => {
      const ids = [currentUserId, id].sort(); 
      const chatRoomId = ids.join('_');

      // Navigate to Checkout with params
      router.push({
          pathname: '/(patient)/checkout',
          params: {
              serviceName: details.service || 'تحديد موعد خاص',
              price: details.price,
              providerId: id,
              providerName: otherUser?.name,
              providerImage: otherUser?.image,
              appointmentTime: details.time,
              bgCheck: 'true', // Flag to indicate from chat
              messageId: messageId,
              chatRoomId: chatRoomId
          }
      });
      
      // We don't mark as booked yet. We wait for payment/order in checkout.
  };

  const handleTyping = (text: string) => {
    setInputText(text);

    if (!currentUserId || !id) return;
    
    // Set my typing status to true
    const chatRoomId = [currentUserId, id].sort().join('_');
    const userTypingKey = `typing.${currentUserId}`;

    // Debounce updating firestore to avoid spamming writes
    updateDoc(doc(db, 'chats', chatRoomId), {
        [userTypingKey]: true
    }).catch(e => console.log('silent typing error', e));

    if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
        updateDoc(doc(db, 'chats', chatRoomId), {
            [userTypingKey]: false
        }).catch(e => console.log('silent typing off error', e));
    }, 2000);
  };

  const renderMessage = ({ item }: { item: any }) => {
    const isMyMessage = item.senderId === currentUserId;

    if (item.type === 'appointment_proposal') {
        const isPending = item.appointmentDetails?.status === 'pending';
        return (
            <View className={`p-4 rounded-xl mb-3 max-w-[85%] shadow-sm ${isMyMessage ? 'bg-teal-100 self-end mr-2' : 'bg-white self-start ml-2 border border-blue-50'}`}>
                <Text className="font-bold text-teal-800 mb-2 text-right">📅 عرض موعد جديد</Text>
                
                <View className="flex-row-reverse mb-1 gap-2">
                    <Text className="text-gray-500">الخدمة:</Text>
                    <Text className="font-bold text-gray-800 flex-1 text-right">{item.appointmentDetails?.service || 'زيارة منزلية'}</Text>
                </View>
                <View className="flex-row-reverse mb-1 gap-2">
                    <Text className="text-gray-500">الوقت:</Text>
                    <Text className="font-bold text-gray-800">{item.appointmentDetails?.time}</Text>
                </View>
                <View className="flex-row-reverse mb-3 gap-2">
                    <Text className="text-gray-500">السعر:</Text>
                    <Text className="font-bold text-gray-800">{item.appointmentDetails?.price} ج.م</Text>
                </View>

                {!isMyMessage && isPending && (
                    <TouchableOpacity 
                        className="bg-teal-600 py-3 rounded-lg items-center shadow-md shadow-teal-200"
                        onPress={() => handleAcceptAppointment(item._id, item.appointmentDetails)}
                    >
                        <Text className="text-white font-bold">قبول وحجز</Text>
                    </TouchableOpacity>
                )}
                
                {!isPending && (
                     <View className="bg-green-100 py-2 rounded-lg items-center border border-green-200">
                        <Text className="text-green-700 font-bold">✅ تم الحجز</Text>
                    </View>
                )}
                 
                 <Text className="text-[10px] text-gray-400 text-left mt-2">
                    {item.createdAt?.toDate ? new Date(item.createdAt.toDate()).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '...'}
                 </Text>
            </View>
        );
    }

    if (item.type === 'image') {
        return (
             <View className={`rounded-2xl mb-2 max-w-[70%] shadow-sm overflow-hidden ${isMyMessage ? 'self-end mr-2' : 'self-start ml-2'}`}>
                  <Image 
                    source={{ uri: item.image }} 
                    style={{ width: 200, height: 200 }}
                    resizeMode="cover"
                  />
                  <View className="absolute bottom-1 right-2 bg-black/30 px-1 rounded">
                    <Text className="text-[10px] text-white">
                        {item.createdAt?.toDate ? new Date(item.createdAt.toDate()).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : ''}
                    </Text>
                  </View>
             </View>
        );
    }

    if (item.type === 'audio') {
        return (
             <View className={`p-3 rounded-2xl mb-2 min-w-[50%] shadow-sm flex-row items-center gap-3 ${isMyMessage ? 'bg-teal-600 self-end mr-2 flex-row-reverse' : 'bg-white self-start ml-2'}`}>
                  <TouchableOpacity onPress={() => playSound(item.audio, item._id)}>
                      {(isPlaying && playingAudioId === item._id) ? 
                        <PauseIcon color={isMyMessage ? "white" : "#0d9488"} size={26} /> :
                        <PlayIcon color={isMyMessage ? "white" : "#0d9488"} size={26} />
                      }
                  </TouchableOpacity>
                  
                  <View className="flex-1 h-1 bg-gray-300 rounded-full opacity-50 mx-2" /> 
                  
                  <Text className={`text-[10px] ${isMyMessage ? 'text-teal-100' : 'text-gray-400'}`}>
                    {item.createdAt?.toDate ? new Date(item.createdAt.toDate()).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : ''}
                  </Text>
             </View>
        );
    }

    return (
      <View 
        className={`px-4 py-3 rounded-2xl mb-2 max-w-[80%] shadow-sm ${
          isMyMessage 
            ? 'bg-teal-600 self-end rounded-tr-none mr-2' 
            : 'bg-white self-start rounded-tl-none ml-2'
        }`}
      >
        <Text className={`${isMyMessage ? 'text-white' : 'text-gray-800'} text-base leading-6`}>
          {item.text}
        </Text>
        <View className="flex-row justify-end items-center mt-1">
             <Text className={`text-[10px] ${isMyMessage ? 'text-teal-100' : 'text-gray-400'}`}>
                {item.createdAt?.toDate ? new Date(item.createdAt.toDate()).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : ''}
             </Text>
             {isMyMessage && <Text className="text-teal-100 text-[10px] ml-1">✓✓</Text>}
        </View>
      </View>
    );
  };

  return (
    <View className="flex-1 bg-gray-100">
        <StatusBar style="dark" />
        
        {/* Custom Header */}
        <View className="bg-white px-4 py-3 flex-row items-center justify-between border-b border-gray-100" style={{ paddingTop: insets.top + 10 }}>
          <View className="flex-row items-center gap-3">
            <TouchableOpacity onPress={() => router.back()} className="mr-2">
              <ArrowLeftIcon size={24} color="#0d9488" />
            </TouchableOpacity>
            <Image 
              source={{ uri: otherUser?.image || `https://ui-avatars.com/api/?name=${otherUser?.name || 'User'}&background=random` }} 
              className="w-10 h-10 rounded-full"
            />
            <Text className="font-bold text-gray-800 text-lg">
                {otherUser?.name || 'محادثة'}
            </Text>
            {otherUserTyping && (
                <Text className="text-teal-600 text-xs font-bold">يكتب الآن...</Text>
            )}
          </View>
          <View className="flex-row gap-4">
            <TouchableOpacity><PhoneIcon color="#0d9488" size={22} /></TouchableOpacity>
            <TouchableOpacity onPress={() => setShowMenuModal(true)}><EllipsisVerticalIcon color="gray" size={24} /></TouchableOpacity>
          </View>
        </View>
        
        <KeyboardAvoidingView 
           behavior="padding" 
           keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
           className="flex-1"
        >
            <View className="flex-1 bg-[#e5ddd5]"> 
                <View className="absolute inset-0 opacity-40">
                     <Image 
                        source={require('../../assets/chat-bg.png')}
                        resizeMode="cover"
                        style={{ width: '155%', height: '100%' }}
                     />
                </View>

                <View className="flex-1"> 
                    <FlatList
                        ref={flatListRef}
                        data={messages}
                        renderItem={renderMessage}
                        keyExtractor={(item) => item._id}
                        contentContainerStyle={{ padding: 16, paddingBottom: 20 }}
                        inverted
                        keyboardDismissMode="on-drag"
                        keyboardShouldPersistTaps="handled"
                    />

                    {/* Input Bar */}
                    <View className="bg-white p-2 px-4 border-t border-gray-100 flex-row items-center cursor-pointer">
                        <TouchableOpacity 
                            className="bg-gray-50 p-3 rounded-full mr-2"
                            onPress={pickImage}
                        >
                            <PhotoIcon color="#0d9488" size={24} />
                        </TouchableOpacity>

                        {isProvider && !isRecording && (
                            <TouchableOpacity 
                                className="bg-gray-50 p-3 rounded-full mr-2"
                                onPress={() => setShowAppointmentModal(true)}
                            >
                                <CalendarDaysIcon color="#0d9488" size={24} />
                            </TouchableOpacity>
                        )}

                        <View className="flex-1 bg-gray-100 rounded-3xl flex-row items-center px-4 py-1 mr-2 border border-gray-200">
                            <TextInput
                                className="flex-1 text-right text-gray-800 py-3 max-h-24"
                                placeholder="اكتب رسالة..."
                                value={inputText}
                                onChangeText={handleTyping}
                                multiline
                            />
                        </View>
                        
                        {inputText.trim().length > 0 && (
                             <TouchableOpacity 
                                onPress={() => sendMessage()}
                                className="bg-teal-600 p-3 rounded-full"
                             >
                                <PaperAirplaneIcon color="white" size={20} />
                             </TouchableOpacity>
                        )}
                    </View>
                </View>
            </View>
        </KeyboardAvoidingView>

        {/* Appointment Modal */}
        <Modal
            visible={showAppointmentModal}
            transparent={true}
            animationType="fade"
            onRequestClose={() => setShowAppointmentModal(false)}
        >
            <View className="flex-1 justify-center items-center bg-black/60 p-6">
                 {/* Modal Content - Wrap in another KeyboardAvoiding if needed, but mainly focused on chat */}
                 <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="w-full">
                    <View className="bg-white rounded-3xl p-6 w-full shadow-2xl">
                        <View className="flex-row justify-between items-center mb-6">
                                <Text className="text-xl font-bold text-gray-800">تحديد موعد جديد</Text>
                            <TouchableOpacity onPress={() => setShowAppointmentModal(false)} className="bg-gray-100 p-2 rounded-full">
                                <XMarkIcon color="gray" size={20} />
                            </TouchableOpacity>
                        </View>

                        <View className="mb-4">
                            <Text className="text-right text-gray-600 mb-2 font-medium">نوع الخدمة</Text>
                            <TextInput 
                                className="bg-gray-50 p-4 rounded-2xl text-right border border-gray-200" 
                                placeholder="مثال: تركيب كانيولا، غيار جرح..." 
                                value={apptService}
                                onChangeText={setApptService}
                            />
                        </View>

                        <View className="mb-4">
                            <Text className="text-right text-gray-600 mb-2 font-medium">الموعد</Text>
                            <TextInput 
                                className="bg-gray-50 p-4 rounded-2xl text-right border border-gray-200" 
                                placeholder="مثال: الجمعة 5 مساءً" 
                                value={apptTime}
                                onChangeText={setApptTime}
                            />
                        </View>

                        <View className="mb-8">
                            <Text className="text-right text-gray-600 mb-2 font-medium">السعر (ج.م)</Text>
                            <TextInput 
                                className="bg-gray-50 p-4 rounded-2xl text-right border border-gray-200" 
                                placeholder="00" 
                                keyboardType="numeric"
                                value={apptPrice}
                                onChangeText={setApptPrice}
                            />
                        </View>

                        <TouchableOpacity 
                            className="bg-teal-600 py-4 rounded-2xl items-center shadow-lg shadow-teal-200"
                            onPress={() => {
                                    if (!apptTime || !apptPrice) {
                                        Alert.alert('تنبيه', 'أكمل جميع البيانات');
                                        return;
                                    }
                                    sendMessage('appointment_proposal', 'عرض موعد');
                            }}
                        >
                            <Text className="text-white font-bold text-lg">إرسال العرض</Text>
                        </TouchableOpacity>
                    </View>
                 </KeyboardAvoidingView>
            </View>
        </Modal>
        {/* Menu Modal */}
        <Modal
            visible={showMenuModal}
            transparent={true}
            animationType="fade"
            onRequestClose={() => setShowMenuModal(false)}
        >
            <TouchableOpacity 
                className="flex-1 bg-black/30"
                activeOpacity={1}
                onPress={() => setShowMenuModal(false)}
            >
                <View className="absolute top-24 right-4 bg-white rounded-xl shadow-lg w-48 overflow-hidden">
                    <TouchableOpacity 
                        className="p-4 border-b border-gray-100 flex-row-reverse items-center"
                        onPress={handleBlockUser}
                    >
                        <StopIcon size={20} color={isBlocked && blockedBy === currentUserId ? "#10b981" : "#ef4444"} />
                        <Text className={`mr-3 font-bold ${isBlocked && blockedBy === currentUserId ? "text-emerald-500" : "text-red-500"}`}>
                            {isBlocked && blockedBy === currentUserId ? "إلغاء الحظر" : "حظر المستخدم"}
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                        className="p-4 flex-row-reverse items-center"
                        onPress={handleDeleteChat}
                    >
                        <XMarkIcon size={20} color="#6b7280" />
                        <Text className="mr-3 text-gray-700 font-bold">حذف المحادثة</Text>
                    </TouchableOpacity>
                </View>
            </TouchableOpacity>
        </Modal>
    </View>
  );
}
