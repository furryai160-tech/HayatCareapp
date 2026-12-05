import { CameraView, useCameraPermissions } from "expo-camera"; // Updated to match camera usage
import * as FileSystem from "expo-file-system/legacy";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { doc, onSnapshot } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { CheckCircleIcon, XCircleIcon } from "react-native-heroicons/solid";
import { SafeAreaView } from "react-native-safe-area-context";
import { db, functions } from "../../src/lib/firebase";

export default function FaceVerificationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { uid, specialty } = params;

  // Extract passed document URIs
  const idFrontUri = params.idFrontUri as string;
  const idBackUri = params.idBackUri as string;
  const criminalRecordUri = params.criminalRecordUri as string;
  const professionalLicenseUri = params.professionalLicenseUri as string;

  // Define steps - Only Face steps if we already have documents
  const STEPS = [
    {
      id: "front",
      title: "صورة أمامية للوجه",
      instruction: "انظر مباشرة للكاميرا للتحقق من هويتك",
    },
    {
      id: "left",
      title: "الوجه (يسار)",
      instruction: "أدر وجهك لليسار قليلاً",
    }, // Optional, maybe keep just one selfie for simplicity if user just wants "Face Match"
    // { id: 'right', title: 'الوجه (يمين)', instruction: 'أدر وجهك لليمين قليلاً' },
  ];
  // Keeping just 'front' for simplicity unless "Face Match" specifically requires angles.
  // Usually one good selfie is enough for basic match.
  // But let's keep 'front' only to speed up the UX for this demo.
  // Actually, let's keep strict "Front" selfie.

  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);

  const [currentStep, setCurrentStep] = useState(0);
  const [capturing, setCapturing] = useState(false);

  // Verification State
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<
    "idle" | "verified" | "rejected"
  >("idle");
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);

  // Capture State
  const [selfieUri, setSelfieUri] = useState<string | null>(null);

  useEffect(() => {
    let unsubscribe: () => void;

    if (isVerifying && uid) {
      // Listen to Firestore Status
      const userDocRef = doc(db, "providers", uid as string);
      unsubscribe = onSnapshot(userDocRef, (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          const status = data?.status;

          if (status === "verified") {
            setVerificationStatus("verified");
          } else if (status === "rejected") {
            setVerificationStatus("rejected");
            setRejectionReason(
              data?.rejectionReason || "تعذر التحقق من البيانات",
            );
          }
        }
      });
    }

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [isVerifying, uid]);

  if (!permission) return <View />;
  if (!permission.granted) {
    return (
      <View className="flex-1 justify-center items-center p-6 bg-white">
        <Text className="text-xl font-bold mb-4 text-center">
          نحتاج صلاحية الكاميرا
        </Text>
        <TouchableOpacity
          onPress={requestPermission}
          className="bg-teal-600 px-6 py-3 rounded-xl"
        >
          <Text className="text-white font-bold">منح الصلاحية</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleCapture = async () => {
    if (!cameraRef.current || capturing) return;

    setCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.4, // ضغط الصورة لـ 40% عشان الحجم
        base64: false, // We read as file later
      });

      if (photo?.uri) {
        setSelfieUri(photo.uri);
        // Proceed to Verification immediately since we only have 1 step (Selfie)
        startVerification(photo.uri);
      }
    } catch (error) {
      console.error("Capture error", error);
      Alert.alert("خطأ", "فشل التقاط الصورة");
      setCapturing(false);
    }
  };

  const convertToBase64 = async (uri: string): Promise<string> => {
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return `data:image/jpeg;base64,${base64}`;
  };

  const startVerification = async (capturedSelfie: string) => {
    setIsVerifying(true);

    try {
      // 1. Gather all URIs
      const imagesToProcess = [
        capturedSelfie,
        idFrontUri,
        idBackUri,
        criminalRecordUri,
        professionalLicenseUri,
      ].filter(Boolean) as string[];

      // 2. Convert to Base64
      const base64Images = await Promise.all(
        imagesToProcess.map((uri) => convertToBase64(uri)),
      );

      // 3. Call Cloud Function
      const processVerification = httpsCallable(
        functions,
        "processVerification",
      );
      // We don't await the result primarily for status update, but we trigger it.
      // The UI updates based on Firestore listener.
      await processVerification({
        images: base64Images,
        role: "provider",
      });

      // Listener is already active via useEffect [isVerifying]
    } catch (error: any) {
      console.error("Verification Request Failed:", error);
      Alert.alert("خطأ", "فشل إرسال طلب التحقق: " + error.message);
      setIsVerifying(false); // Stop verifying if request failed
    }
  };

  const handleRetry = () => {
    setIsVerifying(false);
    setVerificationStatus("idle");
    setRejectionReason(null);
    setCapturing(false);
    // Allow retaking selfie
  };

  const handleSuccess = () => {
    // Navigate to login or home
    Alert.alert("مبروك", "تم توثيق حسابك بنجاح", [
      {
        text: "ابـدأ",
        onPress: () => router.replace("/(provider)/(tabs)/tasks"),
      },
    ]);
  };

  return (
    <SafeAreaView className="flex-1 bg-black">
      <StatusBar style="light" />

      {/* Camera View */}
      <CameraView ref={cameraRef} style={{ flex: 1 }} facing="front">
        <View className="flex-1 justify-center items-center">
          <View className="w-64 h-80 rounded-[120px] border-4 border-white/30 bg-transparent overflow-hidden" />
          <Text className="text-white mt-8 text-xl font-bold text-center px-4">
            {STEPS[0].instruction}
          </Text>
        </View>
      </CameraView>

      {/* Controls */}
      {!isVerifying && (
        <View className="absolute bottom-0 left-0 right-0 p-8 items-center pb-12 bg-gradient-to-t from-black to-transparent">
          <TouchableOpacity
            onPress={handleCapture}
            disabled={capturing}
            className="w-20 h-20 bg-white rounded-full items-center justify-center border-4 border-gray-300"
          >
            <View className="w-16 h-16 bg-teal-600 rounded-full border-2 border-white" />
          </TouchableOpacity>
        </View>
      )}

      {/* Verification Modal / Overlay */}
      <Modal visible={isVerifying} animationType="slide" transparent>
        <View className="flex-1 bg-black/90 justify-center items-center p-6">
          {verificationStatus === "idle" && (
            <View className="items-center">
              <ActivityIndicator size="large" color="#0d9488" />
              <Text className="text-white text-xl font-bold mt-6">
                جاري التحقق من بياناتك...
              </Text>
              <Text className="text-gray-400 mt-2 text-center">
                يقوم النظام الآن بمطابقة صورتك مع المستندات
              </Text>
            </View>
          )}

          {verificationStatus === "verified" && (
            <View className="items-center bg-white p-6 rounded-2xl w-full">
              <CheckCircleIcon size={80} color="#0d9488" />
              <Text className="text-teal-700 text-2xl font-bold mt-4">
                تم التوثيق بنجاح!
              </Text>
              <Text className="text-gray-500 mt-2 text-center mb-6">
                حسابك جاهز للاستخدام الآن
              </Text>
              <TouchableOpacity
                onPress={handleSuccess}
                className="bg-teal-600 w-full py-4 rounded-xl"
              >
                <Text className="text-white text-center font-bold text-lg">
                  متابعة
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {verificationStatus === "rejected" && (
            <View className="items-center bg-white p-6 rounded-2xl w-full">
              <XCircleIcon size={80} color="#ef4444" />
              <Text className="text-red-600 text-2xl font-bold mt-4">
                فشل التحقق
              </Text>
              <Text className="text-gray-600 mt-2 text-center mb-6">
                {rejectionReason}
              </Text>
              <TouchableOpacity
                onPress={handleRetry}
                className="bg-gray-800 w-full py-4 rounded-xl"
              >
                <Text className="text-white text-center font-bold text-lg">
                  محاولة مرة أخرى
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}
