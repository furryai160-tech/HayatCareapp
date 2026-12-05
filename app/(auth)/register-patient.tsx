import { Ionicons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import React, { useState } from "react";
import {
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Button } from "../../src/components/ui/Button";
import { auth, db } from "../../src/lib/firebase";

export default function RegisterPatientScreen() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    password: "",
    governorate: "",
    city: "",
  });

  const [idImage, setIdImage] = useState<string | null>(null);
  const [faceImage, setFaceImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const pickImage = async (type: "id" | "face") => {
    // Request permission first
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("تنبيه", "نحتاج صلاحية الوصول للصور");
      return;
    }

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.4, // ضغط الصورة لـ 40% عشان الحجم
    });

    if (!result.canceled) {
      if (type === "id") setIdImage(result.assets[0].uri);
      else setFaceImage(result.assets[0].uri);
    }
  };

  const takePredefinedSelfie = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (permission.granted) {
      let result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        quality: 0.4,
        cameraType: ImagePicker.CameraType.front,
      });
      if (!result.canceled) {
        setFaceImage(result.assets[0].uri);
      }
    } else {
      Alert.alert("تنبيه", "نحتاج صلاحية الكاميرا لالتقاط صورة السيلفي");
    }
  };

  /* REMOVED STORAGE UPLOAD
  const uploadImage = async (uri: string, path: string) => {
    try {
        const response = await fetch(uri);
        const blob = await response.blob();
        
        const storageRef = ref(storage, path);
        const result = await uploadBytes(storageRef, blob);
        return await getDownloadURL(storageRef);
    } catch (error: any) {
        console.error("Upload failed details:", JSON.stringify(error, null, 2));
        console.error("Full error object:", error);
        throw error;
    }
  };
  */

  const convertToBase64 = async (uri: string): Promise<string> => {
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return `data:image/jpeg;base64,${base64}`;
  };

  const handleRegister = async () => {
    if (
      !form.name ||
      !form.phone ||
      !form.email ||
      !form.password ||
      !form.governorate ||
      !form.city
    ) {
      Alert.alert("خطأ", "يرجى ملء جميع الحقول");
      return;
    }

    if (!idImage || !faceImage) {
      Alert.alert(
        "تنبيه",
        "يجب رفع صورة البطاقة وصورة السيلفي للتحقق من الهوية",
      );
      return;
    }

    setLoading(true);

    try {
      // 1. Create User
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        form.email,
        form.password,
      );
      const uid = userCredential.user.uid;

      // 2. Convert Images to Base64 with proper data URI prefix
      const idBase64 = await convertToBase64(idImage);
      const faceBase64 = await convertToBase64(faceImage);

      // 3. Save Data with Base64 Strings directly to Firestore
      await setDoc(doc(db, "users", uid), {
        name: form.name,
        phone: form.phone,
        email: form.email,
        role: "patient",
        governorate: form.governorate.trim(),
        city: form.city.trim(),
        uid,
        // Store Base64 directly (bypassing Firebase Storage)
        idCardBase64: idBase64,
        faceImageBase64: faceBase64,
        isVerified: false,
        status: "pending",
        createdAt: serverTimestamp(),
      });

      Alert.alert("تم التسجيل بنجاح", "جاري مراجعة هويتك...");
      router.replace("/(patient)/home");
    } catch (error: any) {
      console.error(error);
      if (error.code === "auth/email-already-in-use") {
        Alert.alert("خطأ", "البريد الإلكتروني مسجل بالفعل. يرجى تسجيل الدخول.");
      } else if (error.code === "auth/operation-not-allowed") {
        Alert.alert(
          "خطأ",
          "التسجيل غير مفعل. يرجى تفعيل Email/Password في Firebase Console.",
        );
      } else {
        Alert.alert("خطأ", error.message || "حدث خطأ أثناء التسجيل");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="dark" />
      <ScrollView contentContainerClassName="p-6 justify-center min-h-[90%]">
        <View className="items-center mb-8">
          <Text className="text-2xl font-bold text-gray-800">
            حساب مستفيد جديد
          </Text>
          <Text className="text-gray-500 mt-2 text-center">
            احصل على الرعاية المنزلية بكل سهولة
          </Text>
        </View>

        <View className="space-y-4">
          <View>
            <Text className="text-right font-bold text-gray-700 mb-2">
              الاسم الكامل
            </Text>
            <TextInput
              className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right"
              placeholder="الاسم كما يظهر للممرضين"
              onChangeText={(t) => setForm({ ...form, name: t })}
            />
          </View>

          <View>
            <Text className="text-right font-bold text-gray-700 mb-2">
              رقـم الـهاتف
            </Text>
            <TextInput
              className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right"
              placeholder="سيتم إرسال كود التحقق عليه"
              keyboardType="phone-pad"
              onChangeText={(t) => setForm({ ...form, phone: t })}
            />
          </View>

          <View className="flex-row gap-2">
            <View className="flex-1">
              <Text className="text-right font-bold text-gray-700 mb-2">
                المديـنـة / المركز
              </Text>
              <TextInput
                className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right"
                placeholder="مثال: مدينة نصر"
                onChangeText={(t) => setForm({ ...form, city: t })}
              />
            </View>
            <View className="flex-1">
              <Text className="text-right font-bold text-gray-700 mb-2">
                المحافظة
              </Text>
              <TextInput
                className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right"
                placeholder="مثال: القاهرة"
                onChangeText={(t) => setForm({ ...form, governorate: t })}
              />
            </View>
          </View>

          <View>
            <Text className="text-right font-bold text-gray-700 mb-2">
              البريد الإلكتروني (اختياري)
            </Text>
            <TextInput
              className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right"
              keyboardType="email-address"
              onChangeText={(t) => setForm({ ...form, email: t })}
            />
          </View>

          <View>
            <Text className="text-right font-bold text-gray-700 mb-2">
              كلمة المرور
            </Text>
            <TextInput
              className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-right"
              secureTextEntry
              onChangeText={(t) => setForm({ ...form, password: t })}
            />
          </View>

          {/* Verification Images */}
          <View className="flex-row justify-between mt-4">
            <TouchableOpacity
              onPress={() => pickImage("id")}
              className={`flex-1 mr-2 border-2 border-dashed ${idImage ? "border-green-500 bg-green-50" : "border-gray-300 bg-gray-50"} rounded-xl p-4 items-center justify-center h-32`}
            >
              {idImage ? (
                <View className="items-center">
                  <Ionicons name="checkmark-circle" size={32} color="green" />
                  <Text className="text-green-700 font-bold mt-2">
                    تم رفع البطاقة
                  </Text>
                </View>
              ) : (
                <View className="items-center">
                  <Ionicons name="card-outline" size={32} color="gray" />
                  <Text className="text-gray-500 mt-2">صورة البطاقة</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={takePredefinedSelfie}
              className={`flex-1 ml-2 border-2 border-dashed ${faceImage ? "border-green-500 bg-green-50" : "border-gray-300 bg-gray-50"} rounded-xl p-4 items-center justify-center h-32`}
            >
              {faceImage ? (
                <View className="items-center">
                  <Ionicons name="checkmark-circle" size={32} color="green" />
                  <Text className="text-green-700 font-bold mt-2">
                    تم التقاط السيلفي
                  </Text>
                </View>
              ) : (
                <View className="items-center">
                  <Ionicons name="camera-outline" size={32} color="gray" />
                  <Text className="text-gray-500 mt-2">التقاط سيلفي</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          <Button
            title={loading ? "جاري التسجيل..." : "إنشاء الحساب"}
            onPress={handleRegister}
            className="mt-6"
            // disabled={loading} // Add disabled logic if Button supports it
          />
        </View>

        <TouchableOpacity
          className="mt-6 items-center"
          onPress={() => router.back()}
        >
          <Text className="text-gray-400">لديك حساب بالفعل؟ تسجيل الدخول</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}
