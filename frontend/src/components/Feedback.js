import { AlertTriangle, Clock, Inbox, Info, Lock, Users } from "lucide-react-native";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { t } from "../utils/strings";
import { colors, fonts, radius, tones } from "../theme";
import Button from "./Button";

export function Spinner({ size = "small", color = colors.primary }) {
  return <ActivityIndicator size={size} color={color} accessibilityLabel={t("common.loading")} />;
}

export function PageLoader() {
  return (
    <View style={styles.pageLoader}>
      <Spinner size="large" />
    </View>
  );
}

export function InlineLoader() {
  return (
    <View style={styles.inlineLoader}>
      <Spinner />
    </View>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, body, action }) {
  return (
    <View style={styles.empty}>
      <Icon size={28} color={colors.muted} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {body ? <Text style={styles.emptyBody}>{body}</Text> : null}
      {action ? <View style={{ marginTop: 8 }}>{action}</View> : null}
    </View>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <View style={styles.empty}>
      <AlertTriangle size={28} color={colors.danger} />
      <Text style={styles.emptyTitle}>{t("common.couldntLoad")}</Text>
      <Text style={styles.emptyBody}>{error?.message || t("common.somethingWrong")}</Text>
      {onRetry ? (
        <View style={{ marginTop: 8 }}>
          <Button variant="secondary" size="sm" onPress={onRetry}>
            {t("common.tryAgain")}
          </Button>
        </View>
      ) : null}
    </View>
  );
}

const NOTICE_ICONS = { lock: Lock, info: Info, users: Users, warning: AlertTriangle, clock: Clock };

// tone: info | warning | success | plain
export function Notice({ icon = "info", tone = "info", children, action }) {
  const Icon = NOTICE_ICONS[icon] || Info;
  const palette = tones[tone] || tones.info;
  return (
    <View style={[styles.notice, { backgroundColor: palette.bg }, palette.border && { borderWidth: 1, borderColor: palette.border }]}>
      <Icon size={16} color={palette.fg} style={{ marginTop: 2 }} />
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={[styles.noticeText, { color: palette.fg }]}>{children}</Text>
        {action}
      </View>
    </View>
  );
}

// Full "awaiting verification" card for pending alumni, in place of a feature they can't use yet.
export function PendingState({ onCheck, checking }) {
  return (
    <View style={[styles.empty, styles.pending]}>
      <View style={styles.pendingIcon}>
        <Clock size={26} color={colors.warning} />
      </View>
      <Text style={styles.emptyTitle}>{t("pending.title")}</Text>
      <Text style={styles.emptyBody}>{t("pending.body")}</Text>
      {onCheck ? (
        <View style={{ marginTop: 8 }}>
          <Button variant="secondary" size="sm" onPress={onCheck} loading={checking}>
            {t("pending.checkAgain")}
          </Button>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pageLoader: { flex: 1, minHeight: 300, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  inlineLoader: { padding: 24, alignItems: "center" },
  empty: {
    alignItems: "center",
    gap: 6,
    paddingVertical: 28,
    paddingHorizontal: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  emptyTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink, textAlign: "center" },
  emptyBody: { maxWidth: 320, fontSize: 14, lineHeight: 20, color: colors.muted, textAlign: "center", fontFamily: fonts.regular },
  notice: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.sm },
  noticeText: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19 },
  pending: { borderStyle: "solid", paddingVertical: 32 },
  pendingIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.warningSoft,
    marginBottom: 6,
  },
});
