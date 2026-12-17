import { useCallback, useState } from "react";
import { openingsApi } from "../../api/openings";
import ApplyResumeSheet from "../../components/ApplyResumeSheet";
import { EmptyState, ErrorState, PageLoader } from "../../components/Feedback";
import { Screen, TopBar } from "../../components/Layout";
import OpeningCard from "../../components/OpeningCard";
import Segmented from "../../components/Segmented";
import { t } from "../../utils/strings";
import { replaceById } from "../../utils/format";
import { useAsync, useReloadOnFocus } from "../../hooks/useAsync";
import { useApply } from "../../hooks/useApply";

// "See all" from Home: every opening for the alumnus's batch, plus the ones they applied to.
export default function OpeningsScreen() {
  const [tab, setTab] = useState("all");
  const openings = useAsync(() => openingsApi.list(), []);
  const { setData } = openings;
  const onUpdated = useCallback((o) => setData((list) => replaceById(list, o)), [setData]);
  const { apply, busyId, sheet } = useApply(onUpdated);
  useReloadOnFocus(openings.reload);

  const header = <TopBar title={t("openings.title")} fallback="/home" />;
  if (openings.loading && !openings.data) return <Screen header={header}><PageLoader /></Screen>;

  const all = openings.data || [];
  const list = all.filter((o) => tab === "all" || o.has_applied);
  const appliedCount = all.filter((o) => o.has_applied).length;

  return (
    <Screen header={header} refreshing={openings.refreshing} onRefresh={openings.refresh}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "all", label: t("openings.all", { count: all.length }) },
          { value: "applied", label: t("openings.applied", { count: appliedCount }) },
        ]}
      />
      {openings.error && !openings.data ? (
        <ErrorState error={openings.error} onRetry={openings.reload} />
      ) : list.length === 0 ? (
        <EmptyState title={tab === "applied" ? t("openings.notApplied") : t("home.noOpenings")} body={t("openings.emptyBody")} />
      ) : (
        list.map((o) => <OpeningCard key={o.id} opening={o} onApply={apply} applying={busyId === o.id} />)
      )}
      <ApplyResumeSheet {...sheet} />
    </Screen>
  );
}
