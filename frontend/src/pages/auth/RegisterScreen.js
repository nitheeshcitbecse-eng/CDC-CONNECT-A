import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { inviteApi } from "../../api/invite";
import Button, { TextLink } from "../../components/Button";
import { ErrorState, InlineLoader, Notice } from "../../components/Feedback";
import { Input, Select } from "../../components/FormFields";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { t } from "../../utils/strings";
import { ALUMNI_BATCHES, BRANCHES } from "../../utils/constants";
import { useAsync } from "../../hooks/useAsync";
import { validateRegister } from "../../utils/validators";
import AuthShell, { authStyles } from "./AuthShell";

const EMPTY = {
  name: "",
  roll_number: "",
  email: "",
  phone: "",
  batch: "",
  branch: "",
  company: "",
  designation: "",
  password: "",
  confirm_password: "",
};

// Also serves join/[token]: alumni who register through the CDC's invite link are verified at once.
export default function RegisterScreen({ token }) {
  const { register } = useAuth();
  const toast = useToast();
  const invite = useAsync(() => (token ? inviteApi.check(token) : Promise.resolve(null)), [token]);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (name) => (value) => {
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }));
  };
  const err = (name) => errors[name] && t(errors[name]);

  const submit = async () => {
    const found = validateRegister(form);
    setErrors(found);
    if (Object.keys(found).length) {
      toast.error(t("common.fixFields"));
      return;
    }
    setLoading(true);
    setServerError("");
    try {
      // Trim before sending: the server rejects a phone number with a stray trailing space.
      await register({
        name: form.name.trim(),
        roll_number: form.roll_number.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        batch: Number(form.batch),
        branch: form.branch,
        company: form.company.trim() || null,
        designation: form.designation.trim() || null,
        password: form.password,
        invite_token: token || undefined,
      });
      toast.success(token ? t("auth.welcomeInvited") : t("auth.welcomePending"));
    } catch (e) {
      setServerError(e.message);
      setLoading(false);
    }
  };

  const toLogin = () => router.replace("/login");

  if (token && !invite.data) {
    return (
      <AuthShell compact>
        {invite.error ? <ErrorState error={invite.error} onRetry={invite.reload} /> : <InlineLoader />}
      </AuthShell>
    );
  }

  if (token && !invite.data.valid) {
    return (
      <AuthShell compact>
        <View>
          <Text style={authStyles.heading} accessibilityRole="header">
            {t("auth.inviteExpiredTitle")}
          </Text>
          <Text style={authStyles.sub}>{t("auth.inviteExpiredBody")}</Text>
        </View>
        <Button block onPress={() => router.replace("/register")}>
          {t("auth.registerNormally")}
        </Button>
        <View style={authStyles.linksCenter}>
          <TextLink onPress={toLogin}>{t("auth.alreadyRegistered")}</TextLink>
        </View>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      compact
      foot={<Notice icon="lock" tone="plain">{token ? t("auth.invitedFootNotice") : t("auth.footNotice")}</Notice>}
    >
      <View>
        <Text style={authStyles.heading} accessibilityRole="header">
          {token ? t("auth.invitedTitle") : t("auth.createTitle")}
        </Text>
        <Text style={authStyles.sub}>{token ? t("auth.invitedSub") : t("auth.createSub")}</Text>
      </View>
      <Input label={t("auth.fullName")} value={form.name} onChangeText={set("name")} error={err("name")} autoComplete="name" textContentType="name" />
      <Input
        label={t("auth.rollNumber")}
        value={form.roll_number}
        onChangeText={set("roll_number")}
        error={err("roll_number")}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      <Input
        label={t("auth.phone")}
        placeholder={t("auth.phonePlaceholder")}
        value={form.phone}
        onChangeText={set("phone")}
        error={err("phone")}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
      />
      <Input
        label={t("auth.email")}
        value={form.email}
        onChangeText={set("email")}
        error={err("email")}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
      />
      <View style={authStyles.row}>
        <Select
          style={authStyles.half}
          label={t("auth.batchPassed")}
          value={form.batch}
          onChange={set("batch")}
          error={err("batch")}
          options={ALUMNI_BATCHES.map((y) => ({ value: y, label: String(y) }))}
        />
        <Select
          style={authStyles.half}
          label={t("auth.branch")}
          value={form.branch}
          onChange={set("branch")}
          error={err("branch")}
          options={BRANCHES.map((b) => ({ value: b, label: b }))}
        />
      </View>
      <Input label={t("common.optional", { label: t("auth.company") })} value={form.company} onChangeText={set("company")} />
      <Input label={t("common.optional", { label: t("auth.designation") })} value={form.designation} onChangeText={set("designation")} />
      <Input
        label={t("auth.password")}
        value={form.password}
        onChangeText={set("password")}
        error={err("password")}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Input
        label={t("auth.confirmPassword")}
        value={form.confirm_password}
        onChangeText={set("confirm_password")}
        error={err("confirm_password")}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      {serverError ? (
        <Text style={authStyles.formError} accessibilityRole="alert">
          {serverError}
        </Text>
      ) : null}
      <Button block loading={loading} onPress={submit}>
        {t("auth.createAccount")}
      </Button>
      <View style={authStyles.linksCenter}>
        <TextLink onPress={toLogin}>{t("auth.alreadyRegistered")}</TextLink>
      </View>
    </AuthShell>
  );
}
