import { router, useLocalSearchParams } from "expo-router";
import { FileUp } from "lucide-react-native";
import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import { openingsApi } from "../../api/openings";
import ApplyResumeSheet from "../../components/ApplyResumeSheet";
import { textStyles } from "../../components/AppText";
import Badge from "../../components/Badge";
import Button, { TextLink } from "../../components/Button";
import Card, { CardRow } from "../../components/Card";
import { ErrorState, Notice, PageLoader } from "../../components/Feedback";
import InfoGrid, { KeyValue } from "../../components/InfoGrid";
import { ActionBar, Screen, TopBar } from "../../components/Layout";
import { useAuth } from "../../context/AuthContext";
import { t } from "../../utils/strings";
import { batchRange, formatDate, openingType } from "../../utils/format";
import { useAsync } from "../../hooks/useAsync";
import { useApply } from "../../hooks/useApply";

export default function OpeningDetailScreen() {
  const { id } = useLocalSearchParams();
  const { user, isVerified } = useAuth();
  const { data: opening, error, loading, reload, refresh, refreshing, setData } = useAsync(() => openingsApi.get(id), [id]);
  // Whether this alumnus applied with a resume (it is then under review). No scores are shown to alumni.
  const mine = useAsync(() => openingsApi.myApplication(id), [id]);
  const { reload: reloadMine } = mine;
  const onUpdated = useCallback(
    (o) => {
      setData(o);
      reloadMine();
    },
    [setData, reloadMine],
  );
  const { apply, withdraw, busyId, sheet } = useApply(onUpdated);

  const header = <TopBar title={t("opening.title")} fallback="/home" />;
  if (loading && !opening) return <Screen header={header}><PageLoader /></Screen>;
  if (error && !opening) {
    return (
      <Screen header={header}>
        <ErrorState error={error} onRetry={reload} />
      </Screen>
    );
  }

  const type = openingType(opening.type);
  const closed = opening.status === "closed" || opening.is_expired;
  const busy = busyId === opening.id;
  const range = batchRange(opening.batch_from, opening.batch_to);
  const skills = opening.required_skills || [];

  let action;
  if (opening.has_applied) {
    action = (
      <Button variant="secondary" block loading={busy} onPress={() => withdraw(opening)} disabled={closed}>
        {t("opening.withdraw")}
      </Button>
    );
  } else if (!isVerified) {
    action = <Button block disabled>{t("opening.awaiting")}</Button>;
  } else if (closed) {
    action = <Button block disabled>{t("opening.closedButton")}</Button>;
  } else if (!opening.is_eligible) {
    action = <Button block disabled>{t("opening.onlyFor", { range })}</Button>;
  } else {
    action = (
      <Button block icon={FileUp} loading={busy} onPress={() => apply(opening)}>
        {t("openings.applyWithResume")}
      </Button>
    );
  }

  return (
    <Screen
      header={header}
      refreshing={refreshing}
      onRefresh={() => {
        refresh();
        reloadMine();
      }}
      footer={<ActionBar caption={t("opening.caption")}>{action}</ActionBar>}
    >
      <View style={styles.head}>
        <View style={styles.badges}>
          <Badge tone={type.tone} upper>
            {t(`openingType.${opening.type}`)}
          </Badge>
          {opening.status === "closed" ? (
            <Badge tone="gray">{t("openings.closed")}</Badge>
          ) : opening.is_expired ? (
            <Badge tone="amber">{t("openings.expired")}</Badge>
          ) : opening.has_applied ? (
            <Badge tone="green">{t("openings.appliedPill")}</Badge>
          ) : null}
        </View>
        <Text style={textStyles.detailTitle} accessibilityRole="header">
          {opening.role} · {opening.company}
        </Text>
      </View>

      <InfoGrid
        items={[
          { label: t("opening.interviewDate"), value: formatDate(opening.interview_date) || t("opening.tba") },
          { label: t("opening.applyBy"), value: formatDate(opening.apply_by) },
          { label: t("opening.location"), value: opening.location },
          { label: t("opening.whoCanApply"), value: range },
        ]}
      />

      {skills.length ? (
        <Card>
          <Text style={[textStyles.label, { marginBottom: 8 }]}>{t("opening.skills")}</Text>
          <View style={styles.skills}>
            {skills.map((skill) => (
              <Badge key={skill} tone="blue">
                {skill}
              </Badge>
            ))}
          </View>
        </Card>
      ) : null}

      {opening.description ? (
        <Card>
          <Text style={[textStyles.label, { marginBottom: 6 }]}>{t("opening.description")}</Text>
          <Text style={textStyles.prose}>{opening.description}</Text>
        </Card>
      ) : null}

      <Card>
        <CardRow>
          <Text style={textStyles.label}>{t("opening.shared")}</Text>
          <TextLink onPress={() => router.navigate("/profile")}>{t("common.edit")}</TextLink>
        </CardRow>
        <KeyValue
          items={[
            { label: t("opening.name"), value: `${user.name} · ${user.batch} ${user.branch}` },
            { label: t("opening.phone"), value: user.phone || t("opening.addInProfile") },
            { label: t("opening.email"), value: user.email },
          ]}
        />
      </Card>

      {opening.has_applied ? (
        <Notice tone="success" icon="info">
          {mine.data?.has_resume ? t("opening.underReviewNotice") : t("opening.appliedNotice")}
        </Notice>
      ) : null}

      <ApplyResumeSheet {...sheet} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: 8 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  skills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
});
