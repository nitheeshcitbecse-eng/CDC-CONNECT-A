import { router, useLocalSearchParams } from "expo-router";
import { Download, Pencil, Phone, RotateCcw, Sparkles, Trash2, XCircle } from "lucide-react-native";
import { useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { openingsApi } from "../../api/openings";
import { textStyles } from "../../components/AppText";
import Avatar from "../../components/Avatar";
import Badge from "../../components/Badge";
import Button, { IconButton } from "../../components/Button";
import Card, { CardActions, CardRow } from "../../components/Card";
import { EmptyState, ErrorState, PageLoader } from "../../components/Feedback";
import { Screen, TopBar } from "../../components/Layout";
import { useToast } from "../../context/ToastContext";
import { t } from "../../utils/strings";
import { colors, fonts } from "../../theme";
import { shareCsv } from "../../utils/exportCsv";
import { batchRange, mailLink, openingType, shortDate, telLink } from "../../utils/format";
import { useAsync, useReloadOnFocus } from "../../hooks/useAsync";

export default function ApplicantsScreen() {
  const { id } = useLocalSearchParams();
  const toast = useToast();
  const [busy, setBusy] = useState("");
  const { data, error, loading, reload, refresh, refreshing, setData } = useAsync(async () => {
    const [opening, applicants] = await Promise.all([openingsApi.get(id), openingsApi.applicants(id)]);
    return { opening, applicants };
  }, [id]);
  // Back from Edit: show the saved changes.
  useReloadOnFocus(reload);

  const header = (right) => <TopBar title={t("applicants.title")} fallback="/cdc/openings" right={right} />;
  if (loading && !data) return <Screen header={header()}><PageLoader /></Screen>;
  if (error && !data) {
    return (
      <Screen header={header()}>
        <ErrorState error={error} onRetry={reload} />
      </Screen>
    );
  }

  const { opening, applicants } = data;
  const type = openingType(opening.type);
  const isOpen = opening.status === "open";
  const open = (url) => Linking.openURL(url).catch((e) => toast.error(e.message));

  const exportCsv = async () => {
    setBusy("export");
    try {
      const { text, filename } = await openingsApi.exportApplicants(id);
      await shareCsv(text, filename, t("applicants.shareTitle"));
    } catch (e) {
      toast.error(e.code === "sharing_unavailable" ? t("applicants.shareUnavailable") : e.message);
    } finally {
      setBusy("");
    }
  };

  const toggleStatus = async () => {
    setBusy("status");
    try {
      // Only the status changes, so the backend skips the date rules (an old opening can reopen).
      const updated = await openingsApi.update(id, { status: isOpen ? "closed" : "open" });
      setData((d) => ({ ...d, opening: updated }));
      toast.success(isOpen ? t("applicants.closedToast") : t("applicants.reopenedToast"));
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy("");
    }
  };

  const remove = () => {
    Alert.alert(t("applicants.deleteTitle"), t("applicants.deleteBody", { name: `${opening.company} · ${opening.role}` }), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: async () => {
          setBusy("delete");
          try {
            await openingsApi.remove(id);
            toast.success(t("applicants.deletedToast"));
            if (router.canGoBack()) router.back();
            else router.replace("/cdc/openings");
          } catch (e) {
            toast.error(e.message);
            setBusy("");
          }
        },
      },
    ]);
  };

  const exportButton = (
    <Button
      variant="secondary"
      size="sm"
      icon={Download}
      loading={busy === "export"}
      disabled={!applicants.length}
      onPress={exportCsv}
    >
      {t("applicants.export")}
    </Button>
  );

  return (
    <Screen header={header(exportButton)} refreshing={refreshing} onRefresh={refresh}>
      <Card>
        <CardRow>
          <Badge tone={type.tone} upper>
            {t(`openingType.${opening.type}`)}
          </Badge>
          {!isOpen ? (
            <Badge tone="gray">{t("openings.closed")}</Badge>
          ) : opening.is_expired ? (
            <Badge tone="amber">{t("openings.pastApplyBy")}</Badge>
          ) : null}
        </CardRow>
        <Text style={[textStyles.cardTitleLg, { marginTop: 8 }]}>
          {opening.company} · {opening.role}
        </Text>
        <Text style={[textStyles.cardBody, { marginTop: 4 }]}>
          {[
            opening.interview_date && shortDate(opening.interview_date),
            opening.location,
            t("openings.applyBy", { date: shortDate(opening.apply_by) }),
          ]
            .filter(Boolean)
            .join(" · ")}
        </Text>
        <Text style={[textStyles.meta, { marginTop: 4 }]}>{batchRange(opening.batch_from, opening.batch_to)}</Text>
        {opening.required_skills?.length ? (
          <Text style={[textStyles.meta, { marginTop: 4 }]}>
            {t("applicants.skillsLine", { skills: opening.required_skills.join(", ") })}
          </Text>
        ) : null}
        {opening.description ? <Text style={[textStyles.prose, styles.description]}>{opening.description}</Text> : null}
        <CardActions wrap>
          <Button size="sm" icon={Sparkles} onPress={() => router.push(`/cdc/openings/${id}/shortlist`)}>
            {t("applicants.shortlist")}
          </Button>
          <Button variant="secondary" size="sm" icon={Pencil} onPress={() => router.push(`/cdc/openings/${id}/edit`)}>
            {t("common.edit")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={isOpen ? XCircle : RotateCcw}
            loading={busy === "status"}
            onPress={toggleStatus}
          >
            {isOpen ? t("applicants.close") : t("applicants.reopen")}
          </Button>
          <Button variant="danger" size="sm" icon={Trash2} loading={busy === "delete"} onPress={remove}>
            {t("common.delete")}
          </Button>
        </CardActions>
      </Card>

      <Text style={textStyles.eyebrow}>{t("applicants.applied", { count: applicants.length })}</Text>
      {applicants.length === 0 ? (
        <EmptyState title={t("applicants.empty")} body={t("applicants.emptyBody")} />
      ) : (
        <Card padded={false} style={styles.list}>
          {applicants.map(({ application_id, alumni }, index) => (
            <View key={application_id} style={[styles.row, index === applicants.length - 1 && styles.rowLast]}>
              <Avatar name={alumni.name} src={alumni.avatar_url} size={40} />
              <View style={styles.main}>
                <Text style={styles.name}>
                  {alumni.name} · {alumni.batch} {alumni.branch}
                </Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {alumni.phone || t("applicants.noPhone")}
                </Text>
                <Pressable onPress={() => open(mailLink(alumni.email))} accessibilityRole="link">
                  <Text style={styles.muted} numberOfLines={1}>
                    {alumni.email}
                  </Text>
                </Pressable>
              </View>
              {alumni.phone ? (
                <IconButton
                  variant="primary"
                  icon={Phone}
                  onPress={() => open(telLink(alumni.phone))}
                  accessibilityLabel={t("applicants.call", { name: alumni.name })}
                />
              ) : null}
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  description: { marginTop: 8, fontSize: 14, lineHeight: 20 },
  list: { paddingHorizontal: 16, paddingVertical: 4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowLast: { borderBottomWidth: 0 },
  main: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  muted: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.muted },
});
