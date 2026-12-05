# Hayat Care (`tiryaqgo-app`)

**Hayat Care** is a cross-platform healthcare services and medical supplies mobile application built with **Expo**, **React Native**, **Expo Router**, and **Firebase**.

## Features & Modules

- **Authentication & Onboarding (`app/(auth)`)**
  - Role-based registration for Patients, Healthcare Providers, Pharmacies, and Suppliers
  - Login and face verification flow

- **Patient Experience (`app/(patient)`)**
  - Browse healthcare services and provider profiles
  - Book and manage appointments
  - Order medical supplies with cart and checkout
  - Real-time order/service tracking (`react-native-maps`) and in-app chat

- **Healthcare Provider (`app/(provider)`)**
  - Manage tasks, services, and portfolio
  - Order medical supplies
  - Track earnings, wallet balance, and withdrawal history

- **Supplier Portal (`app/(supplier)`)**
  - Manage product inventory (single add & bulk upload)
  - Process and track incoming orders

## Tech Stack

- **Framework:** [Expo](https://expo.dev) (`~52.0.0`) & [React Native](https://reactnative.dev) (`0.76.9`)
- **Routing:** [Expo Router](https://docs.expo.dev/router/introduction/) (`~4.0.22`)
- **Language:** TypeScript (`~5.9.2`)
- **Backend & Services:** Firebase (Authentication, Cloud Firestore, Cloud Storage, Cloud Functions)
- **Maps & Media:** `react-native-maps`, `expo-image-picker`, `expo-notifications`, `expo-av`

## Project Structure

```text
├── app/                # Expo Router screens and layouts
│   ├── (auth)/         # Login, registration, and verification flows
│   ├── (patient)/      # Patient tabs, cart, checkout, tracking
│   ├── (provider)/     # Provider tabs, wallet, withdrawals, tasks
│   ├── (supplier)/     # Supplier products, bulk upload, orders
│   └── chat/           # Real-time messaging screens
├── src/
│   ├── components/     # Shared UI components
│   ├── constants/      # Theme colors and constants
│   ├── context/        # React Context providers (e.g., CartContext)
│   ├── lib/            # Firebase & notifications setup
│   └── services/       # Upload and API service helpers
├── assets/             # App icons, splash screens, and images
├── scripts/            # Utility and simulation scripts
├── app.json            # Expo configuration
└── eas.json            # EAS Build profiles (development, preview, production)
```

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS recommended)
- [Expo CLI](https://docs.expo.dev/get-started/installation/) / `npx expo`
- Android Studio / Xcode (for native emulators) or the **Expo Go** app

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/furryai160-tech/tiryaqgo-app.git
   cd tiryaqgo-app
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Start the development server:

   ```bash
   npx expo start
   ```

### Available Scripts

| Script | Description |
| :--- | :--- |
| `npm start` | Start the Expo development server |
| `npm run android` | Launch on Android emulator/device |
| `npm run ios` | Launch on iOS simulator/device |
| `npm run web` | Launch the web version |
| `npm run lint` | Run Expo ESLint checks |

## Building with EAS

Build profiles are configured in `eas.json`:

```bash
# Preview APK build
eas build --profile preview --platform android

# Production build
eas build --profile production
```
