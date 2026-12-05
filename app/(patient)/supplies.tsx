import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, TextInput, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { MagnifyingGlassIcon, ChevronRightIcon, BeakerIcon, ArchiveBoxIcon, ShoppingCartIcon } from 'react-native-heroicons/outline';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../src/lib/firebase';
import { useCart } from '../../src/context/CartContext';

const CATEGORIES = [
  { id: 'device', name: 'أجهزة طبية', icon: ArchiveBoxIcon, color: 'bg-blue-100' },
  { id: 'supply', name: 'مستلزمات طبية', icon: BeakerIcon, color: 'bg-green-100' },
  { id: 'medicine', name: 'أدوية', icon: ArchiveBoxIcon, color: 'bg-red-100' },
];

export default function MedicalSuppliesScreen() {
  const router = useRouter();
  const { addToCart, itemCount } = useCart();
  const [selectedCategory, setSelectedCategory] = useState<string>('device');
  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Fetch Products
  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      try {
        const q = query(collection(db, 'products'), where('type', '==', selectedCategory));
        const snapshot = await getDocs(q);
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setProducts(data);
      } catch (error) {
        console.error("Error fetching products:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, [selectedCategory]);

  const filteredProducts = products.filter(p => 
    p.name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <View className="flex-1 bg-gray-50">
      <StatusBar style="dark" />
      
      {/* HEADER */}
      <View className="bg-white px-6 pt-14 pb-4 shadow-sm z-10">
        <View className="flex-row items-center justify-between mb-4">
            <TouchableOpacity onPress={() => router.back()} className="p-2 bg-gray-100 rounded-full">
                <ChevronRightIcon size={24} color="#374151" />
            </TouchableOpacity>
            
            <Text className="text-xl font-bold text-gray-800">المستلزمات الطبية</Text>
            
            <TouchableOpacity onPress={() => router.push('/(patient)/cart')} className="relative p-2 bg-teal-50 rounded-full">
                <ShoppingCartIcon size={24} color="#0f766e" />
                {itemCount > 0 && (
                    <View className="absolute -top-1 -right-1 bg-red-500 w-5 h-5 rounded-full justify-center items-center border-2 border-white">
                        <Text className="text-white text-[10px] font-bold">{itemCount}</Text>
                    </View>
                )}
            </TouchableOpacity>
        </View>

        <View className="bg-gray-100 rounded-xl px-4 py-3 flex-row items-center">
             <TextInput 
                className="flex-1 text-right text-gray-700 mr-2"
                placeholder="ابحث عن جهاز أو مستلزمات..."
                value={searchQuery}
                onChangeText={setSearchQuery}
             />
             <MagnifyingGlassIcon size={20} color="#9ca3af" />
        </View>
      </View>

      <ScrollView className="flex-1 p-6">
        
        {/* TABS */}
        <View className="flex-row mb-6 bg-white p-1 rounded-xl">
             {CATEGORIES.map(cat => (
                 <TouchableOpacity 
                    key={cat.id}
                    onPress={() => setSelectedCategory(cat.id)}
                    className={`flex-1 py-3 rounded-lg flex-row justify-center items-center gap-2 ${selectedCategory === cat.id ? 'bg-teal-600' : 'bg-transparent'}`}
                 >
                     <cat.icon size={20} color={selectedCategory === cat.id ? 'white' : 'gray'} />
                     <Text className={`font-bold ${selectedCategory === cat.id ? 'text-white' : 'text-gray-500'}`}>
                         {cat.name}
                     </Text>
                 </TouchableOpacity>
             ))}
        </View>

        {/* LOADING & EMPTY STATES */}
        {loading ? (
             <ActivityIndicator size="large" color="#0d9488" className="mt-10" />
        ) : filteredProducts.length === 0 ? (
             <View className="items-center mt-10">
                 <ArchiveBoxIcon size={64} color="#d1d5db" />
                 <Text className="text-gray-400 mt-4">لا توجد منتجات متاحة حالياً</Text>
             </View>
        ) : (
            /* PRODUCTS GRID */
            <View className="flex-row flex-wrap justify-between">
                {filteredProducts.map(product => (
                    <TouchableOpacity key={product.id} className="w-[48%] bg-white p-4 rounded-xl shadow-sm mb-4">
                        <Image 
                            source={{ uri: product.imageUrl || `https://ui-avatars.com/api/?name=${product.name}&background=random` }} 
                            className="w-full h-32 rounded-lg bg-gray-100 mb-3" 
                            resizeMode="cover" 
                        />
                        <Text className="text-right font-bold text-gray-800 mb-1" numberOfLines={2}>{product.name}</Text>
                        {product.supplierName && (
                            <Text className="text-right text-gray-400 text-xs mb-1">بواسطة: {product.supplierName}</Text>
                        )}
                        <Text className="text-right text-teal-600 font-bold mb-3">{product.price > 0 ? `${product.price} ج.م` : 'تواصل للسعر'}</Text>
                        
                        <TouchableOpacity 
                            className="bg-gray-100 py-2 rounded-lg flex-row justify-center items-center active:bg-teal-100"
                            onPress={() => addToCart({
                                id: product.id,
                                name: product.name,
                                price: product.price,
                                image: product.imageUrl,
                                type: product.type,
                                quantity: 1
                            })}
                        >
                            <ShoppingCartIcon size={16} color="#374151" />
                            <Text className="ml-2 font-bold text-gray-700">إضافة</Text>
                        </TouchableOpacity>
                    </TouchableOpacity>
                ))}
            </View>
        )}

      </ScrollView>
    </View>
  );
}
