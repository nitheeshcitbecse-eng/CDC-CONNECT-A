import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { ClipboardPaste } from "lucide-react-native";
import { useState } from "react";
import { Text, View } from "react-native";
import Button, { TextLink } from "../../components/Button";
import { Input } from "../../components/FormFields";
import { t } from "../../utils/strings";
import { extractInviteToken } from "../../utils/invite";
import AuthShell, { authStyles } from "./AuthShell";

// For alumni who received the CDC's join link in a chat and want to use it in the app.
export default function JoinInviteScreen() {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  const go = (text = value) => {
    const token = extractInviteToken(text);
    if (!token) {
      setError(t("auth.joinInvalid"));
      return;
    }
    router.replace(`/join/${token}`);
  };

  const paste = async () => {
    const text = await Clipboard.getStringAsync().catch(() => "");
    if (text) {
      setValue(text);
      setError("");
      if (extractInviteToken(text)) go(text);
    }
  };

  return (
    <AuthShell compact>
      <View>
        <Text style={authStyles.heading} accessibilityRole="header">
          {t("auth.joinTitle")}
        </Text>
        <Text style={authStyles.sub}>{t("auth.joinSub")}</Text>
      </View>
      <Input
        label={t("auth.joinField")}
        placeholder={t("auth.joinPlaceholder")}
        value={value}
        onChangeText={(v) => {
          setValue(v);
          setError("");
        }}
        error={error}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="go"
        onSubmitEditing={() => go()}
      />
      <View style={authStyles.row}>
        <Button variant="secondary" icon={ClipboardPaste} onPress={paste} style={authStyles.half} block>
          {t("auth.paste")}
        </Button>
        <Button onPress={() => go()} style={authStyles.half} block disabled={!value.trim()}>
          {t("auth.joinContinue")}
        </Button>
      </View>
      <View style={authStyles.linksCenter}>
        <TextLink onPress={() => router.replace("/login")}>{t("auth.alreadyRegistered")}</TextLink>
      </View>
    </AuthShell>
  );
}
