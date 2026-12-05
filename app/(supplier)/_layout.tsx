import { Tabs } from 'expo-router';
import { HomeIcon, ArchiveBoxIcon, ShoppingBagIcon, UserIcon } from 'react-native-heroicons/outline';

export default function SupplierLayout() {
  return (
    <Tabs screenOptions={{
      tabBarActiveTintColor: '#0d9488',
      tabBarInactiveTintColor: 'gray',
      headerShown: false,
    }}>
      <Tabs.Screen 
        name="home" 
        options={{
          title: 'الرئيسية',
          tabBarIcon: ({ color }) => <HomeIcon color={color} size={24} />
        }} 
      />
      <Tabs.Screen 
        name="products" 
        options={{
          title: 'منتجاتي',
          tabBarIcon: ({ color }) => <ArchiveBoxIcon color={color} size={24} />
        }} 
      />
       <Tabs.Screen 
        name="orders" 
        options={{
          title: 'الطلبات',
          tabBarIcon: ({ color }) => <ShoppingBagIcon color={color} size={24} />
        }} 
      />
      <Tabs.Screen 
        name="profile" 
        options={{
          title: 'حسابي',
          tabBarIcon: ({ color }) => <UserIcon color={color} size={24} />
        }} 
      />
    </Tabs>
  );
}
