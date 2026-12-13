import { router } from "expo-router";
import { useRef, useState } from "react";
import { Text, View } from "react-native";
import Button, { TextLink } from "../../components/Button";
import { Notice } from "../../components/Feedback";
import { Input } from "../../components/FormFields";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { t } from "../../utils/strings";
import { validateLogin } from "../../utils/validators";
import AuthShell, { authStyles } from "./AuthShell";

export default function LoginScreen() {
  const { login } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ identifier: "", password: "" });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef(null);

  const set = (name) => (value) => {
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }));
  };

  const submit = async () => {
    const found = validateLogin(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setLoading(true);
    setServerError("");
    try {
      // The root navigator's guards move a signed-in user to their role's home.
      await login(form.identifier.trim(), form.password);
    } catch (err) {
      setServerError(err.message);
      setLoading(false);
    }
  };

  return (
    <AuthShell foot={<Notice icon="lock" tone="plain">{t("auth.footNotice")}</Notice>}>
      <View>
        <Text style={authStyles.heading} accessibilityRole="header">
          {t("auth.welcome")}
        </Text>
        <Text style={authStyles.sub}>{t("auth.signInSub")}</Text>
      </View>
      <Input
        label={t("auth.identifier")}
        placeholder={t("auth.identifierPlaceholder")}
        value={form.identifier}
        onChangeText={set("identifier")}
        error={errors.identifier && t(errors.identifier)}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        keyboardType="email-address"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        submitBehavior="submit"
      />
      <Input
        ref={passwordRef}
        label={t("auth.password")}
        placeholder="••••••••"
        value={form.password}
        onChangeText={set("password")}
        error={errors.password && t(errors.password)}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {serverError ? (
        <Text style={authStyles.formError} accessibilityRole="alert">
          {serverError}
        </Text>
      ) : null}
      <Button block loading={loading} onPress={submit}>
        {t("auth.signIn")}
      </Button>
      <View style={authStyles.links}>
        <TextLink onPress={() => toast.info(t("auth.forgotInfo"))}>{t("auth.forgot")}</TextLink>
        <TextLink onPress={() => router.push("/register")}>{t("auth.newAlumni")}</TextLink>
      </View>
      <View style={authStyles.linksCenter}>
        <TextLink onPress={() => router.push("/invite")}>{t("auth.haveInvite")}</TextLink>
      </View>
    </AuthShell>
  );
}
