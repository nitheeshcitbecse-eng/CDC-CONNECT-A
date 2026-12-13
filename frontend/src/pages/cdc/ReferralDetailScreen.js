import { useLocalSearchParams } from "expo-router";
import { ExternalLink, Mail, Phone } from "lucide-react-native";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { referralsApi } from "../../api/referrals";
import { textStyles } from "../../components/AppText";
import Avatar from "../../components/Avatar";
import Badge from "../../components/Badge";
import Button, { TextLink } from "../../components/Button";
import Card from "../../components/Card";
import { ErrorState, PageLoader } from "../../components/Feedback";
import InfoGrid from "../../components/InfoGrid";
import { ActionBar, Screen, TopBar } from "../../components/Layout";
import { useToast } from "../../context/ToastContext";
import { t } from "../../utils/strings";
import { colors, fonts } from "../../theme";
import { mailLink, referralStatus, shortDate, telLink } from "../../utils/format";
import { useAsync } from "../../hooks/useAsync";

export default function ReferralDetailScreen() {
  const { id } = useLocalSearchParams();
  const toast = useToast();
  const { data: referral, error, loading, reload, refresh, refreshing } = useAsync(() => referralsApi.get(id), [id]);

  const open = (url) => Linking.openURL(url).catch((e) => toast.error(e.message));

  if (loading && !referral) return <Screen header={<TopBar title={t("referralDetail.title")} fallback="/cdc" />}><PageLoader /></Screen>;
  if (error && !referral) {
    return (
      <Screen header={<TopBar title={t("referralDetail.title")} fallback="/cdc" />}>
        <ErrorState error={error} onRetry={reload} />
      </Screen>
    );
  }

  const alumni = referral.alumni;
  const status = referralStatus(referral);
  const subject = t("referralDetail.emailSubject", { role: referral.role, company: referral.company });
  const email = alumni ? mailLink(alumni.email, subject) : null;
  const tel = alumni?.phone ? telLink(alumni.phone) : null;

  return (
    <Screen
      header={
        <TopBar
          title={t("referralDetail.title")}
          fallback="/cdc"
          right={<Badge tone={status.tone}>{t(`referralStatus.${status.key}`)}</Badge>}
        />
      }
      refreshing={refreshing}
      onRefresh={refresh}
      footer={
        alumni ? (
          <ActionBar split>
            <Button icon={Phone} block style={{ flex: 1 }} disabled={!tel} onPress={() => open(tel)}>
              {t("referralDetail.call")}
            </Button>
            <Button variant="secondary" icon={Mail} block style={{ flex: 1 }} onPress={() => open(email)}>
              {t("referralDetail.email")}
            </Button>
          </ActionBar>
        ) : null
      }
    >
      <View style={{ gap: 6 }}>
        <Text style={textStyles.detailTitle} accessibilityRole="header">
          {referral.role} · {referral.company}
        </Text>
        <Text style={textStyles.muted}>
          {t("referralDetail.posted", { posted: shortDate(referral.created_at), applyBy: shortDate(referral.apply_by) })}
        </Text>
      </View>

      <InfoGrid
        items={[
          { label: t("referralDetail.jobType"), value: t(`jobType.${referral.job_type}`) },
          { label: t("referralDetail.location"), value: referral.location },
          { label: t("referralDetail.referrals"), value: t("count.student", { count: referral.referral_count }) },
          { label: t("referralDetail.minCgpa"), value: referral.min_cgpa ?? t("referralDetail.notSpecified") },
          { label: t("referralDetail.branches"), value: referral.branches.join(", ") },
          { label: t("referralDetail.batch"), value: referral.batches.join(", ") },
        ]}
      />

      {referral.notes || referral.jd_link ? (
        <Card>
          <Text style={[textStyles.label, { marginBottom: 6 }]}>{t("referralDetail.notes")}</Text>
          {referral.notes ? <Text style={textStyles.prose} selectable>{referral.notes}</Text> : null}
          {referral.jd_link ? (
            <TextLink icon={ExternalLink} onPress={() => open(referral.jd_link)} style={{ marginTop: 10 }}>
              {t("referralDetail.openJd")}
            </TextLink>
          ) : null}
        </Card>
      ) : null}

      {alumni ? (
        <Card>
          <Text style={[textStyles.label, { marginBottom: 6 }]}>{t("referralDetail.postedBy")}</Text>
          <View style={styles.person}>
            <Avatar name={alumni.name} src={alumni.avatar_url} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={[textStyles.body, textStyles.strong]}>{alumni.name}</Text>
              <Text style={[textStyles.cardBody, { marginTop: 0 }]}>
                {alumni.batch} {alumni.branch}
                {alumni.designation ? ` · ${alumni.designation}` : ""}
                {alumni.company ? `, ${alumni.company}` : ""}
              </Text>
            </View>
          </View>
          <View style={styles.contacts}>
            {tel ? (
              <Pressable onPress={() => open(tel)} style={styles.contact} accessibilityRole="link">
                <Phone size={16} color={colors.muted} />
                <Text style={styles.contactText} selectable>
                  {alumni.phone}
                </Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => open(email)} style={styles.contact} accessibilityRole="link">
              <Mail size={16} color={colors.muted} />
              <Text style={styles.contactText} selectable>
                {alumni.email}
              </Text>
            </Pressable>
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 },
  contacts: { gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  contact: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 2 },
  contactText: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: colors.text },
});
