import { X } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "../theme";
import { addSkills } from "../utils/shortlist";
import { t } from "../utils/strings";
import { Input } from "./FormFields";

// Chip input for an opening's required skills: Enter (or a comma) adds a chip, × removes it.
// A skill typed but not yet added is added when the field loses focus, so it is never lost.
export default function SkillInput({ label, hint, error, placeholder, value = [], onChange }) {
  const [draft, setDraft] = useState("");

  const commit = () => {
    if (!draft.trim()) return;
    const next = addSkills(value, draft);
    if (next !== value) onChange(next);
    setDraft("");
  };

  const onChangeText = (text) => {
    if (text.includes(",")) {
      const next = addSkills(value, text);
      if (next !== value) onChange(next);
      setDraft("");
    } else {
      setDraft(text);
    }
  };

  return (
    <View style={styles.wrap}>
      <Input
        label={label}
        hint={hint}
        error={error}
        placeholder={placeholder}
        value={draft}
        onChangeText={onChangeText}
        onSubmitEditing={commit}
        onBlur={commit}
        submitBehavior="submit"
        returnKeyType="done"
        autoCorrect={false}
        maxLength={60}
      />
      {value.length ? (
        <View style={styles.chips}>
          {value.map((skill) => (
            <View key={skill} style={styles.chip}>
              <Text style={styles.chipText}>{skill}</Text>
              <Pressable
                onPress={() => onChange(value.filter((s) => s !== skill))}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t("openingForm.removeSkill", { skill })}
                style={({ pressed }) => [styles.remove, pressed && styles.removePressed]}
              >
                <X size={14} color={colors.primary} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 32,
    paddingLeft: 12,
    paddingRight: 6,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
  },
  chipText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.primary },
  remove: { width: 22, height: 22, alignItems: "center", justifyContent: "center", borderRadius: radius.pill },
  removePressed: { backgroundColor: colors.surface },
});
