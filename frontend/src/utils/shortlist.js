// Pure helpers for resume applications and the CDC's AI shortlist.

// Same limits as the backend (RESUME_MAX_MB, shortlist size 2-5, skills). The server checks again.
export const RESUME_MAX_MB = 5;
export const SHORTLIST_SIZES = [2, 3, 4, 5];
export const DEFAULT_SHORTLIST_SIZE = 3;
export const MAX_SKILLS = 30;
export const SKILL_MAX_LENGTH = 60;
// The shortlist refreshes this often while resumes are being scored.
export const POLL_MS = 8000;

// Adds the skill(s) typed in `raw` (comma separated) to `list`: trimmed, no duplicates in any case.
// Returns `list` itself when nothing was added.
export function addSkills(list, raw) {
  const next = [...list];
  const seen = new Set(list.map((skill) => skill.toLowerCase()));
  String(raw || "")
    .split(",")
    .map((part) => part.replace(/\s+/g, " ").trim().slice(0, SKILL_MAX_LENGTH))
    .forEach((skill) => {
      if (!skill || seen.has(skill.toLowerCase()) || next.length >= MAX_SKILLS) return;
      seen.add(skill.toLowerCase());
      next.push(skill);
    });
  return next.length === list.length ? list : next;
}

// A string key (see strings.js "apply.*") when the picked file can't be sent, or null.
export function checkResumeFile(asset, maxMb = RESUME_MAX_MB) {
  if (!asset) return "apply.pickFailed";
  const name = String(asset.name || "").toLowerCase();
  const type = String(asset.mimeType || "").toLowerCase();
  if (type !== "application/pdf" && !name.endsWith(".pdf")) return "apply.notPdf";
  if (asset.size && asset.size > maxMb * 1024 * 1024) return "apply.tooLarge";
  return null;
}

// What FormData needs for a document picker asset: the File on web, { uri, name, type } on a phone.
export function resumeUpload(asset) {
  if (asset.file) return asset.file;
  return { uri: asset.uri, name: asset.name || "resume.pdf", type: "application/pdf" };
}

export function formatFileSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Resumes are still being scored, so the shortlist should keep refreshing.
export const isScoring = (stats) => Boolean(stats) && stats.pending + stats.processing > 0;

// Badge tone for a 0-100 score: green 80+, amber 60-79, red below.
export function scoreTone(score) {
  if (score >= 80) return "green";
  if (score >= 60) return "amber";
  return "red";
}
