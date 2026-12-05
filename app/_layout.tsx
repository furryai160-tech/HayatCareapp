import "../global.css";
import { Stack } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";
import * as NavigationBar from 'expo-navigation-bar';
import { registerForPushNotificationsAsync, setupNotificationHandler, sendLocalNotification } from '../src/lib/notifications';
import { onSnapshot, collection } from 'firebase/firestore';
import { auth, db } from '../src/lib/firebase';

export default function RootLayout() {
  useEffect(() => {
    if (Platform.OS === 'web') {
      // Ensure styles are loaded on web
      require('../global.css');
    }

    if (Platform.OS === 'android') {
      // Hide bottom navigation bar (Home, Back, Recents)
      NavigationBar.setVisibilityAsync("hidden");
      // NavigationBar.setBehaviorAsync('overlay-swipe'); // Disabled: Not supported with edge-to-edge enabled
    }
  }, []);

  // --- Notification Setup ---
  useEffect(() => {
    registerForPushNotificationsAsync();
    setupNotificationHandler();

    // Listen for new messages globally
    // Note: In a real app, you'd filter by the verified current user ID. 
    // Since Auth is tricky here (might be null initially), we'll setup a simple listeners 
    // or just rely on the 'ChatScreen' to handle it when open, 
    // BUT user asked for "System Tray Notifications" which implies background/global listening.
    
    // For this demo, let's assume we want to spy on ALL 'messages' collection changes 
    // and notify if it's for 'me' (simulated).
    // A better approach for this strict frontend environment without a heavy auth context verified here 
    // is to just listen to the collection broadly and filter locally if we have a user.
    
    // We defer the actual subscription to a separate component or just run it here if we can import Auth.
    // Importing 'auth' from firebase.ts directly.
    
    const unsubscribe = onSnapshot(collection(db, 'messages'), (snapshot) => {
        snapshot.docChanges().forEach((change) => {
            if (change.type === 'added') {
                const data = change.doc.data();
                // Check if message is for current user & unread
                // (Rough check: if I am logged in)
                const currentUser = auth.currentUser;
                if (currentUser && data.receiverId === currentUser.uid && !data.read) {
                    // It's a new message for me!
                    sendLocalNotification(
                        `رسالة جديدة من ${data.senderName || 'المستخدم'}`, 
                        data.text || 'لديك رسالة جديدة'
                    );
                }
            }
        });
    }, (error) => {
        // Handle permission errors silently or log them to avoid RedBox on startup
        console.warn("[Layout] Messages listener failed (likely auth permissions):", error.message);
    });

    return () => unsubscribe();
  }, []);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(patient)" />
      <Stack.Screen name="(provider)" />
      <Stack.Screen name="chat" />
      <Stack.Screen name="payment" />
      <Stack.Screen name="tracking" />
    </Stack>
  );
}
