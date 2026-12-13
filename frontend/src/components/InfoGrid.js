import { StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "../theme";
import Card from "./Card";

const present = (item) => item && item.value !== undefined && item.value !== null && item.value !== "";

// Two-column label/value grid used on detail screens.
export default function InfoGrid({ items }) {
  return (
    <Card style={styles.grid}>
      {items.filter(present).map((item) => (
        <View key={item.label} style={styles.item}>
          <Text style={styles.label}>{item.label}</Text>
          <Text style={styles.value}>{String(item.value)}</Text>
        </View>
      ))}
    </Card>
  );
}

// Label on the left, value on the right ("Shared with CDC when you apply").
export function KeyValue({ items }) {
  return (
    <View style={styles.kv}>
      {items.map((item) => (
        <View key={item.label} style={styles.kvRow}>
          <Text style={styles.kvLabel}>{item.label}</Text>
          <Text style={styles.kvValue}>{item.value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 14 },
  item: { width: "50%", paddingRight: 12 },
  label: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.muted },
  value: { marginTop: 2, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21, color: colors.ink },
  kv: { marginTop: 4 },
  kvRow: { flexDirection: "row", justifyContent: "space-between", gap: 16, paddingVertical: 6 },
  kvLabel: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  kvValue: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.text, textAlign: "right" },
});
