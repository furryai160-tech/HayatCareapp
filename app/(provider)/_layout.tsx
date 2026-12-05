import { Stack } from 'expo-router';
import { CartProvider } from '../../src/context/CartContext';

export default function ProviderLayout() {
  return (
    <CartProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen 
          name="portfolio" 
          options={{ 
            presentation: 'modal',
            headerShown: false 
          }} 
        />
        <Stack.Screen name="supplies" />
        <Stack.Screen name="cart" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="checkout" />
      </Stack>
    </CartProvider>
  );
}
