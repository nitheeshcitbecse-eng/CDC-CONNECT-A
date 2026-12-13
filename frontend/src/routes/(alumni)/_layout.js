import { Stack } from "expo-router";
import RoleGate from "../../layouts/RoleGate";
import { colors } from "../../theme";

// Tabs at the bottom of the stack; detail and form screens are pushed over them
// (with a back button and no tab bar).
export const unstable_settings = { initialRouteName: "(tabs)" };

export default function AlumniLayout() {
  return (
    <RoleGate role="alumni">
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="openings/index" />
        <Stack.Screen name="openings/[id]" />
        <Stack.Screen name="referrals/new" />
        <Stack.Screen name="referrals/[id]/edit" />
      </Stack>
    </RoleGate>
  );
}
