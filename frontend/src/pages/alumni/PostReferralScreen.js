import { router, useLocalSearchParams } from "expo-router";
import { ScanText, Send } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { referralsApi } from "../../api/referrals";
import Button from "../../components/Button";
import Card from "../../components/Card";
import ChipSelect from "../../components/ChipSelect";
import { ErrorState, Notice, PageLoader, PendingState } from "../../components/Feedback";
import { DateField, Input, Select, TextArea } from "../../components/FormFields";
import { ActionBar, Screen, TopBar } from "../../components/Layout";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { t } from "../../utils/strings";
import { mergeScannedFields, pickJobPostImage, scanJobPost } from "../../utils/ocr/scanJobPost";
import { BRANCHES, JOB_TYPES, STUDENT_BATCHES } from "../../utils/constants";
import { todayISO } from "../../utils/format";
import { validateReferral } from "../../utils/validators";
import { usePendingCheck } from "../../hooks/usePendingCheck";

const EMPTY = {
  company: "",
  role: "",
  job_type: "full_time",
  location: "",
  referral_count: "1",
  apply_by: "",
  branches: [],
  batches: [],
  min_cgpa: "",
  jd_link: "",
  notes: "",
};

const toForm = (r) => ({
  company: r.company,
  role: r.role,
  job_type: r.job_type,
  location: r.location,
  referral_count: String(r.referral_count),
  apply_by: r.apply_by,
  branches: r.branches,
  batches: r.batches.map(Number),
  min_cgpa: r.min_cgpa == null ? "" : String(r.min_cgpa),
  jd_link: r.jd_link ?? "",
  notes: r.notes ?? "",
});

const toPayload = (f) => ({
  company: f.company.trim(),
  role: f.role.trim(),
  job_type: f.job_type,
  location: f.location.trim(),
  referral_count: Number(f.referral_count),
  apply_by: f.apply_by,
  branches: f.branches,
  batches: f.batches.map(Number),
  min_cgpa: f.min_cgpa === "" ? null : Number(f.min_cgpa),
  jd_link: f.jd_link.trim() || null,
  notes: f.notes.trim() || null,
});

// New referral (/referrals/new) and edit (/referrals/[id]/edit).
export default function PostReferralScreen() {
  const { id } = useLocalSearchParams();
  const editing = Boolean(id);
  const { isVerified } = useAuth();
  const toast = useToast();
  const pending = usePendingCheck();

  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState(null);
  const [scanning, setScanning] = useState(false);
  // The saved apply-by date. An expired referral keeps it when edited (e.g. to fix notes).
  const [savedApplyBy, setSavedApplyBy] = useState("");

  useEffect(() => {
    if (!editing) return;
    let active = true;
    referralsApi
      .get(id)
      .then((r) => {
        if (!active) return;
        setForm(toForm(r));
        setSavedApplyBy(r.apply_by);
      })
      .catch((e) => active && setLoadError(e))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [editing, id]);

  const set = (name) => (value) => {
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }));
  };
  const err = (name) => errors[name] && t(errors[name]);

  const runScan = async (source) => {
    try {
      const uri = await pickJobPostImage(source);
      if (!uri) return;
      setScanning(true);
      const { fields } = await scanJobPost(uri);
      setForm((f) => mergeScannedFields(f, fields, { editing }));
      setErrors({});
      toast.success(t("scan.done"));
    } catch (e) {
      toast.error(e.key ? t(e.key) : e.message || t("scan.failed"));
    } finally {
      setScanning(false);
    }
  };

  const chooseScan = () => {
    Alert.alert(t("scan.chooseTitle"), t("scan.chooseBody"), [
      { text: t("scan.camera"), onPress: () => runScan("camera") },
      { text: t("scan.library"), onPress: () => runScan("library") },
      { text: t("common.cancel"), style: "cancel" },
    ]);
  };

  const submit = async () => {
    // Only a newly picked date has to be in the future; keeping the saved one is fine.
    const found = validateReferral(form, todayISO(), { savedApplyBy: editing ? savedApplyBy : undefined });
    setErrors(found);
    if (Object.keys(found).length) {
      toast.error(t("common.fixFields"));
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await referralsApi.update(id, toPayload(form));
        toast.success(t("referralForm.updated"));
        if (router.canGoBack()) router.back();
        else router.replace("/my-posts");
      } else {
        await referralsApi.create(toPayload(form));
        toast.success(t("referralForm.sent"));
        // Like the web app: land on My posts, where the new referral is listed.
        router.dismissTo("/my-posts");
      }
    } catch (e) {
      toast.error(e.message);
      setSaving(false);
    }
  };

  const title = editing ? t("referralForm.editTitle") : t("referralForm.newTitle");
  const fallback = editing ? "/my-posts" : "/home";

  if (loading) return <Screen header={<TopBar title={title} fallback={fallback} />}><PageLoader /></Screen>;
  if (loadError) {
    return (
      <Screen header={<TopBar title={title} fallback={fallback} />}>
        <ErrorState error={loadError} />
      </Screen>
    );
  }

  // A pending alumnus can't post yet: show the clear state instead of a form that would fail.
  if (!editing && !isVerified) {
    return (
      <Screen header={<TopBar title={title} fallback={fallback} />}>
        <PendingState onCheck={pending.check} checking={pending.checking} />
      </Screen>
    );
  }

  const header = (
    <TopBar
      title={title}
      fallback={fallback}
      right={
        <Button variant="ghost" size="sm" icon={ScanText} loading={scanning} onPress={chooseScan} accessibilityLabel={t("scan.chooseTitle")}>
          {scanning ? t("referralForm.scanning") : t("referralForm.scan")}
        </Button>
      }
    />
  );
  const batchOptions = [...new Set([...STUDENT_BATCHES, ...form.batches.map(Number)])].sort();
  const expired = editing && savedApplyBy && savedApplyBy < todayISO() && form.apply_by === savedApplyBy;

  return (
    <Screen
      header={header}
      keyboard
      footer={
        <ActionBar>
          <Button block icon={Send} loading={saving} onPress={submit}>
            {editing ? t("referralForm.update") : t("referralForm.send")}
          </Button>
        </ActionBar>
      }
    >
      <Notice icon="lock">{t("referralForm.visibleNotice")}</Notice>
      {expired ? (
        <Notice tone="warning" icon="clock">
          {t("referralForm.expiredHint")}
        </Notice>
      ) : null}

      <Card style={styles.form}>
        <View style={styles.row}>
          <Input
            style={styles.half}
            label={t("referralForm.company")}
            placeholder={t("referralForm.companyPlaceholder")}
            value={form.company}
            onChangeText={set("company")}
            error={err("company")}
          />
          <Input
            style={styles.half}
            label={t("referralForm.role")}
            placeholder={t("referralForm.rolePlaceholder")}
            value={form.role}
            onChangeText={set("role")}
            error={err("role")}
          />
        </View>
        <View style={styles.row}>
          <Select
            style={styles.half}
            label={t("referralForm.jobType")}
            value={form.job_type}
            onChange={set("job_type")}
            options={JOB_TYPES.map((value) => ({ value, label: t(`jobType.${value}`) }))}
          />
          <Input
            style={styles.half}
            label={t("referralForm.location")}
            placeholder={t("referralForm.locationPlaceholder")}
            value={form.location}
            onChangeText={set("location")}
            error={err("location")}
          />
        </View>
        <View style={styles.row}>
          <Input
            style={styles.half}
            label={t("referralForm.count")}
            value={form.referral_count}
            onChangeText={(v) => set("referral_count")(v.replace(/[^\d]/g, ""))}
            error={err("referral_count")}
            keyboardType="number-pad"
            maxLength={3}
          />
          <DateField
            style={styles.half}
            label={t("referralForm.applyBy")}
            value={form.apply_by}
            onChange={set("apply_by")}
            minimumDate={todayISO()}
            error={err("apply_by")}
          />
        </View>
        <ChipSelect label={t("referralForm.branches")} options={BRANCHES} value={form.branches} onChange={set("branches")} error={err("branches")} />
        <ChipSelect label={t("referralForm.batches")} options={batchOptions} value={form.batches} onChange={set("batches")} error={err("batches")} />
        <Input
          label={t("common.optional", { label: t("referralForm.minCgpa") })}
          placeholder="7.5"
          value={form.min_cgpa}
          onChangeText={(v) => set("min_cgpa")(v.replace(",", ".").replace(/[^\d.]/g, ""))}
          error={err("min_cgpa")}
          keyboardType="decimal-pad"
          maxLength={5}
        />
        <Input
          label={t("common.optional", { label: t("referralForm.jdLink") })}
          placeholder={t("referralForm.jdPlaceholder")}
          value={form.jd_link}
          onChangeText={set("jd_link")}
          error={err("jd_link")}
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TextArea
          label={t("common.optional", { label: t("referralForm.notes") })}
          placeholder={t("referralForm.notesPlaceholder")}
          value={form.notes}
          onChangeText={set("notes")}
          maxLength={2000}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 14 },
  row: { flexDirection: "row", gap: 12 },
  half: { flex: 1 },
});
