// Brand palette and design tokens, shared with the web app (frontend/src/colors.js, theme.js).
// Components read everything from here: don't hard-code colors in screens.
export const colors = {
  primary: "#1E3A8A",
  primaryHover: "#192F72",
  primarySoft: "#E4EBFB",
  headerDark: "#101A36",
  ink: "#0F172A",
  text: "#1F2937",
  muted: "#64748B",
  border: "#E2E8F0",
  borderStrong: "#CBD5E1",
  surface: "#FFFFFF",
  surfaceAlt: "#F8FAFC",
  background: "#F3F5FA",
  segmented: "#E8ECF4",
  info: "#1E40AF",
  infoSoft: "#DBE6FE",
  success: "#166534",
  successSoft: "#DCFCE7",
  warning: "#92400E",
  warningSoft: "#FEF3C7",
  danger: "#B91C1C",
  dangerSoft: "#FEE2E2",
  gray: "#475569",
  graySoft: "#E2E8F0",
  white: "#FFFFFF",
};

// Soft background + text pairs for initials avatars.
export const avatarPalette = [
  { bg: "#DBE6FE", fg: "#1E40AF" },
  { bg: "#DCFCE7", fg: "#166534" },
  { bg: "#FEF3C7", fg: "#92400E" },
  { bg: "#FCE7F3", fg: "#9D174D" },
  { bg: "#EDE9FE", fg: "#5B21B6" },
  { bg: "#E0F2FE", fg: "#075985" },
];

export const radius = { xs: 6, sm: 10, md: 14, lg: 20, xl: 28, pill: 999 };

// Custom fonts need one family per weight (fontWeight is ignored on Android for custom fonts).
export const fonts = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  heading: "SpaceGrotesk_700Bold",
  headingMedium: "SpaceGrotesk_600SemiBold",
};

export const shadow = {
  card: {
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  raised: {
    shadowColor: "#0F172A",
    shadowOpacity: 0.12,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
};

export const layout = { tabBarHeight: 64, gutter: 16, gap: 14 };

// Badge / notice tones.
export const tones = {
  blue: { fg: colors.info, bg: colors.infoSoft },
  info: { fg: colors.info, bg: colors.infoSoft },
  amber: { fg: colors.warning, bg: colors.warningSoft },
  warning: { fg: colors.warning, bg: colors.warningSoft },
  green: { fg: colors.success, bg: colors.successSoft },
  success: { fg: colors.success, bg: colors.successSoft },
  gray: { fg: colors.gray, bg: colors.graySoft },
  red: { fg: colors.danger, bg: colors.dangerSoft },
  danger: { fg: colors.danger, bg: colors.dangerSoft },
  plain: { fg: colors.muted, bg: colors.surface, border: colors.border },
};
