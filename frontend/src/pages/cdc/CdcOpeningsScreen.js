import { router } from "expo-router";
import { Plus } from "lucide-react-native";
import { useState } from "react";
import { openingsApi } from "../../api/openings";
import Button from "../../components/Button";
import { EmptyState, ErrorState, InlineLoader } from "../../components/Feedback";
import { PageHead, Screen } from "../../components/Layout";
import OpeningCard from "../../components/OpeningCard";
import Segmented from "../../components/Segmented";
import { t } from "../../utils/strings";
import { useAsync, useReloadOnFocus } from "../../hooks/useAsync";

export default function CdcOpeningsScreen() {
  const [status, setStatus] = useState("open");
  // Switching Open / Closed / All quickly can't show the wrong list: useAsync keeps only the latest.
  const { data, error, loading, reload, refresh, refreshing } = useAsync(() => openingsApi.list(status || undefined), [status]);
  useReloadOnFocus(reload);

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <PageHead
        title={t("cdcOpenings.title")}
        right={
          <Button size="sm" icon={Plus} onPress={() => router.push("/cdc/openings/new")}>
            {t("cdc.postOpening")}
          </Button>
        }
      />
      <Segmented
        value={status}
        onChange={setStatus}
        options={[
          { value: "open", label: t("cdcOpenings.open") },
          { value: "closed", label: t("cdcOpenings.closed") },
          { value: "", label: t("cdcOpenings.all") },
        ]}
      />
      {loading && !data ? (
        <InlineLoader />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data.length === 0 ? (
        <EmptyState title={t("cdcOpenings.empty")} body={t("cdcOpenings.emptyBody")} />
      ) : (
        data.map((o) => <OpeningCard key={o.id} opening={o} variant="cdc" />)
      )}
    </Screen>
  );
}
