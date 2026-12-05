import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, Image, Platform, Alert, Dimensions, Linking } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE, PROVIDER_DEFAULT } from 'react-native-maps';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { db } from '../../src/lib/firebase';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeftIcon, PhoneIcon, ChatBubbleLeftRightIcon } from 'react-native-heroicons/solid';

const { width, height } = Dimensions.get('window');
const ASPECT_RATIO = width / height;
const LATITUDE_DELTA = 0.0922;
const LONGITUDE_DELTA = LATITUDE_DELTA * ASPECT_RATIO;

export default function TrackingScreen() {
  const router = useRouter();
  const { orderId } = useLocalSearchParams();
  const trackingId = (orderId as string) || 'test-order';
  
  const mapRef = useRef<MapView>(null);
  const [userLocation, setUserLocation] = useState<Location.LocationObject | null>(null);
  const [doctorLocation, setDoctorLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [tripStatus, setTripStatus] = useState<string>('pending');
  const [eta, setEta] = useState<string>('-- mins');
  const [providerDetails, setProviderDetails] = useState<any>(null);

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission to access location was denied');
        return;
      }

      let location = await Location.getCurrentPositionAsync({});
      setUserLocation(location);
    })();
  }, []);

  useEffect(() => {
    if (!trackingId) return;

    const orderRef = doc(db, 'orders', trackingId); // Listen to ORDERS collection
    const unsubscribe = onSnapshot(orderRef, (doc) => {
      if (doc.exists()) {
        const data = doc.data();
        
        // Save provider details
        setProviderDetails({
            name: data.providerName || 'مقدم خدمة',
            image: data.providerImage,
            job: data.serviceName || 'خدمة طبية',
            phone: data.providerPhone 
        });

        // Assume provider updates 'providerLocation' or 'doctorLocation' in the order doc
        if (data.providerLocation) {
          setDoctorLocation(data.providerLocation);
        } else if (data.doctorLocation) {
             setDoctorLocation(data.doctorLocation);
        }

        if (data.status) {
          setTripStatus(data.status);
        }
        
        // Simple ETA calculation (Bird's flight distance / avg speed)
        if (userLocation && (data.providerLocation || data.doctorLocation)) {
            const loc = data.providerLocation || data.doctorLocation;
            const dist = getDistanceFromLatLonInKm(
                userLocation.coords.latitude,
                userLocation.coords.longitude,
                loc.latitude,
                loc.longitude
            );
            // Assume 30km/h avg speed in city
            const timeHours = dist / 30; 
            const timeMins = Math.ceil(timeHours * 60);
            setEta(`${timeMins} mins`);
        }
      }
    }, (error) => {
        console.error("Error fetching trip data:", error);
    });

    return () => unsubscribe();
  }, [trackingId, userLocation]);

  useEffect(() => {
    if (userLocation && doctorLocation && mapRef.current) {
      mapRef.current.fitToCoordinates([
        { latitude: userLocation.coords.latitude, longitude: userLocation.coords.longitude },
        doctorLocation
      ], {
        edgePadding: { top: 100, right: 50, bottom: 200, left: 50 },
        animated: true,
      });
    }
  }, [userLocation, doctorLocation]);

  function getDistanceFromLatLonInKm(lat1: number, lon1: number, lat2: number, lon2: number) {
    var R = 6371; // Radius of the earth in km
    var dLat = deg2rad(lat2-lat1);  // deg2rad below
    var dLon = deg2rad(lon2-lon1); 
    var a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * 
      Math.sin(dLon/2) * Math.sin(dLon/2)
      ; 
    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
    var d = R * c; // Distance in km
    return d;
  }

  function deg2rad(deg: number) {
    return deg * (Math.PI/180)
  }

  const handleCancelOrder = async () => {
      Alert.alert(
          'إلغاء الطلب',
          'هل أنت متأكد من إلغاء الطلب؟',
          [
              { text: 'تراجع', style: 'cancel' },
              { 
                  text: 'نعم، إلغاء', 
                  style: 'destructive',
                  onPress: async () => {
                      try {
                          await updateDoc(doc(db, 'orders', trackingId), {
                              status: 'cancelled'
                          });
                          Alert.alert('تم الإلغاء', 'تم إلغاء الطلب بنجاح');
                          router.replace('/(patient)/home');
                      } catch (err) {
                          Alert.alert('خطأ', 'حدث خطأ أثناء الإلغاء');
                      }
                  }
              }
          ]
      );
  };

  if (!userLocation) {
      return (
          <SafeAreaView className="flex-1 bg-white justify-center items-center">
              <Text className="text-gray-500">Locating you...</Text>
          </SafeAreaView>
      )
  }

  return (
    <View className="flex-1 bg-white">
        {/* Map */}
      <MapView
        ref={mapRef}
        provider={PROVIDER_DEFAULT}
        className="flex-1"
        initialRegion={{
          latitude: userLocation.coords.latitude,
          longitude: userLocation.coords.longitude,
          latitudeDelta: LATITUDE_DELTA,
          longitudeDelta: LONGITUDE_DELTA,
        }}
        showsUserLocation={true}
      >
        {/* Doctor Marker */}
        {doctorLocation && (
            <Marker coordinate={doctorLocation} title="Doctor" description="Your doctor is on the way">
                 <View className="bg-teal-600 p-2 rounded-full border-2 border-white shadow-lg items-center justify-center">
                    <Text className="text-xl">🚑</Text>
                 </View>
            </Marker>
        )}

        {/* Route Line (Straight line for now) */}
        {userLocation && doctorLocation && (
            <Polyline 
                coordinates={[
                    { latitude: userLocation.coords.latitude, longitude: userLocation.coords.longitude },
                    doctorLocation
                ]}
                strokeColor="#00CCBB" // Primary brand color
                strokeWidth={3}
            />
        )}
      </MapView>

      {/* Header Back Button */}
      <SafeAreaView className="absolute top-0 left-0 right-0 p-4">
        <TouchableOpacity 
            onPress={() => router.back()}
            className="w-10 h-10 bg-white rounded-full items-center justify-center shadow-md"
        >
            <ArrowLeftIcon size={20} color="black" />
        </TouchableOpacity>
      </SafeAreaView>

      {/* Floating Bottom Card */}
      <View className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-2xl p-6 pb-10">
        <View className="flex-row items-center justify-between mb-4">
            <View>
                <Text className="text-gray-500 text-sm font-medium">Estimated Arrival</Text>
                <Text className="text-3xl font-bold text-gray-800">{eta}</Text>
            </View>
            <View className="px-3 py-1 bg-green-100 rounded-full">
                <Text className="text-green-700 font-bold text-xs uppercase">{tripStatus}</Text>
            </View>
        </View>

        <View className="flex-row-reverse items-center pt-4 border-t border-gray-100">
            {/* Doctor Avatar */}
            <View className="w-12 h-12 bg-gray-200 rounded-full ml-4 items-center justify-center overflow-hidden">
                 {providerDetails?.image ? (
                     <Image source={{ uri: providerDetails.image }} className="w-full h-full" resizeMode="cover" />
                 ) : (
                     <Text className="text-xl">👨‍⚕️</Text>
                 )}
            </View>
            
            <View className="flex-1">
                <Text className="font-bold text-lg text-gray-800 text-right">{providerDetails?.name || 'جاري التعيين...'}</Text>
                <Text className="text-gray-500 text-right">{providerDetails?.job || ''}</Text>
            </View>

            <View className="flex-row space-x-3 gap-2">
                 <TouchableOpacity 
                    onPress={handleCancelOrder}
                    className="w-10 h-10 bg-red-100 rounded-full items-center justify-center"
                 >
                    <Text className="text-xl">❌</Text>
                 </TouchableOpacity>
                 <TouchableOpacity 
                    onPress={() => {
                        const phoneNumber = providerDetails?.phone || '1234567890'; // Use real or fallback
                        Linking.openURL(`tel:${phoneNumber}`);
                    }}
                    className="w-10 h-10 bg-gray-100 rounded-full items-center justify-center"
                 >
                    <PhoneIcon size={20} color="#00CCBB" />
                 </TouchableOpacity>
                 <TouchableOpacity className="w-10 h-10 bg-gray-100 rounded-full items-center justify-center">
                    <ChatBubbleLeftRightIcon size={20} color="#00CCBB" />
                 </TouchableOpacity>
            </View>
        </View>
      </View>
    </View>
  );
}
