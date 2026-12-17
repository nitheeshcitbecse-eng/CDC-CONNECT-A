// Form checks. Each returns { field: stringKey } for the fields that fail; screens turn
// the keys with t(). Same rules as the web app and the backend schemas.
import { MAX_SKILLS, SHORTLIST_SIZES } from "./shortlist";

export const isEmail = (value = "") => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value).trim());
export const isPhone = (value = "") => /^\+?[0-9][0-9 -]{8,17}[0-9]$/.test(String(value).trim());
export const isUrl = (value = "") => /^https?:\/\/\S+\.\S+/.test(String(value).trim());

const blank = (value) => !String(value ?? "").trim();

export function validateLogin(form) {
  const errors = {};
  if (blank(form.identifier)) errors.identifier = "v.identifierRequired";
  if (!form.password) errors.password = "v.passwordRequired";
  return errors;
}

export function validateRegister(form) {
  const errors = {};
  if (String(form.name ?? "").trim().length < 2) errors.name = "v.nameRequired";
  if (String(form.roll_number ?? "").trim().length < 3) errors.roll_number = "v.rollRequired";
  if (!isEmail(form.email)) errors.email = "v.email";
  if (!isPhone(form.phone)) errors.phone = "v.phone";
  if (!form.batch) errors.batch = "v.batch";
  if (!form.branch) errors.branch = "v.branch";
  if ((form.password || "").length < 8) errors.password = "v.passwordLength";
  if (form.password !== form.confirm_password) errors.confirm_password = "v.passwordMatch";
  return errors;
}

export function validateProfile(form, { isCdc }) {
  const errors = {};
  if (String(form.name ?? "").trim().length < 2) errors.name = "v.nameRequired";
  if (!isEmail(form.email)) errors.email = "v.email";
  if (!isCdc && blank(form.phone)) errors.phone = "v.phoneNeeded";
  else if (!blank(form.phone) && !isPhone(form.phone)) errors.phone = "v.phone";
  if (!isCdc && !form.batch) errors.batch = "v.batch";
  if (!isCdc && !form.branch) errors.branch = "v.branch";
  return errors;
}

// savedApplyBy: when editing, the stored date. Keeping it is fine even if it has passed,
// so an expired referral can still be edited (e.g. to fix notes) without a new date.
export function validateReferral(form, today, { savedApplyBy } = {}) {
  const errors = {};
  if (blank(form.company)) errors.company = "v.companyRequired";
  if (blank(form.role)) errors.role = "v.roleRequired";
  if (blank(form.location)) errors.location = "v.locationRequired";
  const count = Number(form.referral_count);
  if (!Number.isInteger(count) || count < 1 || count > 100) errors.referral_count = "v.referralCount";
  if (!form.apply_by) errors.apply_by = "v.pickDate";
  else if (form.apply_by < today && form.apply_by !== savedApplyBy) errors.apply_by = "v.pastDate";
  if (!form.branches?.length) errors.branches = "v.branches";
  if (!form.batches?.length) errors.batches = "v.batches";
  else if (form.batches.length > 6) errors.batches = "v.batchesMax";
  if (form.min_cgpa !== "" && form.min_cgpa != null) {
    const cgpa = Number(form.min_cgpa);
    if (Number.isNaN(cgpa) || cgpa < 0 || cgpa > 10) errors.min_cgpa = "v.cgpa";
  }
  if (form.jd_link && !isUrl(form.jd_link)) errors.jd_link = "v.url";
  return errors;
}

// original: the saved opening when editing. Date rules then apply only when a date
// field actually changes, so closing/reopening or fixing the text never fails on old dates.
export function validateOpening(form, today, original = null) {
  const errors = {};
  if (blank(form.company)) errors.company = "v.companyRequired";
  if (blank(form.role)) errors.role = "v.roleRequired";
  if (blank(form.location)) errors.location = "v.locationRequired";

  const applyByChanged = !original || form.apply_by !== original.apply_by;
  const interviewChanged = !original || (form.interview_date || null) !== (original.interview_date || null);

  if (!form.apply_by) errors.apply_by = "v.pickDate";
  else if (applyByChanged && form.apply_by < today) errors.apply_by = "v.pastDate";
  if (
    (applyByChanged || interviewChanged) &&
    form.interview_date &&
    form.apply_by &&
    form.interview_date < form.apply_by
  ) {
    errors.interview_date = "v.interviewAfterApply";
  }

  const from = Number(form.batch_from);
  const to = Number(form.batch_to);
  const validYear = (y) => Number.isInteger(y) && y >= 1990 && y <= 2100;
  if (!validYear(from)) errors.batch_from = "v.batchYear";
  if (!validYear(to)) errors.batch_to = "v.batchYear";
  if (validYear(from) && validYear(to) && from > to) errors.batch_to = "v.batchOrder";

  if (form.shortlist_size != null && !SHORTLIST_SIZES.includes(Number(form.shortlist_size))) {
    errors.shortlist_size = "v.shortlistSize";
  }
  if ((form.required_skills || []).length > MAX_SKILLS) errors.required_skills = "v.skillsMax";
  return errors;
}

// Lists (required skills) are compared by value, everything else as is.
const sameValue = (a, b) =>
  Array.isArray(a) || Array.isArray(b) ? JSON.stringify(a ?? []) === JSON.stringify(b ?? []) : (a ?? null) === (b ?? null);

// Only the fields that differ from the saved opening (PATCH body).
export function openingChanges(payload, original) {
  return Object.fromEntries(Object.entries(payload).filter(([key, value]) => !sameValue(original[key], value)));
}
