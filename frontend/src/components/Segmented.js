import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "../theme";

// Pill-style tab switcher ("Referrals · 6 | My openings · 2", opening type picker).
export default function Segmented({ options, value, onChange, dark = false, accessibilityLabel }) {
  return (
    <View style={[styles.wrap, dark && styles.wrapDark]} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
      {options.map((o) => {
        const active = value === o.value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.item, active && styles.itemActive]}
          >
            <Text
              style={[styles.text, dark && styles.textDark, active && styles.textActive]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", gap: 4, padding: 4, backgroundColor: colors.segmented, borderRadius: radius.sm },
  wrapDark: { backgroundColor: "rgba(255, 255, 255, 0.1)" },
  item: { flex: 1, minHeight: 38, paddingHorizontal: 8, alignItems: "center", justifyContent: "center", borderRadius: 8 },
  itemActive: {
    backgroundColor: colors.surface,
    shadowColor: "#0F172A",
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  text: { fontFamily: fonts.semibold, fontSize: 14, color: colors.muted },
  textDark: { color: "rgba(255, 255, 255, 0.75)" },
  textActive: { color: colors.ink },
});
