// Labels for these are in utils/strings.js (jobType.*, openingType.*, alumniStatus.*).
export const BRANCHES = ["CSE", "IT", "AI & DS", "ECE", "EEE", "Mech"];

export const JOB_TYPES = ["full_time", "internship", "contract", "part_time"];

export const OPENING_TYPES = [
  { value: "hiring_drive", tone: "blue" },
  { value: "interview", tone: "amber" },
  { value: "internship", tone: "green" },
];

export const ALUMNI_STATUSES = ["pending", "verified", "rejected"];

const year = new Date().getFullYear();
// Students graduating this year and the next three; alumni batches going back 15 years.
export const STUDENT_BATCHES = [year, year + 1, year + 2, year + 3];
export const ALUMNI_BATCHES = Array.from({ length: 16 }, (_, i) => year - i);

// Batch picker options. A saved batch older than the list (an alumnus who registered years
// ago) is added at the end, so the profile still shows it instead of an empty "Select".
export function alumniBatchOptions(saved) {
  const batch = Number(saved);
  const years = !batch || ALUMNI_BATCHES.includes(batch) ? ALUMNI_BATCHES : [...ALUMNI_BATCHES, batch];
  return years.map((y) => ({ value: y, label: String(y) }));
}
