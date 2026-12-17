import { router } from "expo-router";
import { CheckCircle2, FileUp } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import { t } from "../utils/strings";
import { colors, fonts, radius } from "../theme";
import { batchRange, openingType, shortDate } from "../utils/format";
import { textStyles } from "./AppText";
import Badge from "./Badge";
import Button from "./Button";
import Card, { CardActions, CardRow } from "./Card";

// variant "alumni": Apply with resume / View details. variant "cdc": applicant count, tap to open applicants.
export default function OpeningCard({ opening, variant = "alumni", onApply, applying }) {
  const type = openingType(opening.type);
  const when = [opening.interview_date && shortDate(opening.interview_date), opening.location].filter(Boolean).join(" · ");
  const closed = opening.status === "closed" || opening.is_expired;
  const range = batchRange(opening.batch_from, opening.batch_to);
  const title = `${opening.company} · ${opening.role}`;

  if (variant === "cdc") {
    return (
      <Card onPress={() => router.push(`/cdc/openings/${opening.id}/applicants`)} accessibilityLabel={title}>
        <CardRow>
          <Badge tone={type.tone} upper>
            {t(`openingType.${opening.type}`)}
          </Badge>
          <Text style={[textStyles.meta, styles.when]} numberOfLines={1}>
            {when}
          </Text>
        </CardRow>
        <Text style={[textStyles.cardTitle, styles.title]}>{title}</Text>
        <Text style={[textStyles.cardBody, styles.body]}>
          {range} · {t("openings.applyBy", { date: shortDate(opening.apply_by) })}
        </Text>
        <CardRow style={{ marginTop: 10 }}>
          <Text style={textStyles.metaStrong}>{t("count.applicant", { count: opening.applicant_count ?? 0 })}</Text>
          {closed && <Badge tone="gray">{opening.status === "closed" ? t("openings.closed") : t("openings.expired")}</Badge>}
        </CardRow>
      </Card>
    );
  }

  const description =
    opening.type === "interview"
      ? t(opening.location === "Online" ? "openings.interviewOnline" : "openings.interviewOffCampus", { range })
      : t("openings.openTo", { range });

  return (
    <Card>
      <CardRow>
        <Badge tone={type.tone} upper>
          {t(`openingType.${opening.type}`)}
        </Badge>
        <Text style={[textStyles.meta, styles.when]} numberOfLines={1}>
          {when}
        </Text>
      </CardRow>
      <Text style={[textStyles.cardTitle, styles.title]}>{title}</Text>
      <Text style={[textStyles.cardBody, styles.body]}>{description}</Text>
      {/* The two actions share a row when their labels fit, and stack on narrow phones instead of truncating. */}
      <CardActions style={styles.actions}>
        <View style={styles.action}>
          {opening.has_applied ? (
            <View style={styles.applied} accessible accessibilityLabel={t("openings.appliedPill")}>
              <CheckCircle2 size={16} color={colors.success} />
              <Text style={styles.appliedText} numberOfLines={1}>
                {t("openings.appliedPill")}
              </Text>
            </View>
          ) : (
            <Button
              block
              icon={closed || !opening.is_eligible ? undefined : FileUp}
              onPress={() => onApply?.(opening)}
              loading={applying}
              disabled={!opening.is_eligible || closed}
            >
              {closed
                ? opening.status === "closed"
                  ? t("openings.closed")
                  : t("openings.expired")
                : opening.is_eligible
                  ? t("openings.applyWithResume")
                  : t("openings.notForBatch")}
            </Button>
          )}
        </View>
        <View style={styles.action}>
          <Button variant="secondary" block onPress={() => router.push(`/openings/${opening.id}`)}>
            {t("openings.viewDetails")}
          </Button>
        </View>
      </CardActions>
    </Card>
  );
}

const styles = StyleSheet.create({
  when: { flexShrink: 1, textAlign: "right" },
  title: { marginTop: 8 },
  body: { marginTop: 4 },
  actions: { flexWrap: "wrap" },
  action: { flexGrow: 1, flexBasis: "auto" },
  applied: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 8,
    backgroundColor: colors.successSoft,
    borderRadius: radius.sm,
  },
  appliedText: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.success },
});
