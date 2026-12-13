import { router, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import { openingsApi } from "../../api/openings";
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
  const onUpdated = useCallback((o) => setData(o), [setData]);
  const { apply, withdraw, busyId } = useApply(onUpdated);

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
      <Button block loading={busy} onPress={() => apply(opening)}>
        {t("openings.apply")}
      </Button>
    );
  }

  return (
    <Screen
      header={header}
      refreshing={refreshing}
      onRefresh={refresh}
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
          {t("opening.appliedNotice")}
        </Notice>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: 8 },
  badges: { flexDirection: "row", gap: 8 },
});
