import { StyleSheet, Text, View } from "react-native";
import { t } from "../utils/strings";
import { colors, fonts } from "../theme";
import { referralStatus, relativeDay, shortDate } from "../utils/format";
import { textStyles } from "./AppText";
import Avatar from "./Avatar";
import Badge from "./Badge";
import Card, { CardRow } from "./Card";

// CDC view (showAlumni): who posted it. Alumni view: status badge.
export default function ReferralCard({ referral, onPress, showAlumni = false, children }) {
  const status = referralStatus(referral);
  const summary = [
    t(`jobType.${referral.job_type}`),
    referral.location,
    t("count.referral", { count: referral.referral_count }),
    t("openings.applyBy", { date: shortDate(referral.apply_by) }),
  ].join(" · ");
  const title = `${referral.company} · ${referral.role}`;

  return (
    <Card onPress={onPress} accessibilityLabel={onPress ? title : undefined}>
      <CardRow top>
        <Text style={[textStyles.cardTitle, { flex: 1 }]}>{title}</Text>
        {(!showAlumni || status.key !== "active") && <Badge tone={status.tone}>{t(`referralStatus.${status.key}`)}</Badge>}
      </CardRow>
      <Text style={[textStyles.cardBody, { marginTop: 4 }]}>{summary}</Text>
      {showAlumni && referral.alumni ? (
        <CardRow style={{ marginTop: 12 }}>
          <View style={styles.person}>
            <Avatar name={referral.alumni.name} src={referral.alumni.avatar_url} size={28} />
            <Text style={styles.personText} numberOfLines={1}>
              {referral.alumni.name} · {referral.alumni.batch} {referral.alumni.branch}
            </Text>
          </View>
          <Text style={textStyles.meta}>{relativeDay(referral.created_at)}</Text>
        </CardRow>
      ) : null}
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  personText: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: colors.text },
});
