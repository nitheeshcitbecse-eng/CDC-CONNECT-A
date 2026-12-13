import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { colors, fonts, radius } from "../theme";

const VARIANTS = {
  primary: { bg: colors.primary, pressed: colors.primaryHover, fg: colors.white, border: colors.primary },
  secondary: { bg: colors.surface, pressed: colors.surfaceAlt, fg: colors.ink, border: colors.border },
  light: { bg: colors.white, pressed: colors.primarySoft, fg: colors.primary, border: colors.white },
  ghost: { bg: "transparent", pressed: colors.primarySoft, fg: colors.primary, border: "transparent" },
  danger: { bg: "transparent", pressed: colors.dangerSoft, fg: colors.danger, border: "transparent" },
  dangerSolid: { bg: colors.danger, pressed: "#991B1B", fg: colors.white, border: colors.danger },
};

// variant: primary | secondary | light | ghost | danger (the web's ghost-danger) | dangerSolid
export default function Button({
  children,
  variant = "primary",
  size = "md",
  block = false,
  loading = false,
  disabled = false,
  icon: Icon,
  onPress,
  style,
  accessibilityLabel,
}) {
  const v = VARIANTS[variant] || VARIANTS.primary;
  const inactive = disabled || loading;
  const small = size === "sm";
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.base,
        small ? styles.sm : styles.md,
        block && styles.block,
        { backgroundColor: pressed && !inactive ? v.pressed : v.bg, borderColor: v.border },
        inactive && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={v.fg} />
      ) : (
        Icon && <Icon size={small ? 16 : 18} color={v.fg} />
      )}
      {children != null && (
        <Text style={[styles.text, small && styles.textSm, { color: v.fg }]} numberOfLines={1}>
          {children}
        </Text>
      )}
    </Pressable>
  );
}

// Square icon button. variant: plain | outline | primary | dark
export function IconButton({ icon: Icon, onPress, variant = "plain", size = 40, color, accessibilityLabel, disabled, style }) {
  const iconColor = color || (variant === "primary" || variant === "dark" ? colors.white : colors.ink);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.icon,
        { width: size, height: size },
        variant === "outline" && styles.iconOutline,
        variant === "primary" && styles.iconPrimary,
        variant === "dark" && styles.iconDark,
        pressed && (variant === "dark" ? styles.iconDarkPressed : variant === "primary" ? styles.iconPrimaryPressed : styles.iconPressed),
        disabled && styles.disabled,
        style,
      ]}
    >
      <Icon size={size <= 28 ? 16 : 20} color={iconColor} />
    </Pressable>
  );
}

// Inline text link ("See all", "Edit", "Review").
export function TextLink({ children, onPress, style, icon: Icon }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="link" style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }, style]}>
      {Icon && <Icon size={16} color={colors.primary} />}
      <Text style={styles.linkText}>{children}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: radius.sm,
    alignSelf: "flex-start",
  },
  md: { minHeight: 46, paddingHorizontal: 18 },
  sm: { minHeight: 36, paddingHorizontal: 12 },
  block: { alignSelf: "stretch" },
  disabled: { opacity: 0.55 },
  text: { fontFamily: fonts.semibold, fontSize: 15, flexShrink: 1 },
  textSm: { fontSize: 14 },
  icon: { alignItems: "center", justifyContent: "center", borderRadius: radius.sm },
  iconPressed: { backgroundColor: "rgba(15, 23, 42, 0.06)" },
  iconOutline: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  iconPrimary: { backgroundColor: colors.primary },
  iconPrimaryPressed: { backgroundColor: colors.primaryHover },
  iconDark: { borderWidth: 1, borderColor: "rgba(255, 255, 255, 0.18)" },
  iconDarkPressed: { backgroundColor: "rgba(255, 255, 255, 0.1)" },
  link: { flexDirection: "row", alignItems: "center", gap: 6 },
  linkText: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: colors.primary },
});
