import { Stack } from "expo-router";
import RoleGate from "../../layouts/RoleGate";
import { colors } from "../../theme";

export const unstable_settings = { initialRouteName: "(tabs)" };

export default function CdcLayout() {
  return (
    <RoleGate role="cdc">
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="referrals/[id]" />
        <Stack.Screen name="openings/new" />
        <Stack.Screen name="openings/[id]/applicants" />
        <Stack.Screen name="openings/[id]/shortlist" />
        <Stack.Screen name="openings/[id]/edit" />
        <Stack.Screen name="profile" />
      </Stack>
    </RoleGate>
  );
}
