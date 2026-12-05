import React, { useState } from 'react';
import { View, ActivityIndicator, Text, TouchableOpacity, Modal, SafeAreaView } from 'react-native';
import { WebView } from 'react-native-webview';
import { XMarkIcon } from 'react-native-heroicons/solid';

interface PaymentProps {
  visible: boolean;
  paymentUrl: string;
  onClose: () => void;
  onSuccess: () => void;
  onFailure: () => void;
}

export default function PaymentWebView({ visible, paymentUrl, onClose, onSuccess, onFailure }: PaymentProps) {
  const [loading, setLoading] = useState(true);

  // Paymob success/failure redirect URLs (configure these in your Paymob dashboard)
  // Usually something like: https://your-site.com/success or failure
  // For mobile, you can detect standard success parameters in the URL
  
  const handleNavigationStateChange = (navState: any) => {
    const { url } = navState;

    // Check for Paymob callbacks (adjust these checks based on your actual Paymob configuration)
    if (url.includes('success=true') || url.includes('approved') || url.includes('callback?success=true')) {
        onSuccess();
        onClose();
        return;
    }

    if (url.includes('success=false') || url.includes('declined') || url.includes('callback?success=false')) {
        onFailure();
        onClose();
        return;
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView className="flex-1 bg-white">
        <View className="flex-row justify-between items-center p-4 border-b border-gray-100 bg-white z-10">
          <Text className="text-lg font-bold text-gray-800">بوابة الدفع الامن</Text>
           <TouchableOpacity onPress={onClose} className="p-2 bg-gray-100 rounded-full">
            <XMarkIcon size={20} color="#374151" />
          </TouchableOpacity>
        </View>
        
        <View className="flex-1 relative">
            {loading && (
                <View className="absolute inset-0 justify-center items-center bg-white z-20">
                    <ActivityIndicator size="large" color="#0d9488" />
                    <Text className="text-gray-500 mt-4">جاري تحميل صفحة الدفع...</Text>
                </View>
            )}
            
            <WebView
                source={{ uri: paymentUrl }}
                onLoadEnd={() => setLoading(false)}
                onNavigationStateChange={handleNavigationStateChange}
                javaScriptEnabled={true}
                domStorageEnabled={true}
                startInLoadingState={true}
                renderLoading={() => <View />} // Handled by custom loader above
            />
        </View>
      </SafeAreaView>
    </Modal>
  );
}
