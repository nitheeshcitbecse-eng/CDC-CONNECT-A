import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { CalendarDays, Check, ChevronDown, X } from "lucide-react-native";
import { forwardRef, useState } from "react";
import { FlatList, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { t } from "../utils/strings";
import { colors, fonts, radius } from "../theme";
import { formatDate, parseDate, toISODate } from "../utils/format";
import { textStyles } from "./AppText";

// Label + control + inline error (or hint).
export function Field({ label, error, hint, children, style }) {
  return (
    <View style={[styles.field, style]}>
      {label ? <Text style={textStyles.fieldLabel}>{label}</Text> : null}
      {children}
      {error ? (
        <Text style={textStyles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

export const Input = forwardRef(function Input(
  { label, error, hint, style, inputStyle, multiline, dark, onFocus, onBlur, ...props },
  ref,
) {
  const [focused, setFocused] = useState(false);
  return (
    <Field label={label} error={error} hint={hint} style={style}>
      <TextInput
        ref={ref}
        placeholderTextColor={dark ? "rgba(255,255,255,0.6)" : "#94A3B8"}
        accessibilityLabel={label}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        {...props}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          multiline && styles.textarea,
          dark && styles.inputDark,
          focused && !dark && styles.inputFocused,
          error && styles.inputError,
          inputStyle,
        ]}
      />
    </Field>
  );
});

export const TextArea = forwardRef(function TextArea({ rows = 4, ...props }, ref) {
  return <Input ref={ref} multiline inputStyle={{ minHeight: Math.max(96, rows * 22 + 20) }} {...props} />;
});

// A pressable box that looks like an input (used by Select and DateField).
function FieldButton({ label, display, placeholder, error, onPress, icon: Icon, accessibilityHint }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [styles.input, styles.fieldButton, error && styles.inputError, pressed && styles.inputFocused]}
    >
      <Text style={[styles.fieldButtonText, !display && styles.placeholder]} numberOfLines={1}>
        {display || placeholder}
      </Text>
      <Icon size={18} color={colors.muted} />
    </Pressable>
  );
}

// Single choice from a bottom sheet. options: [{ value, label }]
export function Select({ label, value, options, onChange, placeholder, error, hint, style }) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => String(o.value) === String(value));

  return (
    <Field label={label} error={error} hint={hint} style={style}>
      <FieldButton
        label={label}
        display={selected?.label}
        placeholder={placeholder || t("common.select")}
        error={error}
        icon={ChevronDown}
        onPress={() => setOpen(true)}
      />
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel={t("common.dismiss")} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 8 }]}>
          <View style={styles.sheetHead}>
            <Text style={textStyles.topbar}>{label}</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("common.dismiss")}>
              <X size={22} color={colors.ink} />
            </Pressable>
          </View>
          <FlatList
            data={options}
            keyExtractor={(o) => String(o.value)}
            style={{ maxHeight: 420 }}
            renderItem={({ item }) => {
              const active = String(item.value) === String(value);
              return (
                <Pressable
                  onPress={() => {
                    onChange(item.value);
                    setOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [styles.option, pressed && { backgroundColor: colors.surfaceAlt }]}
                >
                  <Text style={[styles.optionText, active && styles.optionActive]}>{item.label}</Text>
                  {active && <Check size={18} color={colors.primary} />}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </Field>
  );
}

// Date picker field. value/onChange use "YYYY-MM-DD" strings, like the API.
export function DateField({ label, value, onChange, minimumDate, error, hint, placeholder, clearable = false, style }) {
  const insets = useSafeAreaInsets();
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState(null);
  const min = minimumDate ? parseDate(minimumDate) : undefined;
  // The picker needs a start date; never start it before the minimum.
  const initial = () => {
    const current = parseDate(value) || new Date();
    return min && current < min ? min : current;
  };

  const open = () => {
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: initial(),
        mode: "date",
        minimumDate: min,
        onChange: (event, date) => {
          if (event.type === "set" && date) onChange(toISODate(date));
        },
      });
    } else {
      setDraft(initial());
      setIosOpen(true);
    }
  };

  return (
    <Field label={label} error={error} hint={hint} style={style}>
      <View>
        <FieldButton
          label={label}
          display={value ? formatDate(value) : ""}
          placeholder={placeholder || t("referralForm.pickDate")}
          error={error}
          icon={CalendarDays}
          onPress={open}
        />
        {clearable && value ? (
          <Pressable
            onPress={() => onChange("")}
            hitSlop={8}
            style={styles.clear}
            accessibilityRole="button"
            accessibilityLabel={t("common.clear")}
          >
            <X size={16} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {Platform.OS !== "android" && (
        <Modal visible={iosOpen} transparent animationType="slide" onRequestClose={() => setIosOpen(false)}>
          <Pressable style={styles.backdrop} onPress={() => setIosOpen(false)} />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 8 }]}>
            <View style={styles.sheetHead}>
              <Pressable onPress={() => setIosOpen(false)} hitSlop={10} accessibilityRole="button">
                <Text style={textStyles.link}>{t("common.cancel")}</Text>
              </Pressable>
              <Text style={textStyles.topbar}>{label}</Text>
              <Pressable
                onPress={() => {
                  if (draft) onChange(toISODate(draft));
                  setIosOpen(false);
                }}
                hitSlop={10}
                accessibilityRole="button"
              >
                <Text style={textStyles.link}>{t("common.done")}</Text>
              </Pressable>
            </View>
            {draft && (
              <DateTimePicker
                value={draft}
                mode="date"
                display="inline"
                minimumDate={min}
                accentColor={colors.primary}
                themeVariant="light"
                onChange={(_, date) => date && setDraft(date)}
              />
            )}
          </View>
        </Modal>
      )}
    </Field>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6, minWidth: 0 },
  hint: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.muted },
  input: {
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
  },
  textarea: { minHeight: 96 },
  inputFocused: { borderColor: colors.primary },
  inputError: { borderColor: colors.danger },
  inputDark: { color: colors.white, backgroundColor: "rgba(255,255,255,0.08)", borderColor: "rgba(255,255,255,0.2)" },
  fieldButton: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  fieldButtonText: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.text },
  placeholder: { color: "#94A3B8" },
  clear: { position: "absolute", right: 40, top: 0, bottom: 0, justifyContent: "center" },
  backdrop: { flex: 1, backgroundColor: "rgba(15, 23, 42, 0.4)" },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  sheetHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 48,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  optionText: { fontFamily: fonts.regular, fontSize: 16, color: colors.text },
  optionActive: { fontFamily: fonts.semibold, color: colors.primary },
});
