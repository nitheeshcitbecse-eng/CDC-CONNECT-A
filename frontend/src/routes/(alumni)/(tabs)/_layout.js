import { router, Tabs } from "expo-router";
import { House, List, SquarePlus, User } from "lucide-react-native";
import { t } from "../../../utils/strings";
import { useTabScreenOptions } from "../../../layouts/tabOptions";

export const unstable_settings = { initialRouteName: "home" };

export default function AlumniTabs() {
  const screenOptions = useTabScreenOptions();
  return (
    <Tabs screenOptions={screenOptions}>
      <Tabs.Screen name="home" options={{ title: t("nav.home"), tabBarIcon: ({ color }) => <House size={22} color={color} /> }} />
      <Tabs.Screen
        name="post"
        options={{ title: t("nav.post"), tabBarIcon: ({ color }) => <SquarePlus size={22} color={color} /> }}
        listeners={{
          // "Post" opens the referral form as a pushed screen, like the web app's focus route.
          tabPress: (event) => {
            event.preventDefault();
            router.push("/referrals/new");
          },
        }}
      />
      <Tabs.Screen name="my-posts" options={{ title: t("nav.myPosts"), tabBarIcon: ({ color }) => <List size={22} color={color} /> }} />
      <Tabs.Screen name="profile" options={{ title: t("nav.profile"), tabBarIcon: ({ color }) => <User size={22} color={color} /> }} />
    </Tabs>
  );
}
