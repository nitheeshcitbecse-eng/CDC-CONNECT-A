import { Tabs } from "expo-router";
import { Briefcase, Inbox, Users } from "lucide-react-native";
import { t } from "../../../utils/strings";
import { useTabScreenOptions } from "../../../layouts/tabOptions";

export const unstable_settings = { initialRouteName: "index" };

export default function CdcTabs() {
  const screenOptions = useTabScreenOptions();
  return (
    <Tabs screenOptions={screenOptions}>
      <Tabs.Screen name="index" options={{ title: t("nav.referrals"), tabBarIcon: ({ color }) => <Inbox size={22} color={color} /> }} />
      <Tabs.Screen name="openings" options={{ title: t("nav.openings"), tabBarIcon: ({ color }) => <Briefcase size={22} color={color} /> }} />
      <Tabs.Screen name="alumni" options={{ title: t("nav.alumni"), tabBarIcon: ({ color }) => <Users size={22} color={color} /> }} />
    </Tabs>
  );
}
