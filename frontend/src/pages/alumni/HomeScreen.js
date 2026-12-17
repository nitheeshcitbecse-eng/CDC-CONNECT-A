import { router } from "expo-router";
import { Plus } from "lucide-react-native";
import { useCallback } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { openingsApi } from "../../api/openings";
import { referralsApi } from "../../api/referrals";
import ApplyResumeSheet from "../../components/ApplyResumeSheet";
import { textStyles } from "../../components/AppText";
import Avatar from "../../components/Avatar";
import Button, { TextLink } from "../../components/Button";
import { EmptyState, ErrorState, InlineLoader, Notice } from "../../components/Feedback";
import { Screen, SectionHeader } from "../../components/Layout";
import OpeningCard from "../../components/OpeningCard";
import ReferralCard from "../../components/ReferralCard";
import { useAuth } from "../../context/AuthContext";
import { t } from "../../utils/strings";
import { colors, fonts, radius } from "../../theme";
import { firstName, replaceById } from "../../utils/format";
import { useAsync, useReloadOnFocus } from "../../hooks/useAsync";
import { useApply } from "../../hooks/useApply";
import { usePendingCheck } from "../../hooks/usePendingCheck";

export default function HomeScreen() {
  const { user, isVerified, refreshUser } = useAuth();
  const openings = useAsync(() => openingsApi.list(), []);
  const referrals = useAsync(() => referralsApi.mine(), []);
  const { setData: setOpenings } = openings;
  const onUpdated = useCallback((o) => setOpenings((list) => replaceById(list, o)), [setOpenings]);
  const { apply, busyId, sheet } = useApply(onUpdated);
  const pending = usePendingCheck();

  const { reload: reloadOpenings } = openings;
  const { reload: reloadReferrals } = referrals;
  const reloadAll = useCallback(() => {
    reloadOpenings();
    reloadReferrals();
  }, [reloadOpenings, reloadReferrals]);
  useReloadOnFocus(reloadAll);

  const onRefresh = () => {
    refreshUser().catch(() => {});
    openings.refresh();
    referrals.refresh();
  };

  return (
    <Screen refreshing={openings.refreshing || referrals.refreshing} onRefresh={onRefresh}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <View style={styles.tag}>
            <Text style={styles.tagText}>{t("home.batchTag", { batch: user.batch, branch: user.branch })}</Text>
          </View>
          <Text style={textStyles.title} accessibilityRole="header">
            {t("home.greeting", { name: firstName(user.name) })}
          </Text>
        </View>
        <Pressable onPress={() => router.navigate("/profile")} accessibilityRole="button" accessibilityLabel={t("nav.profile")}>
          <Avatar name={user.name} src={user.avatar_url} size={42} />
        </Pressable>
      </View>

      {!isVerified && (
        <Notice
          tone="warning"
          icon="clock"
          action={<TextLink onPress={pending.check}>{t("pending.checkAgain")}</TextLink>}
        >
          {t("pending.banner")}
        </Notice>
      )}

      <View style={styles.cta}>
        <Text style={styles.ctaTitle}>{t("home.ctaTitle")}</Text>
        <Text style={styles.ctaBody}>{t("home.ctaBody")}</Text>
        <Button variant="light" icon={Plus} onPress={() => router.push("/referrals/new")}>
          {t("home.ctaButton")}
        </Button>
      </View>

      <SectionHeader title={t("home.openingsTitle")} action={t("common.seeAll")} onAction={() => router.push("/openings")} />
      {openings.loading && !openings.data ? (
        <InlineLoader />
      ) : openings.error && !openings.data ? (
        <ErrorState error={openings.error} onRetry={openings.reload} />
      ) : openings.data.length === 0 ? (
        <EmptyState title={t("home.noOpenings")} body={t("home.noOpeningsBody")} />
      ) : (
        openings.data.slice(0, 4).map((o) => <OpeningCard key={o.id} opening={o} onApply={apply} applying={busyId === o.id} />)
      )}

      <SectionHeader title={t("home.myReferrals")} action={t("common.seeAll")} onAction={() => router.navigate("/my-posts")} />
      {referrals.loading && !referrals.data ? (
        <InlineLoader />
      ) : referrals.error && !referrals.data ? (
        <ErrorState error={referrals.error} onRetry={referrals.reload} />
      ) : referrals.data.length === 0 ? (
        <EmptyState title={t("home.noReferrals")} body={t("home.noReferralsBody")} />
      ) : (
        referrals.data
          .slice(0, 4)
          .map((r) => <ReferralCard key={r.id} referral={r} onPress={() => router.push(`/referrals/${r.id}/edit`)} />)
      )}
      <ApplyResumeSheet {...sheet} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12, paddingTop: 4 },
  tag: {
    alignSelf: "flex-start",
    marginBottom: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xs,
    backgroundColor: colors.surface,
  },
  tagText: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  cta: { gap: 8, padding: 20, backgroundColor: colors.primary, borderRadius: radius.lg },
  ctaTitle: { fontFamily: fonts.heading, fontSize: 19, lineHeight: 25, color: colors.white },
  ctaBody: { marginBottom: 8, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: "rgba(255,255,255,0.85)" },
});
