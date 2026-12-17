import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

// Safe file name: letters, digits, dot, dash and underscore only.
export function safeFilename(name, fallback = "export.csv") {
  const cleaned = String(name || "")
    .replace(/[^\w.-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || fallback;
}

const BOM = "\uFEFF";

// response.text() drops the API's byte-order mark, and Excel needs it to read the file as UTF-8
// (names in Tamil or with accents turn to junk without it). Put it back.
export function withBom(text) {
  const value = String(text ?? "");
  return value.startsWith(BOM) ? value : BOM + value;
}

// Writes CSV text to the cache folder and opens the share sheet
// (save to Files / Drive, send by mail or WhatsApp, open in Sheets...).
export async function shareCsv(text, filename, dialogTitle) {
  if (!(await Sharing.isAvailableAsync())) {
    const error = new Error("sharing_unavailable");
    error.code = "sharing_unavailable";
    throw error;
  }
  const file = new File(Paths.cache, safeFilename(filename, "applicants.csv"));
  if (file.exists) file.delete();
  file.create();
  await file.write(withBom(text));
  await Sharing.shareAsync(file.uri, {
    mimeType: "text/csv",
    UTI: "public.comma-separated-values-text",
    dialogTitle,
  });
  return file.uri;
}
