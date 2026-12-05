import { Stack } from 'expo-router';
import { CartProvider } from '../../src/context/CartContext';

export default function PatientLayout() {
  return (
    <CartProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="supplies" />
        <Stack.Screen name="cart" options={{ presentation: 'modal', headerShown: false }} />
      </Stack>
    </CartProvider>
  );
}
