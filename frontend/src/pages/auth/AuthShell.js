import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Logo from "../../components/Logo";
import { t } from "../../utils/strings";
import { colors, fonts, radius } from "../../theme";

const COLLEGE = process.env.EXPO_PUBLIC_COLLEGE_NAME || "Chennai Institute of Technology";

// Blue rounded hero with the logo, then the form, then a footer notice (web: .auth).
export default function AuthShell({ compact = false, children, foot }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.hero, compact && styles.heroCompact, { paddingTop: insets.top + (compact ? 16 : 24) }]}>
          <View style={styles.heroTop}>
            <View style={styles.brand}>
              <View style={styles.logoRing}>
                <Logo size={34} />
              </View>
              <Text style={styles.brandText}>{t("common.appName")}</Text>
            </View>
          </View>
          {!compact && (
            <Text style={styles.heroTitle} accessibilityRole="header">
              {t("auth.heroTitle")}
            </Text>
          )}
          <Text style={styles.heroSub}>{t("auth.heroSub", { college: COLLEGE })}</Text>
        </View>
        <View style={styles.form}>{children}</View>
        {foot ? <View style={styles.foot}>{foot}</View> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export const authStyles = StyleSheet.create({
  heading: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28, color: colors.ink },
  sub: { marginTop: 2, fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.muted },
  links: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 12 },
  linksCenter: { alignItems: "center", gap: 14 },
  formError: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.danger },
  row: { flexDirection: "row", gap: 12 },
  half: { flex: 1 },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1 },
  hero: {
    gap: 10,
    paddingHorizontal: 24,
    paddingBottom: 28,
    backgroundColor: colors.primary,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  heroCompact: { paddingBottom: 20 },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoRing: { borderWidth: 2, borderColor: "rgba(255,255,255,0.35)", borderRadius: 11 },
  brandText: { fontFamily: fonts.heading, fontSize: 20, color: colors.white },
  heroTitle: { fontFamily: fonts.heading, fontSize: 26, lineHeight: 31, color: colors.white, marginTop: 4 },
  heroSub: { fontFamily: fonts.regular, fontSize: 13, color: "rgba(255,255,255,0.8)" },
  form: { gap: 14, padding: 24 },
  foot: { marginTop: "auto", paddingHorizontal: 24 },
});
