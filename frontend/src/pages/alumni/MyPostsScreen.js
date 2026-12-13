import { router } from "expo-router";
import { Pencil, Plus, RotateCcw, Trash2, XCircle } from "lucide-react-native";
import { useState } from "react";
import { Alert, Text } from "react-native";
import { referralsApi } from "../../api/referrals";
import { textStyles } from "../../components/AppText";
import Button from "../../components/Button";
import { CardActions } from "../../components/Card";
import { EmptyState, ErrorState, PageLoader } from "../../components/Feedback";
import { PageHead, Screen } from "../../components/Layout";
import ReferralCard from "../../components/ReferralCard";
import Segmented from "../../components/Segmented";
import { useToast } from "../../context/ToastContext";
import { t } from "../../utils/strings";
import { formatDate, replaceById } from "../../utils/format";
import { useAsync, useReloadOnFocus } from "../../hooks/useAsync";

const FILTERS = {
  all: () => true,
  active: (r) => r.status === "active" && !r.is_expired,
  closed: (r) => r.status === "closed" || r.is_expired,
};

export default function MyPostsScreen() {
  const toast = useToast();
  const [filter, setFilter] = useState("all");
  const [busyId, setBusyId] = useState(null);
  const { data, error, loading, reload, refresh, refreshing, setData } = useAsync(() => referralsApi.mine(), []);
  useReloadOnFocus(reload);

  const toggle = async (referral) => {
    setBusyId(referral.id);
    try {
      const next = referral.status === "active" ? "closed" : "active";
      const updated = await referralsApi.update(referral.id, { status: next });
      setData((list) => replaceById(list, updated));
      toast.success(next === "closed" ? t("myPosts.closedToast") : t("myPosts.reopenedToast"));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const remove = (referral) => {
    Alert.alert(t("myPosts.deleteTitle"), t("myPosts.deleteBody", { role: referral.role, company: referral.company }), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: async () => {
          setBusyId(referral.id);
          try {
            await referralsApi.remove(referral.id);
            setData((list) => list.filter((r) => r.id !== referral.id));
            toast.success(t("myPosts.deletedToast"));
          } catch (err) {
            toast.error(err.message);
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  };

  const newButton = (
    <Button size="sm" icon={Plus} onPress={() => router.push("/referrals/new")}>
      {t("myPosts.new")}
    </Button>
  );

  if (loading && !data) return <Screen><PageLoader /></Screen>;

  const list = (data || []).filter(FILTERS[filter]);

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <PageHead title={t("myPosts.title")} right={newButton} />
      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: t("myPosts.all") },
          { value: "active", label: t("myPosts.active") },
          { value: "closed", label: t("myPosts.closed") },
        ]}
      />
      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : list.length === 0 ? (
        <EmptyState
          title={t("myPosts.empty")}
          body={t("myPosts.emptyBody")}
          action={
            <Button size="sm" icon={Plus} onPress={() => router.push("/referrals/new")}>
              {t("home.ctaButton")}
            </Button>
          }
        />
      ) : (
        list.map((r) => (
          <ReferralCard key={r.id} referral={r}>
            <Text style={[textStyles.meta, { marginTop: 8 }]}>
              {t("myPosts.meta", { date: formatDate(r.created_at), batches: r.batches.join(", "), branches: r.branches.join(", ") })}
            </Text>
            <CardActions wrap>
              <Button variant="secondary" size="sm" icon={Pencil} onPress={() => router.push(`/referrals/${r.id}/edit`)}>
                {t("common.edit")}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={r.status === "active" ? XCircle : RotateCcw}
                loading={busyId === r.id}
                onPress={() => toggle(r)}
              >
                {r.status === "active" ? t("myPosts.close") : t("myPosts.reopen")}
              </Button>
              <Button variant="danger" size="sm" icon={Trash2} disabled={busyId === r.id} onPress={() => remove(r)}>
                {t("common.delete")}
              </Button>
            </CardActions>
          </ReferralCard>
        ))
      )}
    </Screen>
  );
}
