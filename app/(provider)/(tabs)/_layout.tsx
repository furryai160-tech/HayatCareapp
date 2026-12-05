import { withLayoutContext } from 'expo-router';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { HomeIcon, ClipboardDocumentListIcon, ChartBarIcon, UserIcon, ChatBubbleLeftRightIcon, BriefcaseIcon } from 'react-native-heroicons/outline';
import { HomeIcon as HomeSolid, ClipboardDocumentListIcon as ClipSolid, ChartBarIcon as ChartSolid, UserIcon as UserSolid, ChatBubbleLeftRightIcon as ChatBubbleLeftRightIconSolid, BriefcaseIcon as BriefcaseSolid } from 'react-native-heroicons/solid';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { Navigator } = createMaterialTopTabNavigator();
const MaterialTopTabs = withLayoutContext(Navigator);

export default function ProviderLayout() {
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
          paddingBottom: insets.bottom, 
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
          title: 'الطلبات',
          tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => 
            focused ? <HomeSolid color={color} size={24} /> : <HomeIcon color={color} size={24} />,
        }}
      />

      <MaterialTopTabs.Screen
        name="chats"
        options={{
          title: 'المحادثات',
          tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => 
            focused ? <ChatBubbleLeftRightIconSolid color={color} size={24} /> : <ChatBubbleLeftRightIcon color={color} size={24} />,
        }}
      />
      
      <MaterialTopTabs.Screen
        name="services"
        options={{
          title: 'خدماتي',
          tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => 
            focused ? <BriefcaseSolid color={color} size={24} /> : <BriefcaseIcon color={color} size={24} />,
        }}
      />
      
      <MaterialTopTabs.Screen
        name="tasks"
        options={{
          title: 'مهامي',
          tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => 
            focused ? <ClipSolid color={color} size={24} /> : <ClipboardDocumentListIcon color={color} size={24} />,
        }}
      />

       <MaterialTopTabs.Screen
        name="earnings"
        options={{
          title: 'أرباحي',
          tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => 
            focused ? <ChartSolid color={color} size={24} /> : <ChartBarIcon color={color} size={24} />,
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
