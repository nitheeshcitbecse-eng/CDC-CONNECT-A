import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Camera, KeyRound, LogOut } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { authApi } from "../api/auth";
import { textStyles } from "../components/AppText";
import Avatar from "../components/Avatar";
import Badge from "../components/Badge";
import Button from "../components/Button";
import Card from "../components/Card";
import { Input, Select } from "../components/FormFields";
import { PageHead, Screen, TopBar } from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { t } from "../utils/strings";
import { colors } from "../theme";
import { alumniBatchOptions, BRANCHES } from "../utils/constants";
import { validateProfile } from "../utils/validators";

const STATUS_TONE = { verified: "green", pending: "amber", rejected: "red" };

const formFrom = (user) => ({
  name: user.name || "",
  email: user.email || "",
  phone: user.phone || "",
  batch: user.batch || "",
  branch: user.branch || "",
  company: user.company || "",
  designation: user.designation || "",
});

// Shrinks and re-encodes the picked photo as JPEG: the API takes PNG/JPEG/WebP under 2 MB,
// and iOS photos are often HEIC.
async function prepareAvatar(uri) {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width: 512 });
  const image = await context.renderAsync();
  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  return { uri: result.uri, name: "avatar.jpg", type: "image/jpeg" };
}

// Alumni: a tab. CDC: a pushed screen from the dashboard header.
export default function ProfileScreen() {
  const { user, setUser, logout, isCdc } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState(() => formFrom(user));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "" });
  const [pwSaving, setPwSaving] = useState(false);

  // Pick up account changes made elsewhere (refreshed when the app came back, or just saved),
  // but never throw away edits the user hasn't saved yet.
  const synced = useRef(form);
  useEffect(() => {
    const next = formFrom(user);
    const previous = JSON.stringify(synced.current);
    setForm((current) => (JSON.stringify(current) === previous ? next : current));
    synced.current = next;
  }, [user]);

  const set = (name) => (value) => {
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }));
  };
  const err = (name) => errors[name] && t(errors[name]);

  const save = async () => {
    const found = validateProfile(form, { isCdc });
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const payload = { name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() || null };
      if (!isCdc) {
        // Alumni can't clear name, email, phone, batch or branch (the validators make sure).
        Object.assign(payload, {
          batch: Number(form.batch),
          branch: form.branch,
          company: form.company.trim() || null,
          designation: form.designation.trim() || null,
        });
      }
      setUser(await authApi.updateProfile(payload));
      toast.success(t("profile.saved"));
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const changePhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      toast.error(t("profile.photoDenied"));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });
    if (result.canceled || !result.assets?.length) return;
    setUploading(true);
    try {
      const image = await prepareAvatar(result.assets[0].uri);
      setUser(await authApi.uploadAvatar(image));
      toast.success(t("profile.photoUpdated"));
    } catch (e) {
      toast.error(e.message);
    } finally {
      setUploading(false);
    }
  };

  const changePassword = async () => {
    if (pw.next.length < 8) {
      toast.error(t("profile.passwordShort"));
      return;
    }
    setPwSaving(true);
    try {
      await authApi.changePassword(pw.current, pw.next);
      setPw({ current: "", next: "" });
      toast.success(t("profile.passwordChanged"));
    } catch (e) {
      toast.error(e.message);
    } finally {
      setPwSaving(false);
    }
  };

  const signOut = () => {
    Alert.alert(t("profile.signOutTitle"), t("profile.signOutBody"), [
      { text: t("common.cancel"), style: "cancel" },
      // The root guards switch to the sign-in screen once the session is gone.
      { text: t("profile.signOut"), style: "destructive", onPress: () => logout() },
    ]);
  };

  const statusLabel =
    user.status === "verified" ? t("profile.verified") : user.status === "pending" ? t("profile.pending") : t("profile.rejected");

  return (
    <Screen header={isCdc ? <TopBar title={t("profile.title")} fallback="/cdc" /> : undefined} keyboard>
      {!isCdc && <PageHead title={t("profile.title")} />}

      <Card style={styles.head}>
        <View>
          <Avatar name={user.name} src={user.avatar_url} size={72} />
          <Pressable
            onPress={changePhoto}
            disabled={uploading}
            style={styles.avatarEdit}
            accessibilityRole="button"
            accessibilityLabel={t("profile.changePhoto")}
          >
            {uploading ? <ActivityIndicator size="small" color={colors.white} /> : <Camera size={14} color={colors.white} />}
          </Pressable>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={textStyles.cardTitle}>{user.name}</Text>
          <Text style={[textStyles.cardBody, { marginTop: 0 }]}>
            {isCdc ? t("profile.cdcSub") : t("profile.alumniSub", { roll: user.roll_number, batch: user.batch, branch: user.branch })}
          </Text>
          {!isCdc && (
            <Badge tone={STATUS_TONE[user.status]} style={{ marginTop: 6 }}>
              {statusLabel}
            </Badge>
          )}
        </View>
      </Card>

      <Card style={styles.form}>
        <Text style={textStyles.label}>{t("profile.details")}</Text>
        <Input label={t("auth.fullName")} value={form.name} onChangeText={set("name")} error={err("name")} autoComplete="name" />
        <Input
          label={t("auth.phone")}
          value={form.phone}
          onChangeText={set("phone")}
          error={err("phone")}
          keyboardType="phone-pad"
          autoComplete="tel"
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
        />
        {!isCdc && (
          <>
            <View style={styles.row}>
              <Select
                style={styles.half}
                label={t("profile.batch")}
                value={form.batch}
                onChange={set("batch")}
                error={err("batch")}
                options={alumniBatchOptions(user.batch)}
              />
              <Select
                style={styles.half}
                label={t("auth.branch")}
                value={form.branch}
                onChange={set("branch")}
                error={err("branch")}
                options={BRANCHES.map((b) => ({ value: b, label: b }))}
              />
            </View>
            <Input label={t("auth.company")} value={form.company} onChangeText={set("company")} />
            <Input label={t("auth.designation")} value={form.designation} onChangeText={set("designation")} />
          </>
        )}
        <Button loading={saving} onPress={save}>
          {t("profile.save")}
        </Button>
      </Card>

      <Card style={styles.form}>
        <Text style={textStyles.label}>{t("profile.passwordTitle")}</Text>
        <Input
          label={t("profile.currentPassword")}
          value={pw.current}
          onChangeText={(v) => setPw((p) => ({ ...p, current: v }))}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
        />
        <Input
          label={t("profile.newPassword")}
          value={pw.next}
          onChangeText={(v) => setPw((p) => ({ ...p, next: v }))}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <Button variant="secondary" icon={KeyRound} loading={pwSaving} disabled={!pw.current || !pw.next} onPress={changePassword}>
          {t("profile.updatePassword")}
        </Button>
      </Card>

      <Card style={styles.form}>
        <Button variant="danger" icon={LogOut} onPress={signOut}>
          {t("profile.signOut")}
        </Button>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatarEdit: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.white,
  },
  form: { gap: 14 },
  row: { flexDirection: "row", gap: 12 },
  half: { flex: 1 },
});
