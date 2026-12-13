import { Pressable, StyleSheet, View } from "react-native";
import { colors, radius, shadow } from "../theme";

// White rounded card. With onPress it becomes tappable (card--tap on the web).
export default function Card({ children, onPress, style, padded = true, accessibilityLabel }) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.card, padded && styles.padded, pressed && styles.pressed, style]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, padded && styles.padded, style]}>{children}</View>;
}

export function CardRow({ children, style, top = false }) {
  return <View style={[styles.row, top && { alignItems: "flex-start" }, style]}>{children}</View>;
}

export function CardActions({ children, wrap = false, style }) {
  return <View style={[wrap ? styles.actionsWrap : styles.actions, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    ...shadow.card,
  },
  padded: { padding: 16 },
  pressed: { borderColor: "#C7D2FE", backgroundColor: "#FBFCFF" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  actions: { flexDirection: "row", gap: 10, marginTop: 14 },
  actionsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
});
