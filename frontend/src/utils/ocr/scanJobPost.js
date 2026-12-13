// Reads text from a photo/screenshot of a job post on the device and turns it into
// referral form fields. The web app uses tesseract.js; here it is ML Kit (Android) or
// Apple Vision (iOS) through expo-text-extractor, then the same parseJobText.
import * as ImagePicker from "expo-image-picker";
import { parseJobText } from "./parseJobText";

export class ScanError extends Error {
  constructor(key) {
    super(key);
    this.name = "ScanError";
    this.key = key; // strings.js key for the message
  }
}

// expo-text-extractor is a native module: it is missing in Expo Go and throws at import.
// Load it only when a scan starts so the rest of the app works everywhere.
function loadExtractor() {
  try {
    return require("expo-text-extractor");
  } catch {
    return null;
  }
}

export function isScanAvailable() {
  const extractor = loadExtractor();
  return Boolean(extractor?.isSupported);
}

// source: "camera" | "library". Resolves to null if the user cancels.
export async function pickJobPostImage(source) {
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new ScanError("scan.cameraDenied");
  }
  const options = { mediaTypes: ["images"], quality: 1, allowsEditing: false };
  const result =
    source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.length) return null;
  return result.assets[0].uri;
}

export async function scanJobPost(uri) {
  const extractor = loadExtractor();
  if (!extractor) throw new ScanError("scan.needsBuild");
  if (!extractor.isSupported) throw new ScanError("scan.unsupported");

  let lines;
  try {
    lines = await extractor.extractTextFromImage(uri);
  } catch {
    throw new ScanError("scan.failed");
  }
  const text = (Array.isArray(lines) ? lines : [String(lines || "")]).join("\n");
  if (!text.trim()) throw new ScanError("scan.noText");
  return { text, fields: parseJobText(text) };
}

// Fill only the fields that are still empty, so nothing the user typed gets overwritten.
// job_type always has a value, so on a new form the scanned one replaces the default.
export function mergeScannedFields(form, fields, { editing = false } = {}) {
  const next = { ...form };
  Object.entries(fields).forEach(([key, value]) => {
    if (!(key in next)) return;
    const current = next[key];
    const empty = Array.isArray(current) ? current.length === 0 : !current || (key === "job_type" && !editing);
    if (empty) next[key] = value;
  });
  return next;
}
