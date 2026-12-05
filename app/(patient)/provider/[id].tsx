import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, ActivityIndicator, Alert, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StarIcon, UserIcon, ChatBubbleLeftIcon, CalendarIcon, ArrowRightIcon } from 'react-native-heroicons/solid';
import { StarIcon as StarOutline, PencilSquareIcon, TrashIcon } from 'react-native-heroicons/outline';
import { doc, getDoc, collection, addDoc, query, where, onSnapshot, serverTimestamp, setDoc, deleteDoc, updateDoc, getDocs } from 'firebase/firestore';
import { db, auth } from '../../../src/lib/firebase';

export default function ProviderProfileScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  // Safe extraction for providerId
  const providerId = typeof id === 'string' ? id : (Array.isArray(id) ? id[0] : null);

  const [provider, setProvider] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userReview, setUserReview] = useState<any>(null); // Current user's review if exists

  // Review Form State
  const [isWritingReview, setIsWritingReview] = useState(false);
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!providerId) {
        setLoading(false);
        return;
    }

    // 1. Fetch Provider Details
    const fetchProvider = async () => {
      try {
        const docRef = doc(db, 'providers', providerId);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          setProvider({ id: snap.id, ...snap.data() });
        }
      } catch (e) {
        console.error("Error fetching provider", e);
      }
    };

    fetchProvider();

    // 2. Realtime Listener for Reviews
    const q = query(collection(db, `providers/${providerId}/reviews`));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const reviewsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setReviews(reviewsList);
      
      // Check if current user has reviewed
      if (auth.currentUser) {
        const myReview = reviewsList.find((r: any) => r.userId === auth.currentUser?.uid);
        setUserReview(myReview || null);
        if (myReview) {
            setRatingInput(myReview.rating);
            setCommentInput(myReview.comment);
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [providerId]);

  const handleSubmitReview = async () => {
    if (!auth.currentUser) {
        Alert.alert('خطأ', 'يجب تسجيل الدخول أولاً');
        return;
    }
    if (!commentInput.trim()) {
        Alert.alert('تنبيه', 'يرجى كتابة تعليق');
        return;
    }
    if (!providerId) return;

    setSubmitting(true);
    try {
        const reviewData = {
            userId: auth.currentUser.uid,
            userName: auth.currentUser.displayName || 'مريض',
            rating: ratingInput,
            comment: commentInput,
            updatedAt: serverTimestamp()
        };

        if (userReview) {
            // Update existing
            await updateDoc(doc(db, `providers/${providerId}/reviews`, userReview.id), reviewData);
        } else {
            // Create new (Use userId as doc ID to enforce 1 review per user)
            await setDoc(doc(db, `providers/${providerId}/reviews`, auth.currentUser.uid), {
                ...reviewData,
                createdAt: serverTimestamp()
            });
        }

        // Recalculate Average Rating
        await updateProviderRating();

        setIsWritingReview(false);
        Alert.alert('نجاح', 'تم نشر تقييمك بنجاح');
    } catch (error) {
        console.error(error);
        Alert.alert('خطأ', 'حدث خطأ أثناء نشر التقييم');
    } finally {
        setSubmitting(false);
    }
  };

  const handleDeleteReview = async () => {
      if (!userReview || !providerId) return;
      Alert.alert('تأكيد الحذف', 'هل أنت متأكد من حذف تقييمك؟', [
          { text: 'إلغاء', style: 'cancel' },
          { text: 'حذف', style: 'destructive', onPress: async () => {
              try {
                await deleteDoc(doc(db, `providers/${providerId}/reviews`, userReview.id));
                setUserReview(null);
                setRatingInput(5);
                setCommentInput('');
                await updateProviderRating(); // Recalculate
              } catch (e) {
                  Alert.alert('خطأ', 'فشل الحذف');
              }
          }}
      ]);
  };

  const updateProviderRating = async () => {
      if (!providerId) return;
      // Fetch all reviews manually to calculate average
      const snapshot = await getDocs(collection(db, `providers/${providerId}/reviews`));
      const allReviews = snapshot.docs.map(d => d.data());
      
      const total = allReviews.reduce((sum: number, r: any) => sum + (r.rating || 0), 0);
      const count = allReviews.length;
      const avg = count > 0 ? total / count : 0;

      // Update provider doc
      await updateDoc(doc(db, 'providers', providerId), {
          rating: Number(avg.toFixed(1)),
          reviewsCount: count
      });
      
      // Update local state temporarily
      setProvider((prev: any) => ({ ...prev, rating: Number(avg.toFixed(1)), reviewsCount: count }));
  };

  if (loading) {
      return (
          <View className="flex-1 items-center justify-center bg-white">
              <ActivityIndicator size="large" color="#0d9488" />
          </View>
      );
  }

  if (!provider) {
      return (
        <View className="flex-1 items-center justify-center bg-white">
            <Text>المقدم غير موجود</Text>
        </View>
      );
  }

  return (
    <View className="flex-1 bg-gray-50">
      <StatusBar style="light" />
      
      {/* Header Image */}
      <View className="h-64 bg-teal-600 relative">
          <Image 
            source={{ uri: provider.image || `https://ui-avatars.com/api/?name=${provider.name}&background=0d9488&color=fff` }}  
            className="w-full h-full opacity-40"
          />
          <View className="absolute bottom-0 w-full h-32 bg-gradient-to-t from-gray-900 to-transparent" />
          
          <TouchableOpacity 
            onPress={() => router.back()}
            className="absolute top-12 left-4 bg-white/20 p-2 rounded-full backdrop-blur-md"
          >
            <ArrowRightIcon color="white" size={20} />
          </TouchableOpacity>
      </View>

      <ScrollView className="flex-1 -mt-10 rounded-t-3xl bg-gray-50 pt-8 px-6">
          {/* Info */}
          <View className="items-center mb-6">
              <Text className="text-2xl font-bold text-gray-800">{provider.name}</Text>
              <Text className="text-teal-600 font-medium mt-1">{provider.specialty || 'تخصص عام'}</Text>
              
              <View className="flex-row items-center mt-3 bg-white px-4 py-2 rounded-full shadow-sm">
                  <StarIcon color="#eab308" size={20} />
                  <Text className="font-bold text-gray-800 ml-1">{provider.rating || 'جديد'}</Text>
                  <Text className="text-gray-400 text-xs ml-1">({provider.reviewsCount || 0} تقييم)</Text>
              </View>
          </View>

          {/* Stats Grid */}
          <View className="flex-row justify-between mb-8">
              <View className="bg-white p-4 rounded-2xl flex-1 mr-2 items-center shadow-sm">
                  <Text className="text-gray-400 text-xs mb-1">سعر الكشف</Text>
                  <Text className="text-teal-700 font-bold text-lg">{provider.price || 0} ج.م</Text>
              </View>
              <View className="bg-white p-4 rounded-2xl flex-1 mr-2 items-center shadow-sm">
                  <Text className="text-gray-400 text-xs mb-1">الخبرة</Text>
                  <Text className="text-teal-700 font-bold text-lg">{provider.experience || 1} سنوات</Text>
              </View>
              <View className="bg-white p-4 rounded-2xl flex-1 items-center shadow-sm">
                  <Text className="text-gray-400 text-xs mb-1">مرضى</Text>
                  <Text className="text-teal-700 font-bold text-lg">50+</Text>
              </View>
          </View>

          {/* Bio */}
          <View className="mb-8">
              <Text className="text-right text-lg font-bold text-gray-800 mb-2">نبدة عني</Text>
              <Text className="text-right text-gray-600 leading-6">
                  {provider.bio || 'لا يوجد وصف متاح لهذا الممرض حالياً. ولكنه معتمد لدى منصة حياة كير.'}
              </Text>
          </View>

          {/* Action Buttons */}
          <View className="flex-row gap-4 mb-4">
              <TouchableOpacity 
                onPress={() => router.push(`/chat/${provider.id}`)}
                className="flex-1 bg-teal-50 py-3 rounded-xl flex-row items-center justify-center border border-teal-100"
              >
                  <ChatBubbleLeftIcon color="#0d9488" size={20} />
                  <Text className="text-teal-700 font-bold ml-2">محادثة</Text>
              </TouchableOpacity>
              
              {/* This could link to booking flow */}
              <TouchableOpacity 
                 // Simple mock action or navigate to chat to book
                 onPress={() => router.push(`/chat/${provider.id}`)}
                 className="flex-[2] flex-grow bg-teal-600 py-3 rounded-xl flex-row items-center justify-center shadow-md shadow-teal-200"
              >
                  <CalendarIcon color="white" size={20} />
                  <Text className="text-white font-bold ml-2">حجز موعد</Text>
              </TouchableOpacity>
          </View>

          <View className="h-[1px] bg-gray-200 my-6" />

          {/* Review Section */}
          <View className="mb-20">
              <View className="flex-row-reverse justify-between items-center mb-4">
                  <Text className="text-xl font-bold text-gray-800">التقييمات وآراء المرضى</Text>
                  {!isWritingReview && !userReview && (
                      <TouchableOpacity onPress={() => setIsWritingReview(true)}>
                          <Text className="text-teal-600 font-bold">أضف تقييمك</Text>
                      </TouchableOpacity>
                  )}
              </View>

              {/* Write Review Form */}
              {(isWritingReview || (userReview && isWritingReview)) && (
                  <View className="bg-white p-4 rounded-2xl mb-6 shadow-sm border border-teal-100">
                      <Text className="text-right font-bold text-gray-700 mb-2">تقييمك</Text>
                      <View className="flex-row justify-center space-x-2 mb-4">
                          {[1, 2, 3, 4, 5].map(star => (
                              <TouchableOpacity key={star} onPress={() => setRatingInput(star)}>
                                  {star <= ratingInput ? <StarIcon size={32} color="#eab308" /> : <StarOutline size={32} color="#eab308" />}
                              </TouchableOpacity>
                          ))}
                      </View>
                      
                      <TextInput 
                          className="bg-gray-50 p-3 rounded-xl text-right mb-4 min-h-[80px]"
                          placeholder="اكتب تجربتك مع الممرض..."
                          multiline
                          value={commentInput}
                          onChangeText={setCommentInput}
                      />

                      <View className="flex-row gap-2">
                        <TouchableOpacity 
                            onPress={() => setIsWritingReview(false)}
                            className="flex-1 bg-gray-100 py-3 rounded-xl items-center"
                        >
                            <Text className="text-gray-600 font-bold">إلغاء</Text>
                        </TouchableOpacity>
                        <TouchableOpacity 
                            onPress={handleSubmitReview}
                            disabled={submitting}
                            className={`flex-1 bg-teal-600 py-3 rounded-xl items-center ${submitting ? 'opacity-50' : ''}`}
                        >
                            {submitting ? <ActivityIndicator color="white" /> : <Text className="text-white font-bold">نشر التقييم</Text>}
                        </TouchableOpacity>
                      </View>
                  </View>
              )}

              {/* Reviews List */}
              {reviews.length === 0 ? (
                  <Text className="text-center text-gray-400 py-4">لا توجد تقييمات بعد. كن أول المقيمين!</Text>
              ) : (
                  reviews.map(review => (
                      <View key={review.id} className="bg-white p-4 rounded-2xl mb-3 shadow-sm">
                          <View className="flex-row-reverse justify-between items-start">
                              <View className="flex-row-reverse items-center">
                                  <View className="bg-gray-100 w-10 h-10 rounded-full items-center justify-center ml-3">
                                      <Text className="text-lg">👤</Text>
                                  </View>
                                  <View>
                                      <Text className="text-right font-bold text-gray-800">{review.userName}</Text>
                                      <View className="flex-row items-center">
                                         {[...Array(5)].map((_, i) => (
                                             <StarIcon key={i} size={12} color={i < review.rating ? "#eab308" : "#e5e7eb"} />
                                         ))}
                                      </View>
                                  </View>
                              </View>
                              
                              {/* Edit/Delete if own review */}
                              {auth.currentUser?.uid === review.userId && !isWritingReview && (
                                  <View className="flex-row gap-3">
                                      <TouchableOpacity onPress={() => { setIsWritingReview(true); setRatingInput(review.rating); setCommentInput(review.comment); }}>
                                          <PencilSquareIcon size={20} color="#0d9488" />
                                      </TouchableOpacity>
                                      <TouchableOpacity onPress={handleDeleteReview}>
                                          <TrashIcon size={20} color="#ef4444" />
                                      </TouchableOpacity>
                                  </View>
                              )}
                          </View>
                          <Text className="text-right text-gray-600 mt-2 leading-5">{review.comment}</Text>
                          <Text className="text-left text-gray-400 text-[10px] mt-2">
                             {review.updatedAt?.toDate ? new Date(review.updatedAt.toDate()).toLocaleDateString('ar-EG') : 'الآن'}
                          </Text>
                      </View>
                  ))
              )}
          </View>
      </ScrollView>
    </View>
  );
}
