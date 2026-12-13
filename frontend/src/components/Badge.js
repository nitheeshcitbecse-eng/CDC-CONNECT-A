import { StyleSheet, Text, View } from "react-native";
import { fonts, radius, tones } from "../theme";

// Small tag: opening type (upper), referral status, account status.
export default function Badge({ tone = "blue", upper = false, children, style }) {
  const t = tones[tone] || tones.blue;
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: t.bg, borderRadius: tone === "green" ? radius.pill : radius.xs },
        style,
      ]}
    >
      <Text style={[styles.text, { color: t.fg }, upper && styles.upper]} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 3 },
  text: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16 },
  upper: { textTransform: "uppercase", letterSpacing: 0.5 },
});
