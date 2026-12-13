import { router } from "expo-router";
import { Compass } from "lucide-react-native";
import Button from "../components/Button";
import { EmptyState } from "../components/Feedback";
import { Screen } from "../components/Layout";
import { t } from "../utils/strings";

export default function NotFoundScreen() {
  return (
    <Screen>
      <EmptyState
        icon={Compass}
        title={t("common.couldntLoad")}
        action={<Button onPress={() => router.replace("/")}>{t("common.goBack")}</Button>}
      />
    </Screen>
  );
}
