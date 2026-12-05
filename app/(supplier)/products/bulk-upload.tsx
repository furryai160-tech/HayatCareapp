import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, ActivityIndicator, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { CloudArrowUpIcon, DocumentTextIcon, CheckCircleIcon, XCircleIcon } from 'react-native-heroicons/outline';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as XLSX from 'xlsx';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../../../src/lib/firebase';

export default function BulkUploadScreen() {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [previewData, setPreviewData] = useState<any[]>([]);

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv'],
        copyToCacheDirectory: true
      });

      if (result.canceled) return;

      setProcessing(true);
      const file = result.assets[0];
      
      // Read file content
      const base64 = await FileSystem.readAsStringAsync(file.uri, {
        encoding: FileSystem.EncodingType.Base64
      });

      // Parse Workbook
      const workbook = XLSX.read(base64, { type: 'base64' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(sheet);

      await analyzeAndEnrichData(data);

    } catch (error) {
      console.error("File parsing error:", error);
      Alert.alert('خطأ', 'فشل قراءة الملف. تأكد من أن الملف بصيغة Excel صحيحة.');
    } finally {
      setProcessing(false);
    }
  };

  const analyzeAndEnrichData = async (rawData: any[]) => {
    // Simulate "AI Analysis"
    // 1. Identify columns (fuzzy match)
    // 2. Fetch images based on Medicine Name
    
    const enriched = rawData.map((row: any, index) => {
      // Try to find Name, Price, Stock in various common column headers
      const name = row['Name'] || row['name'] || row['Item'] || row['اسم المنتج'] || row['الاسم'] || `Product ${index + 1}`;
      const price = row['Price'] || row['price'] || row['Cost'] || row['السعر'] || 0;
      const stock = row['Stock'] || row['stock'] || row['Quantity'] || row['الكمية'] || row['العدد'] || 0;
      const description = row['Description'] || row['description'] || row['الوصف'] || '';

      // "AI" Image Fetcher Simulation
      // In a real app, this would call a Cloud Function with Google Custom Search API
      // Here we use a dynamic placeholder service that generates images based on keywords
      const aiImage = `https://loremflickr.com/320/240/medicine,${encodeURIComponent(name.split(' ')[0])}?random=${Math.random()}`;

      return {
        id: index,
        name,
        price: Number(price),
        stock: Number(stock),
        description,
        type: 'medicine', // Default to medicine for pharmacy
        imageUrl: aiImage,
        status: 'ready'
      };
    });

    setPreviewData(enriched);
  };

  const handleUpload = async () => {
    if (previewData.length === 0) return;

    setUploading(true);
    let successCount = 0;
    
    try {
      const promises = previewData.map(async (item) => {
         try {
             await addDoc(collection(db, 'products'), {
                name: item.name,
                price: item.price,
                stock: item.stock,
                description: item.description || 'تم الاستيراد بواسطة الذكاء الاصطناعي',
                type: 'medicine',
                imageUrl: item.imageUrl,
                supplierId: auth.currentUser?.uid,
                supplierName: auth.currentUser?.displayName || 'صيدلية',
                isActive: true,
                createdAt: serverTimestamp(),
                subtype: 'imported' 
             });
             successCount++;
         } catch (e) {
             console.error(`Failed to upload ${item.name}`, e);
         }
      });

      await Promise.all(promises);

      Alert.alert(
        'تم الاستيراد بنجاح',
        `تم إضافة ${successCount} منتج إلى المخزون.`,
        [{ text: 'تم', onPress: () => router.back() }]
      );

    } catch (error) {
      Alert.alert('خطأ', 'حدث خطأ أثناء حفظ البيانات');
    } finally {
      setUploading(false);
    }
  };

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="dark" />
      
      <View className="p-6 pt-12 border-b border-gray-100 bg-white">
          <Text className="text-2xl font-bold text-gray-800 text-center">استيراد المنتجات بالذكاء الاصطناعي</Text>
          <Text className="text-gray-500 text-center mt-2">ارفع ملف Excel وسيقوم النظام بتحليله وجلب صور الأدوية تلقائياً</Text>
      </View>

      <ScrollView className="flex-1 p-6 bg-gray-50">
          
          {previewData.length === 0 ? (
              <View className="items-center justify-center mt-10">
                  <TouchableOpacity 
                    onPress={pickDocument}
                    className="w-full bg-white border-2 border-dashed border-teal-300 rounded-2xl p-10 items-center justify-center"
                  >
                      {processing ? (
                          <ActivityIndicator size="large" color="#0d9488" />
                      ) : (
                          <>
                            <CloudArrowUpIcon size={64} color="#0d9488" />
                            <Text className="text-lg font-bold text-gray-700 mt-4">اضغط لرفع ملف Excel</Text>
                            <Text className="text-gray-400 text-center mt-2 text-xs">يدعم الصيغ: .xlsx, .csv</Text>
                            <Text className="text-gray-400 text-center mt-1 text-xs">الأعمدة المطلوبة: Name, Price, Stock</Text>
                          </>
                      )}
                  </TouchableOpacity>
              </View>
          ) : (
              <View>
                  <View className="flex-row justify-between items-center mb-4">
                      <Text className="font-bold text-gray-700">معاينة ({previewData.length} منتج)</Text>
                      <TouchableOpacity onPress={() => setPreviewData([])} disabled={uploading}>
                          <Text className="text-red-500">إلغاء</Text>
                      </TouchableOpacity>
                  </View>

                  {previewData.map((item, index) => (
                      <View key={index} className="bg-white p-3 rounded-xl mb-3 flex-row-reverse items-center shadow-sm">
                          <Image 
                            source={{ uri: item.imageUrl }} 
                            className="w-16 h-16 rounded-lg bg-gray-100 ml-3" 
                            resizeMode="cover"
                          />
                          <View className="flex-1 items-end">
                              <Text className="font-bold text-gray-800 text-right">{item.name}</Text>
                              <Text className="text-teal-600 text-xs mt-1">{item.price} ج.م | مخزون: {item.stock}</Text>
                              <Text className="text-gray-400 text-[10px] mt-1">تم التعرف عليه وتحديد الصورة</Text>
                          </View>
                          <CheckCircleIcon size={20} color="#0d9488" />
                      </View>
                  ))}
              </View>
          )}

      </ScrollView>

      {previewData.length > 0 && (
          <View className="p-6 bg-white border-t border-gray-100 shadow-lg">
              <TouchableOpacity 
                onPress={handleUpload}
                disabled={uploading}
                className={`bg-teal-600 py-4 rounded-xl items-center ${uploading ? 'opacity-70' : ''}`}
              >
                  {uploading ? (
                      <ActivityIndicator color="white" />
                  ) : (
                      <Text className="text-white font-bold text-lg">تأكيد وإضافة للمخزون</Text>
                  )}
              </TouchableOpacity>
          </View>
      )}

    </View>
  );
}
