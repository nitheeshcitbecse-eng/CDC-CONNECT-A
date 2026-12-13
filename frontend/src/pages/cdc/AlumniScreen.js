import * as Clipboard from "expo-clipboard";
import { Check, Copy, Link2, Phone, RefreshCw, Search, Share2, X } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Alert, Linking, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { alumniApi } from "../../api/alumni";
import { inviteApi, inviteUrl } from "../../api/invite";
import { textStyles } from "../../components/AppText";
import Avatar from "../../components/Avatar";
import Button, { IconButton } from "../../components/Button";
import Card, { CardActions } from "../../components/Card";
import { EmptyState, ErrorState, InlineLoader } from "../../components/Feedback";
import { PageHead, Screen } from "../../components/Layout";
import Segmented from "../../components/Segmented";
import { useToast } from "../../context/ToastContext";
import { t } from "../../utils/strings";
import { colors, fonts, radius } from "../../theme";
import { formatDate, telLink } from "../../utils/format";
import { useAsync, useDebounced, useReloadOnFocus } from "../../hooks/useAsync";

export default function AlumniScreen() {
  const toast = useToast();
  const [status, setStatus] = useState("pending");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState(null);
  const q = useDebounced(query.trim(), 300);
  const key = `${status}|${q}`;

  const counts = useAsync(() => alumniApi.counts(), []);
  // Each result remembers which tab + search it was loaded for. useAsync already drops
  // stale responses; this also stops the previous tab's list from showing while the new
  // one loads, so a pending alumnus never appears under "Verified".
  const list = useAsync(async () => ({ key, items: await alumniApi.list({ status, q }) }), [status, q]);
  const { reload: reloadList } = list;
  const { reload: reloadCounts } = counts;
  const reloadAll = useCallback(() => {
    reloadList();
    reloadCounts();
  }, [reloadList, reloadCounts]);
  useReloadOnFocus(reloadAll);

  const current = list.data?.key === key ? list.data.items : null;

  const applyStatus = async (alumni, next) => {
    setBusyId(alumni.id);
    try {
      await alumniApi.setStatus(alumni.id, next);
      list.setData((d) => (d ? { ...d, items: d.items.filter((a) => a.id !== alumni.id) } : d));
      counts.reload();
      toast.success(next === "verified" ? t("alumni.verifiedToast", { name: alumni.name }) : t("alumni.rejectedToast", { name: alumni.name }));
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusyId(null);
    }
  };

  // Verify is immediate; rejecting or revoking asks first (it signs the alumnus out).
  const confirmReject = (alumni) => {
    const revoke = status === "verified";
    Alert.alert(
      revoke ? t("alumni.revokeTitle") : t("alumni.rejectTitle"),
      revoke ? t("alumni.revokeBody", { name: alumni.name }) : t("alumni.rejectBody", { name: alumni.name }),
      [
        { text: t("common.cancel"), style: "cancel" },
        { text: revoke ? t("alumni.revoke") : t("alumni.reject"), style: "destructive", onPress: () => applyStatus(alumni, "rejected") },
      ],
    );
  };

  const c = counts.data || {};

  return (
    <Screen
      refreshing={list.refreshing}
      onRefresh={() => {
        list.refresh();
        counts.reload();
      }}
    >
      <PageHead title={t("alumni.title")} />
      <InviteLinkCard />
      <Segmented
        value={status}
        onChange={setStatus}
        options={[
          { value: "pending", label: t("alumni.pending", { count: c.pending ?? "…" }) },
          { value: "verified", label: t("alumni.verified", { count: c.verified ?? "…" }) },
          { value: "rejected", label: t("alumni.rejected", { count: c.rejected ?? "…" }) },
        ]}
      />
      <View style={styles.search}>
        <Search size={18} color={colors.muted} />
        <TextInput
          style={styles.searchInput}
          placeholder={t("alumni.search")}
          placeholderTextColor="#94A3B8"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          accessibilityLabel={t("alumni.search")}
        />
        {query ? <IconButton icon={X} size={28} onPress={() => setQuery("")} accessibilityLabel={t("common.clear")} /> : null}
      </View>

      {list.error && !current ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : !current ? (
        <InlineLoader />
      ) : current.length === 0 ? (
        <EmptyState
          title={status === "pending" && !q ? t("alumni.noOneWaiting") : t("alumni.notFound")}
          body={status === "pending" && !q ? t("alumni.noOneWaitingBody") : undefined}
        />
      ) : (
        <Card padded={false} style={styles.list}>
          {current.map((a, index) => (
            <View key={a.id} style={[styles.row, index === current.length - 1 && styles.rowLast]}>
              <Avatar name={a.name} src={a.avatar_url} size={40} />
              <View style={styles.main}>
                <Text style={styles.name}>
                  {a.name} · {a.batch} {a.branch}
                </Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {a.roll_number}
                  {a.company ? ` · ${a.designation ? `${a.designation}, ` : ""}${a.company}` : ""}
                </Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {a.email}
                  {a.phone ? ` · ${a.phone}` : ""}
                </Text>
                <Text style={[textStyles.meta, { marginTop: 2 }]}>{t("alumni.registered", { date: formatDate(a.created_at) })}</Text>
                <CardActions wrap>
                  {status !== "verified" && (
                    <Button size="sm" icon={Check} loading={busyId === a.id} onPress={() => applyStatus(a, "verified")}>
                      {t("alumni.verify")}
                    </Button>
                  )}
                  {status !== "rejected" && (
                    <Button size="sm" variant="danger" icon={X} disabled={busyId === a.id} onPress={() => confirmReject(a)}>
                      {status === "verified" ? t("alumni.revoke") : t("alumni.reject")}
                    </Button>
                  )}
                </CardActions>
              </View>
              {a.phone ? (
                <IconButton
                  variant="outline"
                  icon={Phone}
                  onPress={() => Linking.openURL(telLink(a.phone)).catch(() => {})}
                  accessibilityLabel={t("applicants.call", { name: a.name })}
                />
              ) : null}
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

// One shared join link. Alumni who register through it are verified without waiting for the CDC.
function InviteLinkCard() {
  const toast = useToast();
  const invite = useAsync(() => inviteApi.current(), []);
  const [busy, setBusy] = useState(false);
  const url = invite.data ? inviteUrl(invite.data.token) : "";

  const run = async (action, message) => {
    setBusy(true);
    try {
      invite.setData(await action());
      toast.success(message);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const create = () => run(inviteApi.create, t("invite.created"));
  const replace = () =>
    Alert.alert(t("invite.newTitle"), t("invite.newBody"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("invite.new"), style: "destructive", onPress: () => run(inviteApi.create, t("invite.replaced")) },
    ]);
  const disable = () =>
    Alert.alert(t("invite.offTitle"), t("invite.offBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("invite.off"),
        style: "destructive",
        onPress: () =>
          run(async () => {
            await inviteApi.disable();
            return null;
          }, t("invite.turnedOff")),
      },
    ]);
  const copy = async () => {
    await Clipboard.setStringAsync(url);
    toast.success(t("invite.copied"));
  };
  const share = () => Share.share({ message: t("invite.shareMessage", { url }) }).catch(() => {});

  return (
    <Card>
      <Text style={textStyles.cardTitle}>{t("invite.title")}</Text>
      <Text style={[textStyles.cardBody, { marginTop: 4 }]}>{t("invite.body")}</Text>
      {invite.loading && !invite.data ? (
        <InlineLoader />
      ) : invite.error && !invite.data ? (
        <ErrorState error={invite.error} onRetry={invite.reload} />
      ) : invite.data ? (
        <>
          <View style={styles.link}>
            <Text style={styles.linkText} selectable numberOfLines={2}>
              {url}
            </Text>
          </View>
          <CardActions wrap>
            <Button size="sm" icon={Copy} onPress={copy} disabled={busy}>
              {t("invite.copy")}
            </Button>
            <Button size="sm" variant="secondary" icon={Share2} onPress={share} disabled={busy}>
              {t("invite.share")}
            </Button>
            <Button size="sm" variant="secondary" icon={RefreshCw} onPress={replace} loading={busy}>
              {t("invite.new")}
            </Button>
            <Button size="sm" variant="danger" icon={X} onPress={disable} disabled={busy}>
              {t("invite.off")}
            </Button>
          </CardActions>
        </>
      ) : (
        <CardActions wrap>
          <Button size="sm" icon={Link2} onPress={create} loading={busy}>
            {t("invite.create")}
          </Button>
        </CardActions>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 46,
    paddingLeft: 12,
    paddingRight: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 15, color: colors.text },
  list: { paddingHorizontal: 16, paddingVertical: 4 },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowLast: { borderBottomWidth: 0 },
  main: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  muted: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.muted },
  link: {
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
  },
  linkText: { fontFamily: fonts.regular, fontSize: 14, color: colors.text },
});
