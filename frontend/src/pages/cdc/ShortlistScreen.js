import { useLocalSearchParams } from "expo-router";
import { ChevronDown, ChevronUp, RotateCcw, Sparkles } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { openingsApi } from "../../api/openings";
import { textStyles } from "../../components/AppText";
import Button from "../../components/Button";
import CandidateCard from "../../components/CandidateCard";
import Card from "../../components/Card";
import { EmptyState, ErrorState, Notice, Spinner } from "../../components/Feedback";
import { Screen, TopBar } from "../../components/Layout";
import { useToast } from "../../context/ToastContext";
import { useAsync } from "../../hooks/useAsync";
import { colors, fonts, radius } from "../../theme";
import { isScoring, POLL_MS } from "../../utils/shortlist";
import { t } from "../../utils/strings";

// Grey blocks in the shape of the cards, while the first load runs.
function SkeletonCard() {
  return (
    <Card>
      <View style={styles.skeletonRow}>
        <View style={styles.skeletonCircle} />
        <View style={{ flex: 1, gap: 8 }}>
          <View style={[styles.skeletonLine, { width: "55%" }]} />
          <View style={[styles.skeletonLine, { width: "90%" }]} />
          <View style={[styles.skeletonLine, { width: "70%" }]} />
        </View>
      </View>
    </Card>
  );
}

function statsLine(stats) {
  const parts = [t("shortlist.statsApplied", { count: stats.total }), t("shortlist.statsScored", { count: stats.scored })];
  const inProgress = stats.pending + stats.processing;
  if (inProgress) parts.push(t("shortlist.statsProcessing", { count: inProgress }));
  if (stats.failed) parts.push(t("shortlist.statsFailed", { count: stats.failed }));
  return parts.join(" · ");
}

// The CDC's AI shortlist for one opening (/cdc/openings/[id]/shortlist).
export default function ShortlistScreen() {
  const { id } = useLocalSearchParams();
  const toast = useToast();
  const [retrying, setRetrying] = useState(false);
  const [showRejected, setShowRejected] = useState(false);
  const { data, error, loading, reload, refresh, refreshing } = useAsync(() => openingsApi.shortlist(id), [id]);
  const scoring = isScoring(data?.stats);

  // While resumes are being scored, refresh every POLL_MS. The cards stay on screen during
  // each refresh (no spinner, no layout shift); polling stops when scoring ends or on leaving.
  useEffect(() => {
    if (!scoring) return undefined;
    const timer = setInterval(reload, POLL_MS);
    return () => clearInterval(timer);
  }, [scoring, reload]);

  const header = <TopBar title={t("shortlist.title")} fallback={`/cdc/openings/${id}/applicants`} />;

  if (loading && !data) {
    return (
      <Screen header={header}>
        <View style={styles.column}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen header={header}>
        <ErrorState error={error} onRetry={reload} />
      </Screen>
    );
  }

  const { opening, stats, shortlist, rejected_overqualified: rejected, below_threshold_count: below } = data;
  const minScore = data.min_skill_score;
  const emailSubject = t("shortlist.emailSubject", { role: opening.role, company: opening.company });

  const retry = async () => {
    setRetrying(true);
    try {
      const { queued } = await openingsApi.rescore(id);
      toast.info(t("shortlist.retried", { count: queued }));
      await reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setRetrying(false);
    }
  };

  return (
    <Screen header={header} refreshing={refreshing} onRefresh={refresh}>
      <View style={styles.column}>
        <Card>
          <Text style={textStyles.cardTitleLg} accessibilityRole="header">
            {opening.role} · {opening.company}
          </Text>
          <Text style={[textStyles.metaStrong, styles.stats]} accessibilityLiveRegion="polite">
            {statsLine(stats)}
          </Text>
          {opening.required_skills.length ? (
            <Text style={[textStyles.meta, { marginTop: 4 }]}>
              {t("applicants.skillsLine", { skills: opening.required_skills.join(", ") })}
            </Text>
          ) : null}
          {stats.failed > 0 ? (
            <View style={styles.retry}>
              <Button
                variant="secondary"
                size="sm"
                icon={RotateCcw}
                loading={retrying}
                onPress={retry}
                accessibilityLabel={t("shortlist.retryLabel")}
              >
                {t("shortlist.retry")}
              </Button>
              {data.last_error ? (
                <Text style={textStyles.meta}>{t("shortlist.lastError", { message: data.last_error })}</Text>
              ) : null}
            </View>
          ) : null}
        </Card>

        {scoring ? (
          <View style={styles.scoring}>
            <Spinner />
            <Text style={[textStyles.meta, { flex: 1 }]}>{t("shortlist.scoring")}</Text>
          </View>
        ) : null}

        {stats.total === 0 ? (
          <EmptyState icon={Sparkles} title={t("shortlist.empty")} body={t("shortlist.emptyBody")} />
        ) : (
          <>
            <Text style={textStyles.eyebrow}>{t("shortlist.top", { count: opening.shortlist_size })}</Text>
            {shortlist.map((candidate) => (
              <CandidateCard
                key={candidate.application_id}
                candidate={candidate}
                rank={candidate.rank}
                emailSubject={emailSubject}
              />
            ))}
            {/* Only once scoring is done: until then more applicants may still make the bar. */}
            {!scoring && shortlist.length < opening.shortlist_size && stats.scored > 0 ? (
              <Notice icon="info">
                {shortlist.length
                  ? t("shortlist.onlyMet", { count: shortlist.length, min: minScore })
                  : t("shortlist.noneMet", { min: minScore })}
              </Notice>
            ) : null}
            {below > 0 ? <Text style={textStyles.meta}>{t("shortlist.belowBar", { count: below })}</Text> : null}
            {stats.without_resume > 0 ? (
              <Text style={textStyles.meta}>{t("shortlist.withoutResume", { count: stats.without_resume })}</Text>
            ) : null}

            {rejected.length ? (
              <View style={styles.rejected}>
                <Pressable
                  onPress={() => setShowRejected((open) => !open)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showRejected }}
                  style={({ pressed }) => [styles.rejectedHead, pressed && styles.rejectedHeadPressed]}
                >
                  <Text style={styles.rejectedTitle}>{t("shortlist.rejected", { count: rejected.length })}</Text>
                  {showRejected ? (
                    <ChevronUp size={18} color={colors.muted} />
                  ) : (
                    <ChevronDown size={18} color={colors.muted} />
                  )}
                </Pressable>
                {showRejected
                  ? rejected.map((candidate) => (
                      <CandidateCard key={candidate.application_id} candidate={candidate} emailSubject={emailSubject} />
                    ))
                  : null}
              </View>
            ) : null}
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Phones: full width. Tablets: a centred column.
  column: { width: "100%", maxWidth: 896, alignSelf: "center", gap: 14 },
  stats: { marginTop: 6 },
  retry: { gap: 6, marginTop: 12 },
  scoring: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: colors.infoSoft,
    borderRadius: radius.sm,
  },
  rejected: { gap: 10 },
  rejectedHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    minHeight: 46,
    paddingHorizontal: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  rejectedHeadPressed: { backgroundColor: colors.surfaceAlt },
  rejectedTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  skeletonRow: { flexDirection: "row", gap: 14 },
  skeletonCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.segmented },
  skeletonLine: { height: 12, borderRadius: radius.xs, backgroundColor: colors.segmented },
});
