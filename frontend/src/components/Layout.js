import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { forwardRef } from "react";
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { t } from "../utils/strings";
import { colors, fonts, layout } from "../theme";
import { textStyles } from "./AppText";
import { IconButton, TextLink } from "./Button";

// Scrolling page with the app's padding and gap.
// - topInset: pad for the status bar (tab screens; pushed screens get it from TopBar too)
// - refreshing/onRefresh: pull to refresh
// - footer: a sticky ActionBar below the scroll area (Apply / Send to CDC / Publish)
export const Screen = forwardRef(function Screen(
  { children, refreshing, onRefresh, footer, header, topInset = true, contentStyle, flush = false, keyboard = false, bottomSpace = 24 },
  ref,
) {
  const insets = useSafeAreaInsets();
  const body = (
    <ScrollView
      ref={ref}
      style={styles.scroll}
      contentContainerStyle={[
        flush ? styles.flush : styles.content,
        {
          paddingTop: header || !topInset ? (flush ? 0 : 16) : insets.top + 12,
          // Pushed screens without an action bar sit above the home indicator.
          paddingBottom: bottomSpace + (header && !footer ? insets.bottom : 0),
        },
        contentStyle,
      ]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  );
  return (
    <View style={styles.root}>
      {header}
      {keyboard ? (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          {body}
          {footer}
        </KeyboardAvoidingView>
      ) : (
        <>
          {body}
          {footer}
        </>
      )}
    </View>
  );
});

// Back-arrow header for pushed (detail and form) screens. fallback: where Back goes
// when there is no history (e.g. the screen was opened from a deep link).
export function TopBar({ title, fallback, right }) {
  const insets = useSafeAreaInsets();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(fallback || "/");
  };
  return (
    <View style={[styles.topbar, { paddingTop: insets.top + 4 }]}>
      <IconButton icon={ChevronLeft} onPress={goBack} accessibilityLabel={t("common.goBack")} />
      <Text style={[textStyles.topbar, styles.topbarTitle]} numberOfLines={1} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.topbarRight}>{right}</View>
    </View>
  );
}

// Big page title row for tab screens ("My posts", "Openings", "Alumni").
export function PageHead({ title, right }) {
  return (
    <View style={styles.pageHead}>
      <Text style={textStyles.title} accessibilityRole="header">
        {title}
      </Text>
      {right}
    </View>
  );
}

export function SectionHeader({ title, action, onAction }) {
  return (
    <View style={styles.section}>
      <Text style={textStyles.section} accessibilityRole="header">
        {title}
      </Text>
      {action ? <TextLink onPress={onAction}>{action}</TextLink> : null}
    </View>
  );
}

// Sticky bottom bar for the main action of a pushed screen.
export function ActionBar({ children, caption, split = false }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.actionBar, { paddingBottom: 12 + insets.bottom }]}>
      <View style={split ? styles.split : styles.stack}>{children}</View>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
    </View>
  );
}

// Floating action button ("Post opening"), above the tab bar.
export function Fab({ icon: Icon, children, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.fab, pressed && { backgroundColor: colors.primaryHover }]}
    >
      <Icon size={18} color={colors.white} />
      <Text style={styles.fabText}>{children}</Text>
    </Pressable>
  );
}

export function Gap({ size = layout.gap }) {
  return <View style={{ height: size }} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { paddingHorizontal: layout.gutter, gap: layout.gap },
  flush: { gap: 12 },
  topbar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 48,
    paddingHorizontal: 8,
    paddingBottom: 4,
    backgroundColor: colors.background,
  },
  topbarTitle: { flex: 1 },
  topbarRight: { flexDirection: "row", alignItems: "center", gap: 8, paddingRight: 8 },
  pageHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  section: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 },
  actionBar: {
    gap: 6,
    paddingTop: 12,
    paddingHorizontal: layout.gutter,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  stack: { gap: 8 },
  split: { flexDirection: "row", gap: 12 },
  caption: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, textAlign: "center" },
  fab: {
    position: "absolute",
    right: 16,
    bottom: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 20,
    backgroundColor: colors.primary,
    borderRadius: 999,
    shadowColor: "#0F172A",
    shadowOpacity: 0.18,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  fabText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.white },
});
