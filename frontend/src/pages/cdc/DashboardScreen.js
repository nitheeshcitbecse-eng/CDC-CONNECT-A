import { router, useFocusEffect } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { CircleUser, Plus, Search, X } from "lucide-react-native";
import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alumniApi } from "../../api/alumni";
import { openingsApi } from "../../api/openings";
import { referralsApi } from "../../api/referrals";
import { textStyles } from "../../components/AppText";
import Button, { IconButton, TextLink } from "../../components/Button";
import { Chip } from "../../components/ChipSelect";
import { EmptyState, ErrorState, InlineLoader, Notice } from "../../components/Feedback";
import { Input } from "../../components/FormFields";
import { Fab, Screen } from "../../components/Layout";
import OpeningCard from "../../components/OpeningCard";
import ReferralCard from "../../components/ReferralCard";
import Segmented from "../../components/Segmented";
import { useToast } from "../../context/ToastContext";
import { t } from "../../utils/strings";
import { colors, fonts, layout } from "../../theme";
import { useAsync, useDebounced, useReloadOnFocus } from "../../hooks/useAsync";

const PAGE_SIZE = 50;
const STATUS_FILTERS = ["", "active", "expired", "closed"];

export default function DashboardScreen() {
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState("referrals");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const q = useDebounced(query.trim(), 300);

  const referrals = useAsync(() => referralsApi.list({ q, status, limit: PAGE_SIZE }), [q, status]);
  const openings = useAsync(() => openingsApi.list(), []);
  const counts = useAsync(() => alumniApi.counts(), []);

  const { reload: reloadReferrals } = referrals;
  const { reload: reloadOpenings } = openings;
  const { reload: reloadCounts } = counts;
  const reloadAll = useCallback(() => {
    reloadReferrals();
    reloadOpenings();
    reloadCounts();
  }, [reloadReferrals, reloadOpenings, reloadCounts]);
  useReloadOnFocus(reloadAll);

  // Light status bar text over the dark header while this tab is showing.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle("light");
      return () => setStatusBarStyle("dark");
    }, []),
  );

  const pending = counts.data?.pending || 0;
  const items = referrals.data?.items;
  const total = referrals.data?.total;

  // Next page, appended. If the search or filter changed while it was loading, the page
  // belongs to the old list and is dropped (same race guard as useAsync).
  const loadMore = async () => {
    if (!items || loadingMore) return;
    const startedAt = referrals.tracker.current();
    setLoadingMore(true);
    try {
      const page = await referralsApi.list({ q, status, limit: PAGE_SIZE, offset: items.length });
      if (referrals.tracker.current() !== startedAt) return;
      referrals.setData((d) => {
        const seen = new Set(d.items.map((r) => r.id));
        return { items: [...d.items, ...page.items.filter((r) => !seen.has(r.id))], total: page.total };
      });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setLoadingMore(false);
    }
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
  };

  const onRefresh = () => {
    referrals.refresh();
    openings.refresh();
    counts.reload();
  };

  const header = (
    <View style={[styles.dark, { paddingTop: insets.top + 16 }]}>
      <View style={styles.darkRow}>
        <View>
          <Text style={styles.eyebrow}>{t("cdc.eyebrow")}</Text>
          <Text style={styles.darkTitle} accessibilityRole="header">
            {t("cdc.dashboard")}
          </Text>
        </View>
        <View style={styles.darkActions}>
          <IconButton
            variant="dark"
            icon={searchOpen ? X : Search}
            onPress={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
            accessibilityLabel={searchOpen ? t("cdc.searchClose") : t("cdc.searchOpen")}
          />
          <IconButton variant="dark" icon={CircleUser} onPress={() => router.push("/cdc/profile")} accessibilityLabel={t("nav.profile")} />
        </View>
      </View>
      {searchOpen && (
        <Input
          dark
          autoFocus
          placeholder={t("cdc.searchPlaceholder")}
          value={query}
          onChangeText={(v) => {
            setQuery(v);
            setTab("referrals");
          }}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel={t("cdc.searchOpen")}
        />
      )}
      <Segmented
        dark
        value={tab}
        onChange={setTab}
        options={[
          { value: "referrals", label: t("cdc.tabReferrals", { count: total ?? "…" }) },
          { value: "openings", label: t("cdc.tabOpenings", { count: openings.data?.length ?? "…" }) },
        ]}
      />
    </View>
  );

  return (
    <Screen
      header={header}
      refreshing={referrals.refreshing || openings.refreshing}
      onRefresh={onRefresh}
      bottomSpace={96}
      footer={
        <Fab icon={Plus} onPress={() => router.push("/cdc/openings/new")}>
          {t("cdc.postOpening")}
        </Fab>
      }
    >
      {pending > 0 && (
        <Notice
          icon="users"
          tone="warning"
          action={<TextLink onPress={() => router.navigate("/cdc/alumni")}>{t("cdc.review")}</TextLink>}
        >
          {t("cdc.pendingNotice", { accounts: t("count.alumniAccount", { count: pending }) })}
        </Notice>
      )}

      {tab === "referrals" ? (
        <>
          <View style={styles.filterRow}>
            <Text style={textStyles.eyebrow}>{q ? t("cdc.resultsFor", { q }) : t("cdc.latest")}</Text>
            <View style={styles.chips}>
              {STATUS_FILTERS.map((value) => (
                <Chip
                  key={value || "all"}
                  small
                  label={value ? t(`referralStatus.${value}`) : t("cdc.filterAll")}
                  active={status === value}
                  onPress={() => setStatus(value)}
                />
              ))}
            </View>
          </View>
          {referrals.loading && !items ? (
            <InlineLoader />
          ) : referrals.error && !items ? (
            <ErrorState error={referrals.error} onRetry={referrals.reload} />
          ) : items.length === 0 ? (
            <EmptyState title={q || status ? t("cdc.noMatching") : t("cdc.noReferrals")} body={t("cdc.noReferralsBody")} />
          ) : (
            <>
              {total > items.length && (
                <Notice icon="info">{t("cdc.truncated", { shown: items.length, total })}</Notice>
              )}
              {items.map((r) => (
                <ReferralCard key={r.id} referral={r} showAlumni onPress={() => router.push(`/cdc/referrals/${r.id}`)} />
              ))}
              {total > items.length && (
                <Button variant="secondary" block loading={loadingMore} onPress={loadMore}>
                  {t("cdc.loadMore")}
                </Button>
              )}
            </>
          )}
        </>
      ) : openings.loading && !openings.data ? (
        <InlineLoader />
      ) : openings.error && !openings.data ? (
        <ErrorState error={openings.error} onRetry={openings.reload} />
      ) : openings.data.length === 0 ? (
        <EmptyState title={t("cdc.noOpenings")} body={t("cdc.noOpeningsBody")} />
      ) : (
        openings.data.map((o) => <OpeningCard key={o.id} opening={o} variant="cdc" />)
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  dark: { gap: 14, paddingHorizontal: layout.gutter, paddingBottom: 16, backgroundColor: colors.headerDark },
  darkRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  eyebrow: { fontFamily: fonts.regular, fontSize: 13, color: "rgba(255,255,255,0.7)" },
  darkTitle: { fontFamily: fonts.heading, fontSize: 26, lineHeight: 32, color: colors.white },
  darkActions: { flexDirection: "row", gap: 8 },
  filterRow: { gap: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
});
