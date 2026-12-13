import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "../theme";
import { textStyles } from "./AppText";

export function Chip({ label, active, onPress, small = false, dark = false }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.chip,
        small && styles.chipSm,
        active && styles.chipActive,
        dark && !active && styles.chipDark,
        pressed && !active && { backgroundColor: colors.surfaceAlt },
      ]}
    >
      <Text style={[styles.text, small && styles.textSm, active && styles.textActive]}>{label}</Text>
    </Pressable>
  );
}

// Multi-select chips (eligible branches, graduating batches).
// options: values, or { value, label } objects.
export default function ChipSelect({ label, options, value = [], onChange, error }) {
  const toggle = (optionValue) => {
    const next = value.includes(optionValue) ? value.filter((v) => v !== optionValue) : [...value, optionValue];
    onChange(next);
  };
  return (
    <View style={styles.field} accessibilityLabel={label}>
      {label ? <Text style={textStyles.fieldLabel}>{label}</Text> : null}
      <View style={styles.chips}>
        {options.map((option) => {
          const optionValue = typeof option === "object" ? option.value : option;
          const optionLabel = typeof option === "object" ? option.label : String(option);
          return (
            <Chip key={String(optionValue)} label={optionLabel} active={value.includes(optionValue)} onPress={() => toggle(optionValue)} />
          );
        })}
      </View>
      {error ? <Text style={textStyles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
  },
  chipSm: { minHeight: 30, paddingHorizontal: 10 },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipDark: {},
  text: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  textSm: { fontSize: 13 },
  textActive: { color: colors.white },
});
