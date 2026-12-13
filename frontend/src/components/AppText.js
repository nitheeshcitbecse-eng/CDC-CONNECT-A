import { StyleSheet, Text } from "react-native";
import { colors, fonts } from "../theme";

// Text with the app's type scale. Headings use Space Grotesk like the web app's h1-h3.
export default function AppText({ variant = "body", style, children, ...props }) {
  return (
    <Text style={[styles.base, styles[variant], style]} {...props}>
      {children}
    </Text>
  );
}

export const textStyles = StyleSheet.create({
  base: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.text },
  // Screens use these on plain <Text> (no base style), so each one names its font.
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.text },
  title: { fontFamily: fonts.heading, fontSize: 26, lineHeight: 32, color: colors.ink, letterSpacing: -0.26 },
  detailTitle: { fontFamily: fonts.heading, fontSize: 26, lineHeight: 31, color: colors.ink, letterSpacing: -0.26 },
  section: { fontFamily: fonts.heading, fontSize: 17, lineHeight: 22, color: colors.ink },
  cardTitle: { fontFamily: fonts.heading, fontSize: 16, lineHeight: 21, color: colors.ink },
  cardTitleLg: { fontFamily: fonts.heading, fontSize: 19, lineHeight: 25, color: colors.ink },
  topbar: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24, color: colors.ink },
  cardBody: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.muted },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18, color: colors.muted },
  fieldLabel: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18, color: colors.text },
  muted: { fontFamily: fonts.regular, color: colors.muted },
  meta: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.muted },
  metaStrong: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18, color: colors.text },
  eyebrow: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.72,
    textTransform: "uppercase",
    color: colors.muted,
  },
  link: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: colors.primary },
  error: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.danger },
  strong: { fontFamily: fonts.semibold, color: colors.ink },
  prose: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.text },
});

const styles = textStyles;
