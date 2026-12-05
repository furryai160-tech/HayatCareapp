import { withLayoutContext } from 'expo-router';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { HomeIcon, CalendarIcon, ChatBubbleOvalLeftEllipsisIcon, UserIcon } from 'react-native-heroicons/outline';
import { HomeIcon as HomeSolid, CalendarIcon as CalendarSolid, ChatBubbleOvalLeftEllipsisIcon as ChatSolid, UserIcon as UserSolid } from 'react-native-heroicons/solid';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View } from 'react-native';

const { Navigator } = createMaterialTopTabNavigator();
const MaterialTopTabs = withLayoutContext(Navigator);

export default function PatientLayout() {
  const insets = useSafeAreaInsets();

  return (
    <MaterialTopTabs
      tabBarPosition="bottom"
      screenOptions={{
        tabBarActiveTintColor: '#0d9488',
        tabBarInactiveTintColor: '#9ca3af',
        tabBarStyle: {
          borderTopWidth: 1,
          borderColor: '#f3f4f6',
          backgroundColor: 'white',
          paddingBottom: insets.bottom, // Handle safe area
          height: 60 + insets.bottom,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarIndicatorStyle: {
           backgroundColor: '#0d9488',
           height: 3,
           top: 0
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: 'bold',
          textTransform: 'none'
        },
        tabBarShowIcon: true,
        swipeEnabled: true,
      }}
    >
      <MaterialTopTabs.Screen
        name="home"
        options={{
          title: 'الرئيسية',
          tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => 
            focused ? <HomeSolid color={color} size={24} /> : <HomeIcon color={color} size={24} />,
        }}
      />
      
      <MaterialTopTabs.Screen
        name="appointments"
        options={{
          title: 'مواعيدي',
          tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => 
            focused ? <CalendarSolid color={color} size={24} /> : <CalendarIcon color={color} size={24} />,
        }}
      />

       <MaterialTopTabs.Screen
        name="chats"
        options={{
          title: 'المحادثات',
          tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => 
            focused ? <ChatSolid color={color} size={24} /> : <ChatBubbleOvalLeftEllipsisIcon color={color} size={24} />,
        }}
      />

      <MaterialTopTabs.Screen
        name="profile"
        options={{
          title: 'حسابي',
          tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => 
            focused ? <UserSolid color={color} size={24} /> : <UserIcon color={color} size={24} />,
        }}
      />
    </MaterialTopTabs>
  );
}
