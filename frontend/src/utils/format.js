// Pure formatting helpers.
import { OPENING_TYPES } from "./constants";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "YYYY-MM-DD" is parsed as a local date so it never shifts a day across time zones.
export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toISODate(date) {
  const d = parseDate(date);
  if (!d) return "";
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export const todayISO = () => toISODate(new Date());

export function formatDate(value) {
  const d = parseDate(value);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : "";
}

export function shortDate(value) {
  const d = parseDate(value);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]}` : "";
}

export function relativeDay(value, now = new Date()) {
  const d = parseDate(value);
  if (!d) return "";
  const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(now) - startOf(d)) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return shortDate(d);
}

export function initials(name = "") {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function firstName(name = "") {
  return (name || "").trim().split(/\s+/)[0] || "";
}

export const openingType = (value) => OPENING_TYPES.find((o) => o.value === value) || { value, tone: "gray" };

export function batchRange(from, to) {
  if (!from && !to) return "";
  return `${from === to ? from : `${from}–${to}`} batch`;
}

// "1 referral", "3 referrals".
export function plural(count, word, pluralWord = `${word}s`) {
  return `${count} ${count === 1 ? word : pluralWord}`;
}

// Status key + badge tone. The label is t(`referralStatus.${key}`).
export function referralStatus(referral) {
  if (referral.status === "closed") return { key: "closed", tone: "gray" };
  if (referral.is_expired) return { key: "expired", tone: "amber" };
  return { key: "active", tone: "green" };
}

export function telLink(phone = "") {
  return `tel:${(phone || "").replace(/[^\d+]/g, "")}`;
}

export function mailLink(email, subject) {
  return `mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`;
}

export const replaceById = (list, item) => (list || []).map((x) => (x.id === item.id ? item : x));
