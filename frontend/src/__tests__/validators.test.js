import { openingChanges, validateOpening, validateProfile, validateReferral, validateRegister } from "../utils/validators";

const TODAY = "2026-12-10";

describe("validateReferral", () => {
  const base = {
    company: "Nimbus Labs",
    role: "SDE 1",
    location: "Bengaluru",
    referral_count: "3",
    apply_by: "2026-12-15",
    branches: ["CSE"],
    batches: [2026],
    min_cgpa: "7.5",
    jd_link: "https://x.com/job",
  };

  it("accepts a complete form", () => {
    expect(validateReferral(base, TODAY)).toEqual({});
  });

  it("flags missing and invalid fields", () => {
    const errors = validateReferral(
      { ...base, company: " ", apply_by: "2026-12-01", branches: [], min_cgpa: "11", jd_link: "x" },
      TODAY,
    );
    expect(Object.keys(errors).sort()).toEqual(["apply_by", "branches", "company", "jd_link", "min_cgpa"]);
  });

  it("lets an expired referral keep its saved date when edited", () => {
    const expired = { ...base, apply_by: "2026-11-01" };
    expect(validateReferral(expired, TODAY, { savedApplyBy: "2026-11-01" })).toEqual({});
    // A newly picked past date is still rejected.
    expect(validateReferral({ ...expired, apply_by: "2026-11-02" }, TODAY, { savedApplyBy: "2026-11-01" }).apply_by).toBe(
      "v.pastDate",
    );
  });
});

describe("validateOpening", () => {
  const base = {
    type: "hiring_drive",
    company: "Corvex",
    role: "Backend Intern",
    location: "Chennai",
    apply_by: "2026-12-20",
    interview_date: "2026-12-22",
    batch_from: "2022",
    batch_to: "2025",
  };

  it("enforces the date rules on create", () => {
    expect(validateOpening(base, TODAY)).toEqual({});
    expect(validateOpening({ ...base, apply_by: "2026-12-01", interview_date: "" }, TODAY).apply_by).toBe("v.pastDate");
    expect(validateOpening({ ...base, interview_date: "2026-12-19" }, TODAY).interview_date).toBe("v.interviewAfterApply");
    expect(validateOpening({ ...base, batch_from: "2026", batch_to: "2024" }, TODAY).batch_to).toBe("v.batchOrder");
  });

  it("skips the date rules on edit when no date changed", () => {
    const old = { ...base, apply_by: "2026-11-01", interview_date: "2026-11-05" };
    expect(validateOpening({ ...old, description: "new text" }, TODAY, old)).toEqual({});
  });

  it("checks the dates on edit once one changes", () => {
    const old = { ...base, apply_by: "2026-11-01", interview_date: "2026-11-05" };
    expect(validateOpening({ ...old, apply_by: "2026-11-02" }, TODAY, old).apply_by).toBe("v.pastDate");
    expect(validateOpening({ ...old, apply_by: "2026-12-20" }, TODAY, old).interview_date).toBe("v.interviewAfterApply");
  });

  it("sends only changed fields", () => {
    const original = { company: "A", role: "R", interview_date: null, description: null, batch_from: 2022 };
    expect(openingChanges({ company: "A", role: "R2", interview_date: null, description: null, batch_from: 2022 }, original)).toEqual({
      role: "R2",
    });
  });

  it("checks the shortlist size and the number of skills", () => {
    expect(validateOpening({ ...base, shortlist_size: 3, required_skills: ["Python"] }, TODAY)).toEqual({});
    expect(validateOpening({ ...base, shortlist_size: 6 }, TODAY).shortlist_size).toBe("v.shortlistSize");
    const many = Array.from({ length: 31 }, (_, i) => `S${i}`);
    expect(validateOpening({ ...base, required_skills: many }, TODAY).required_skills).toBe("v.skillsMax");
  });

  it("compares skill lists by value", () => {
    const original = { required_skills: ["Python", "SQL"], shortlist_size: 3 };
    expect(openingChanges({ required_skills: ["Python", "SQL"], shortlist_size: 3 }, original)).toEqual({});
    expect(openingChanges({ required_skills: ["Python"], shortlist_size: 4 }, original)).toEqual({
      required_skills: ["Python"],
      shortlist_size: 4,
    });
  });
});

describe("validateRegister / validateProfile", () => {
  it("requires the registration fields", () => {
    const errors = validateRegister({ name: "A", email: "x", phone: "12", password: "short", confirm_password: "nope" });
    expect(Object.keys(errors).sort()).toEqual(
      ["batch", "branch", "confirm_password", "email", "name", "password", "phone", "roll_number"].sort(),
    );
  });

  it("does not let alumni clear their phone, batch or branch", () => {
    const errors = validateProfile({ name: "Asha K", email: "a@b.co", phone: " ", batch: "", branch: "" }, { isCdc: false });
    expect(errors).toEqual({ phone: "v.phoneNeeded", batch: "v.batch", branch: "v.branch" });
    expect(validateProfile({ name: "CDC Cell", email: "cdc@x.edu", phone: "" }, { isCdc: true })).toEqual({});
  });
});
