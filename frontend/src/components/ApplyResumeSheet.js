import * as DocumentPicker from "expo-document-picker";
import { CheckCircle2, FileText, FileUp, X } from "lucide-react-native";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { openingsApi } from "../api/openings";
import { colors, fonts, radius } from "../theme";
import { checkResumeFile, formatFileSize, RESUME_MAX_MB, resumeUpload } from "../utils/shortlist";
import { t } from "../utils/strings";
import { textStyles } from "./AppText";
import Button from "./Button";

// Bottom sheet: pick a PDF resume, upload it with progress, then a success state.
// Server errors (already applied, scanned PDF, too large) show inline. Renders nothing without an opening.
export default function ApplyResumeSheet({ opening, onClose, onApplied }) {
  if (!opening) return null;
  // A fresh sheet (empty state) for every opening.
  return <ResumeSheet key={opening.id} opening={opening} onClose={onClose} onApplied={onApplied} />;
}

function ResumeSheet({ opening, onClose, onApplied }) {
  const insets = useSafeAreaInsets();
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(null); // null when idle, 0..1 while sending
  const [sent, setSent] = useState(false);
  const sending = progress !== null;

  const close = () => {
    if (!sending) onClose();
  };

  const pick = async () => {
    setError("");
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/pdf",
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      const problem = checkResumeFile(asset);
      if (problem) {
        setFile(null);
        setError(t(problem, { mb: RESUME_MAX_MB }));
        return;
      }
      setFile(asset);
    } catch {
      setError(t("apply.pickFailed"));
    }
  };

  const send = async () => {
    setError("");
    setProgress(0);
    try {
      await openingsApi.applyWithResume(opening.id, resumeUpload(file), setProgress);
      setSent(true);
      onApplied?.(opening);
    } catch (e) {
      setError(e.message);
    } finally {
      setProgress(null);
    }
  };

  const percent = Math.round((progress || 0) * 100);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel={t("apply.close")} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <Text style={textStyles.topbar} accessibilityRole="header">
              {sent ? t("apply.successTitle") : t("apply.title")}
            </Text>
            <Text style={textStyles.meta} numberOfLines={1}>
              {opening.role} · {opening.company}
            </Text>
          </View>
          <Pressable
            onPress={close}
            disabled={sending}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t("apply.close")}
          >
            <X size={22} color={sending ? colors.borderStrong : colors.ink} />
          </Pressable>
        </View>

        {sent ? (
          <View style={styles.success} accessibilityLiveRegion="polite">
            <View style={styles.successIcon}>
              <CheckCircle2 size={30} color={colors.success} />
            </View>
            <Text style={[textStyles.prose, styles.center]}>{t("apply.successBody")}</Text>
            <Button block onPress={onClose}>
              {t("apply.done")}
            </Button>
          </View>
        ) : (
          <View style={styles.body}>
            <Pressable
              onPress={pick}
              disabled={sending}
              accessibilityRole="button"
              accessibilityLabel={file ? t("apply.change") : t("apply.chooseLabel")}
              accessibilityHint={t("apply.chooseHint", { mb: RESUME_MAX_MB })}
              style={({ pressed }) => [styles.zone, file && styles.zoneChosen, pressed && styles.zonePressed]}
            >
              {file ? (
                <>
                  <FileText size={26} color={colors.primary} />
                  <Text style={styles.fileName} numberOfLines={1}>
                    {file.name}
                  </Text>
                  <Text style={textStyles.meta}>
                    {[formatFileSize(file.size), t("apply.change")].filter(Boolean).join(" · ")}
                  </Text>
                </>
              ) : (
                <>
                  <FileUp size={28} color={colors.primary} />
                  <Text style={styles.zoneTitle}>{t("apply.choose")}</Text>
                  <Text style={[textStyles.meta, styles.center]}>{t("apply.chooseHint", { mb: RESUME_MAX_MB })}</Text>
                </>
              )}
            </Pressable>

            {sending ? (
              <View style={styles.progressWrap} accessibilityLiveRegion="polite">
                <View
                  style={styles.track}
                  accessibilityRole="progressbar"
                  accessibilityValue={{ min: 0, max: 100, now: percent }}
                >
                  <View style={[styles.bar, { width: `${Math.max(4, percent)}%` }]} />
                </View>
                <Text style={textStyles.meta}>
                  {percent < 100 ? t("apply.uploading", { percent }) : t("apply.processing")}
                </Text>
              </View>
            ) : null}

            {error ? (
              <Text style={textStyles.error} accessibilityLiveRegion="assertive">
                {error}
              </Text>
            ) : null}

            <Text style={[textStyles.meta, styles.privacy]}>{t("apply.privacy")}</Text>
            <Button block loading={sending} disabled={!file} onPress={send}>
              {t("apply.send")}
            </Button>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(15, 23, 42, 0.4)" },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  body: { gap: 12, paddingTop: 16 },
  zone: {
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 150,
    paddingHorizontal: 20,
    paddingVertical: 20,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
  },
  zoneChosen: { borderStyle: "solid", borderColor: colors.primary, backgroundColor: colors.primarySoft },
  zonePressed: { borderColor: colors.primary },
  zoneTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink },
  fileName: { maxWidth: "100%", fontFamily: fonts.semibold, fontSize: 15, color: colors.ink },
  center: { textAlign: "center" },
  progressWrap: { gap: 6 },
  track: { height: 8, backgroundColor: colors.segmented, borderRadius: radius.pill, overflow: "hidden" },
  bar: { height: 8, backgroundColor: colors.primary, borderRadius: radius.pill },
  privacy: { fontSize: 12 },
  success: { alignItems: "center", gap: 14, paddingTop: 20 },
  successIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.successSoft,
  },
});
