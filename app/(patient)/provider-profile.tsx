import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, ActivityIndicator, Dimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StarIcon, MapPinIcon, BriefcaseIcon, PhotoIcon } from 'react-native-heroicons/solid';
import { doc, getDoc, collection, getDocs } from 'firebase/firestore';
import { db } from '../../src/lib/firebase';

const { width } = Dimensions.get('window');

interface Service {
  id: string;
  name: string;
  price: number;
  description: string;
}

interface PortfolioItem {
  id: string;
  title: string;
  description: string;
  images: string[];
}

export default function ProviderProfileScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const providerId = params.providerId as string;

  const [loading, setLoading] = useState(true);
  const [provider, setProvider] = useState<any>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);

  useEffect(() => {
    fetchProviderData();
  }, []);

  const fetchProviderData = async () => {
    try {
      // Fetch provider details
      const providerDoc = await getDoc(doc(db, 'providers', providerId));
      if (providerDoc.exists()) {
        setProvider({ id: providerDoc.id, ...providerDoc.data() });
      }

      // Fetch provider services
      const servicesRef = collection(db, 'providers', providerId, 'services');
      const servicesSnapshot = await getDocs(servicesRef);
      const servicesData = servicesSnapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() } as Service))
        .filter(s => s.isActive);
      setServices(servicesData);

      // Fetch provider portfolio
      const portfolioRef = collection(db, 'providers', providerId, 'portfolio');
      const portfolioSnapshot = await getDocs(portfolioRef);
      const portfolioData = portfolioSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as PortfolioItem));
      setPortfolio(portfolioData);

      setLoading(false);
    } catch (error) {
      console.error('Error fetching provider data:', error);
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-white">
        <View className="flex-1 justify-center items-center">
          <ActivityIndicator size="large" color="#0d9488" />
        </View>
      </SafeAreaView>
    );
  }

  if (!provider) {
    return (
      <SafeAreaView className="flex-1 bg-white">
        <View className="flex-1 justify-center items-center">
          <Text className="text-gray-500">لم يتم العثور على المقدم</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      <ScrollView>
        {/* Header */}
        <View className="bg-gradient-to-r from-teal-500 to-teal-600 px-6 py-8">
          <View className="items-center">
            <Image
              source={{ uri: provider.image || `https://ui-avatars.com/api/?name=${provider.name}&background=0d9488&color=fff` }}
              className="w-24 h-24 rounded-full border-4 border-white"
            />
            <Text className="text-2xl font-bold text-white mt-4">{provider.name}</Text>
            <View className="flex-row-reverse items-center mt-2">
              <View className="bg-white/20 px-3 py-1 rounded-full">
                <Text className="text-white font-bold">{provider.type || 'مقدم خدمة'}</Text>
              </View>
            </View>
            
            {/* Location */}
            <View className="flex-row-reverse items-center mt-3">
              <MapPinIcon size={16} color="white" />
              <Text className="text-white mr-1">{provider.city}, {provider.governorate}</Text>
            </View>

            {/* Rating */}
            <View className="flex-row-reverse items-center mt-2">
              <StarIcon size={20} color="#fbbf24" />
              <Text className="text-white font-bold mr-1">
                {provider.rating || '5.0'} ({provider.reviewsCount || '0'} تقييم)
              </Text>
            </View>
          </View>
        </View>

        {/* Services Section */}
        {services.length > 0 && (
          <View className="px-6 py-4">
            <View className="flex-row-reverse items-center mb-3">
              <BriefcaseIcon size={24} color="#0d9488" />
              <Text className="text-xl font-bold text-gray-900 mr-2">الخدمات المتاحة</Text>
            </View>
            
            {services.map(service => (
              <View key={service.id} className="bg-white p-4 rounded-xl mb-3 border border-gray-100">
                <View className="flex-row-reverse justify-between items-start">
                  <View className="flex-1">
                    <Text className="text-lg font-bold text-gray-900 text-right">{service.name}</Text>
                    {service.description ? (
                      <Text className="text-sm text-gray-500 text-right mt-1">{service.description}</Text>
                    ) : null}
                  </View>
                  <Text className="text-xl font-bold text-teal-600 mr-3">{service.price} ج.م</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Portfolio Section */}
        {portfolio.length > 0 && (
          <View className="px-6 py-4">
            <View className="flex-row-reverse items-center mb-3">
              <PhotoIcon size={24} color="#0d9488" />
              <Text className="text-xl font-bold text-gray-900 mr-2">معرض الأعمال</Text>
            </View>
            
            {portfolio.map(item => (
              <View key={item.id} className="bg-white rounded-xl mb-4 overflow-hidden border border-gray-100">
                <Image
                  source={{ uri: item.images[0] }}
                  style={{ width: width - 48, height: 200 }}
                  resizeMode="cover"
                />
                <View className="p-4">
                  <Text className="text-lg font-bold text-gray-900 text-right">{item.title}</Text>
                  {item.description ? (
                    <Text className="text-sm text-gray-600 text-right mt-2">{item.description}</Text>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Book Button */}
        <View className="px-6 py-4 pb-8">
          <TouchableOpacity
            onPress={() => router.back()}
            className="bg-teal-600 py-4 rounded-xl"
          >
            <Text className="text-white font-bold text-center text-lg">احجز الآن</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
