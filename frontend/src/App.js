// Per-weight imports: the package index would bundle every weight of both families.
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { SpaceGrotesk_600SemiBold } from "@expo-google-fonts/space-grotesk/600SemiBold";
import { SpaceGrotesk_700Bold } from "@expo-google-fonts/space-grotesk/700Bold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, homeFor, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { colors } from "./theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });

  return (
    <SafeAreaProvider>
      <ToastProvider>
        <AuthProvider>
          <RootNavigator ready={fontsLoaded || Boolean(fontError)} />
        </AuthProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}

// Role guards: each group only exists for the matching session. When the session changes
// (sign in, sign out, account rejected) the guards swap groups and the user lands on the
// right home, so screens never navigate by hand after login or logout.
function RootNavigator({ ready }) {
  const { user, booting } = useAuth();
  const role = user?.role;
  // Where a blocked route sends you: your own home, or sign in.
  const fallback = user ? homeFor(user) : "/login";

  useEffect(() => {
    if (ready && !booting) SplashScreen.hideAsync().catch(() => {});
  }, [ready, booting]);

  // Keep the splash screen up until fonts and the stored session are loaded.
  if (!ready || booting) return null;

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: "slide_from_right",
        }}
      >
        <Stack.Protected guard={role === "alumni"} redirectTo={fallback}>
          <Stack.Screen name="(alumni)" />
        </Stack.Protected>
        <Stack.Protected guard={role === "cdc"} redirectTo={fallback}>
          <Stack.Screen name="cdc" />
        </Stack.Protected>
        <Stack.Protected guard={!user} redirectTo={fallback}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Screen name="index" />
        <Stack.Screen name="+not-found" />
      </Stack>
    </>
  );
}
