import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, layout } from "../theme";

// Bottom tab bar styled like the web app's mobile nav.
export function useTabScreenOptions() {
  const insets = useSafeAreaInsets();
  return {
    headerShown: false,
    tabBarActiveTintColor: colors.primary,
    tabBarInactiveTintColor: colors.muted,
    tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 12 },
    tabBarStyle: {
      height: layout.tabBarHeight + insets.bottom,
      paddingTop: 6,
      paddingBottom: Math.max(insets.bottom, 8),
      backgroundColor: colors.surface,
      borderTopColor: colors.border,
      borderTopWidth: 1,
    },
    sceneStyle: { backgroundColor: colors.background },
  };
}
