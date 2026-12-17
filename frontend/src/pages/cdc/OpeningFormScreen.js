import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { openingsApi } from "../../api/openings";
import { textStyles } from "../../components/AppText";
import Button from "../../components/Button";
import Card from "../../components/Card";
import { ErrorState, Notice, PageLoader } from "../../components/Feedback";
import { DateField, Input, TextArea } from "../../components/FormFields";
import { ActionBar, Screen, TopBar } from "../../components/Layout";
import Segmented from "../../components/Segmented";
import SkillInput from "../../components/SkillInput";
import { useToast } from "../../context/ToastContext";
import { colors, fonts } from "../../theme";
import { t } from "../../utils/strings";
import { OPENING_TYPES } from "../../utils/constants";
import { todayISO } from "../../utils/format";
import { DEFAULT_SHORTLIST_SIZE, SHORTLIST_SIZES } from "../../utils/shortlist";
import { openingChanges, validateOpening } from "../../utils/validators";

const year = new Date().getFullYear();

const EMPTY = {
  type: "hiring_drive",
  company: "",
  role: "",
  interview_date: "",
  apply_by: "",
  location: "",
  batch_from: String(year - 4),
  batch_to: String(year - 1),
  description: "",
  required_skills: [],
  shortlist_size: DEFAULT_SHORTLIST_SIZE,
};

const toForm = (o) => ({
  type: o.type,
  company: o.company,
  role: o.role,
  interview_date: o.interview_date || "",
  apply_by: o.apply_by,
  location: o.location,
  batch_from: String(o.batch_from),
  batch_to: String(o.batch_to),
  description: o.description || "",
  required_skills: o.required_skills || [],
  shortlist_size: o.shortlist_size || DEFAULT_SHORTLIST_SIZE,
});

const toPayload = (f) => ({
  type: f.type,
  company: f.company.trim(),
  role: f.role.trim(),
  interview_date: f.interview_date || null,
  apply_by: f.apply_by,
  location: f.location.trim(),
  batch_from: Number(f.batch_from),
  batch_to: Number(f.batch_to),
  description: f.description.trim() || null,
  required_skills: f.required_skills,
  shortlist_size: f.shortlist_size,
});

// Post an opening (/cdc/openings/new) or edit one (/cdc/openings/[id]/edit).
export default function OpeningFormScreen() {
  const { id } = useLocalSearchParams();
  const editing = Boolean(id);
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [original, setOriginal] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    if (!editing) return;
    let active = true;
    openingsApi
      .get(id)
      .then((o) => {
        if (!active) return;
        setForm(toForm(o));
        setOriginal(o);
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

  const submit = async () => {
    // When editing, the date rules apply only if a date actually changed.
    const found = validateOpening(form, todayISO(), editing ? original : null);
    setErrors(found);
    if (Object.keys(found).length) {
      toast.error(t("common.fixFields"));
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const changes = openingChanges(toPayload(form), original);
        if (!Object.keys(changes).length) {
          toast.info(t("openingForm.noChanges"));
          setSaving(false);
          return;
        }
        await openingsApi.update(id, changes);
        toast.success(t("openingForm.updated"));
        if (router.canGoBack()) router.back();
        else router.replace(`/cdc/openings/${id}/applicants`);
      } else {
        const created = await openingsApi.create(toPayload(form));
        toast.success(t("openingForm.published"));
        router.replace(`/cdc/openings/${created.id}/applicants`);
      }
    } catch (e) {
      toast.error(e.message);
      setSaving(false);
    }
  };

  const title = editing ? t("openingForm.editTitle") : t("openingForm.newTitle");
  const header = <TopBar title={title} fallback="/cdc/openings" />;
  if (loading) return <Screen header={header}><PageLoader /></Screen>;
  if (loadError) {
    return (
      <Screen header={header}>
        <ErrorState error={loadError} />
      </Screen>
    );
  }

  // A date picked from a past opening may be before today: allow keeping it when editing.
  const applyByMin = editing && original?.apply_by < todayISO() ? undefined : todayISO();

  return (
    <Screen
      header={header}
      keyboard
      footer={
        <ActionBar>
          <Button block loading={saving} onPress={submit}>
            {editing ? t("openingForm.saveChanges") : t("openingForm.publish")}
          </Button>
        </ActionBar>
      }
    >
      <Card style={styles.form}>
        <View style={{ gap: 6 }}>
          <Text style={textStyles.fieldLabel}>{t("openingForm.type")}</Text>
          <Segmented
            value={form.type}
            onChange={set("type")}
            options={OPENING_TYPES.map((o) => ({ value: o.value, label: t(`openingType.${o.value}`) }))}
          />
        </View>
        <View style={styles.row}>
          <Input
            style={styles.half}
            label={t("openingForm.company")}
            placeholder={t("openingForm.companyPlaceholder")}
            value={form.company}
            onChangeText={set("company")}
            error={err("company")}
          />
          <Input
            style={styles.half}
            label={t("openingForm.role")}
            placeholder={t("openingForm.rolePlaceholder")}
            value={form.role}
            onChangeText={set("role")}
            error={err("role")}
          />
        </View>
        <View style={styles.row}>
          <DateField
            style={styles.half}
            label={t("common.optional", { label: t("openingForm.interviewDate") })}
            value={form.interview_date}
            onChange={set("interview_date")}
            minimumDate={form.apply_by || todayISO()}
            error={err("interview_date")}
            clearable
          />
          <DateField
            style={styles.half}
            label={t("openingForm.applyBy")}
            value={form.apply_by}
            onChange={set("apply_by")}
            minimumDate={applyByMin}
            error={err("apply_by")}
          />
        </View>
        <Input
          label={t("openingForm.location")}
          placeholder={t("openingForm.locationPlaceholder")}
          value={form.location}
          onChangeText={set("location")}
          error={err("location")}
        />
        <View style={styles.row}>
          <Input
            style={styles.half}
            label={t("openingForm.batchFrom")}
            value={form.batch_from}
            onChangeText={(v) => set("batch_from")(v.replace(/[^\d]/g, ""))}
            error={err("batch_from")}
            keyboardType="number-pad"
            maxLength={4}
          />
          <Input
            style={styles.half}
            label={t("openingForm.batchTo")}
            value={form.batch_to}
            onChangeText={(v) => set("batch_to")(v.replace(/[^\d]/g, ""))}
            error={err("batch_to")}
            keyboardType="number-pad"
            maxLength={4}
          />
        </View>
        <TextArea
          label={t("common.optional", { label: t("openingForm.description") })}
          rows={5}
          maxLength={4000}
          value={form.description}
          onChangeText={set("description")}
          placeholder={t("openingForm.descriptionPlaceholder")}
        />
        <SkillInput
          label={t("openingForm.skills")}
          hint={t("openingForm.skillsHint")}
          placeholder={t("openingForm.skillsPlaceholder")}
          value={form.required_skills}
          onChange={set("required_skills")}
          error={err("required_skills")}
        />
        <View style={{ gap: 6 }}>
          <Text style={textStyles.fieldLabel}>{t("openingForm.shortlistSize")}</Text>
          <Segmented
            value={form.shortlist_size}
            onChange={set("shortlist_size")}
            accessibilityLabel={t("openingForm.shortlistSize")}
            options={SHORTLIST_SIZES.map((size) => ({ value: size, label: String(size) }))}
          />
          <Text style={err("shortlist_size") ? textStyles.error : styles.hint}>
            {err("shortlist_size") || t("openingForm.shortlistHint")}
          </Text>
        </View>
      </Card>
      <Notice icon="users">{t("openingForm.notice")}</Notice>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 14 },
  row: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  half: { flex: 1 },
  hint: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.muted },
});
