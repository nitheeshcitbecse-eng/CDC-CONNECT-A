// Pulls referral fields out of text read from a job-post screenshot.
// Heuristics only: anything it can't find is left empty for the user to fill.
import { BRANCHES } from "../constants";

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };

const CITIES = {
  bengaluru: "Bengaluru",
  bangalore: "Bengaluru",
  chennai: "Chennai",
  hyderabad: "Hyderabad",
  pune: "Pune",
  mumbai: "Mumbai",
  delhi: "Delhi",
  gurugram: "Gurugram",
  gurgaon: "Gurugram",
  noida: "Noida",
  kolkata: "Kolkata",
  coimbatore: "Coimbatore",
  kochi: "Kochi",
  remote: "Remote",
};

const ROLE_WORDS = /\b(engineer|developer|sde|analyst|intern|designer|scientist|architect|consultant|associate|tester|devops|manager)\b/i;

const BRANCH_PATTERNS = {
  CSE: /\b(cse|computer science)\b/i,
  IT: /\bIT\b|\b[Ii]nformation [Tt]echnology\b/,
  "AI & DS": /\b(ai\s*&\s*ds|aids|ai and ds|artificial intelligence and data science|data science)\b/i,
  ECE: /\b(ece|electronics and communication)\b/i,
  EEE: /\b(eee|electrical and electronics)\b/i,
  Mech: /\b(mech|mechanical)\b/i,
};

const pad = (n) => String(n).padStart(2, "0");
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;

function validDate(y, m, d) {
  const date = new Date(y, m, d);
  return date.getFullYear() === y && date.getMonth() === m && date.getDate() === d;
}

export function findDates(text) {
  const found = [];
  const push = (index, y, m, d) => {
    if (y < 100) y += 2000;
    if (validDate(y, m, d)) found.push({ index, value: iso(y, m, d) });
  };
  for (const m of text.matchAll(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/g)) {
    push(m.index, Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  }
  for (const m of text.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})[,]?\s+(\d{4})\b/g)) {
    const month = MONTHS[m[2].slice(0, 4).toLowerCase()] ?? MONTHS[m[2].slice(0, 3).toLowerCase()];
    if (month !== undefined) push(m.index, Number(m[3]), month, Number(m[1]));
  }
  for (const m of text.matchAll(/\b([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/g)) {
    const month = MONTHS[m[1].slice(0, 4).toLowerCase()] ?? MONTHS[m[1].slice(0, 3).toLowerCase()];
    if (month !== undefined) push(m.index, Number(m[3]), month, Number(m[2]));
  }
  return found.sort((a, b) => a.index - b.index);
}

function findApplyBy(text) {
  const dates = findDates(text);
  if (!dates.length) return "";
  const keyword = /(apply by|last date|deadline|apply before|closes on|due date)/i.exec(text);
  if (keyword) {
    const after = dates.find((d) => d.index >= keyword.index);
    if (after) return after.value;
  }
  return dates.length === 1 ? dates[0].value : "";
}

function findRole(lines) {
  const line = lines.find((l) => ROLE_WORDS.test(l) && l.length <= 80);
  if (!line) return "";
  return line
    .replace(/^(role|position|job title|title|hiring|we are hiring|opening)\s*[:\-–]?\s*/i, "")
    .replace(/[|•]+.*$/, "")
    .trim();
}

function findCompany(lines) {
  const labelled = lines.find((l) => /^(company|organisation|organization|employer)\s*[:\-–]/i.test(l));
  if (labelled) return labelled.split(/[:\-–]/).slice(1).join("-").trim();
  for (const line of lines) {
    const match = line.match(/\b(?:at|join)\s+([A-Z][\w&.]*(?:\s+[A-Z][\w&.]*){0,3})/);
    if (match) return match[1].trim();
  }
  return "";
}

export function parseJobText(rawText = "") {
  const text = rawText.replace(/\r/g, "");
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const lower = text.toLowerCase();
  const result = {};

  const url = text.match(/https?:\/\/[^\s)]+/i);
  if (url) result.jd_link = url[0].replace(/[.,;]+$/, "");

  const cgpa = text.match(/\b(?:cgpa|gpa|cpi)\b[^0-9\n]{0,20}(\d{1,2}(?:\.\d{1,2})?)/i);
  if (cgpa && Number(cgpa[1]) <= 10) result.min_cgpa = cgpa[1];

  if (/\bintern(ship)?\b/i.test(text)) result.job_type = "internship";
  else if (/\bcontract\b/i.test(text)) result.job_type = "contract";
  else if (/\bpart[\s-]?time\b/i.test(text)) result.job_type = "part_time";
  else if (/\bfull[\s-]?time\b/i.test(text)) result.job_type = "full_time";

  const city = Object.keys(CITIES).find((key) => new RegExp(`\\b${key}\\b`).test(lower));
  if (city) result.location = CITIES[city];

  const role = findRole(lines);
  if (role) result.role = role.slice(0, 120);

  const company = findCompany(lines);
  if (company) result.company = company.slice(0, 120);

  const applyBy = findApplyBy(text);
  if (applyBy) result.apply_by = applyBy;

  const branches = BRANCHES.filter((b) => BRANCH_PATTERNS[b].test(text));
  if (branches.length) result.branches = branches;

  const batchLine = text.match(/(batch|graduat\w*|passing out|passout|pass-out|year of passing)[^\n]{0,60}/i);
  if (batchLine) {
    const years = [...new Set((batchLine[0].match(/\b20[2-4]\d\b/g) || []).map(Number))];
    if (years.length) result.batches = years.sort();
  }

  const notes = lines.join("\n").slice(0, 2000);
  if (notes) result.notes = notes;
  return result;
}