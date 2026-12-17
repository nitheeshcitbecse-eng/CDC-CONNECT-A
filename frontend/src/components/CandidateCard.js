import { Check, Mail, Phone, X } from "lucide-react-native";
import { Linking, StyleSheet, Text, View } from "react-native";
import { useToast } from "../context/ToastContext";
import { colors, fonts, radius } from "../theme";
import { mailLink, telLink } from "../utils/format";
import { t } from "../utils/strings";
import { textStyles } from "./AppText";
import Button from "./Button";
import Card from "./Card";
import ScoreRing from "./ScoreRing";

function SkillChip({ skill, matched }) {
  const Icon = matched ? Check : X;
  return (
    <View
      style={[styles.chip, matched ? styles.chipMatched : styles.chipMissing]}
      accessible
      accessibilityLabel={t(matched ? "shortlist.has" : "shortlist.missing", { skill })}
    >
      <Icon size={12} color={matched ? colors.success : colors.danger} />
      <Text style={[styles.chipText, matched ? styles.chipTextMatched : styles.chipTextMissing]}>{skill}</Text>
    </View>
  );
}

// One applicant on the AI shortlist. rank is left out for the "rejected" list.
// emailSubject: prefilled subject for the Email button.
export default function CandidateCard({ candidate, rank, emailSubject }) {
  const toast = useToast();
  const open = (url) => Linking.openURL(url).catch((e) => toast.error(e.message));
  const company = candidate.current_company || t("shortlist.notKnown");

  return (
    <Card>
      <View style={styles.row}>
        <View style={styles.side}>
          {rank ? (
            <View style={styles.rank} accessible accessibilityLabel={t("shortlist.rank", { rank })}>
              <Text style={styles.rankText}>#{rank}</Text>
            </View>
          ) : null}
          <ScoreRing score={candidate.final_score} />
        </View>

        <View style={styles.main}>
          <Text style={textStyles.cardTitle} numberOfLines={1}>
            {candidate.name}
          </Text>
          <Text style={textStyles.meta} numberOfLines={1}>
            {t("shortlist.currentlyAt", { company })}
          </Text>
          {candidate.reason ? <Text style={[textStyles.cardBody, styles.reason]}>{candidate.reason}</Text> : null}
          <Text style={[textStyles.metaStrong, styles.breakdown]}>
            {t("shortlist.breakdown", {
              skill: candidate.skill_match_score,
              experience: candidate.experience_relevance_score,
            })}
          </Text>

          {candidate.matched_skills.length || candidate.missing_skills.length ? (
            <View style={styles.chips}>
              {candidate.matched_skills.map((skill) => (
                <SkillChip key={`has-${skill}`} skill={skill} matched />
              ))}
              {candidate.missing_skills.map((skill) => (
                <SkillChip key={`missing-${skill}`} skill={skill} matched={false} />
              ))}
            </View>
          ) : null}

          <View style={styles.actions}>
            <Button
              size="sm"
              icon={Mail}
              onPress={() => open(mailLink(candidate.email, emailSubject))}
              accessibilityLabel={t("shortlist.emailLabel", { name: candidate.name })}
            >
              {t("shortlist.email")}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={Phone}
              disabled={!candidate.phone}
              onPress={() => open(telLink(candidate.phone))}
              accessibilityLabel={t("shortlist.callLabel", { name: candidate.name })}
            >
              {candidate.phone ? t("shortlist.call") : t("shortlist.noPhone")}
            </Button>
          </View>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 14 },
  side: { alignItems: "center", gap: 8 },
  rank: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
  },
  rankText: { fontFamily: fonts.bold, fontSize: 14, color: colors.white },
  main: { flex: 1, minWidth: 0, gap: 2 },
  reason: { marginTop: 6 },
  breakdown: { marginTop: 6 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  chipMatched: { backgroundColor: colors.successSoft },
  chipMissing: { backgroundColor: colors.dangerSoft },
  chipText: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
  chipTextMatched: { color: colors.success },
  chipTextMissing: { color: colors.danger, textDecorationLine: "line-through" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
});
